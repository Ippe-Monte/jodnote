-- JodNote RPC v1 (applied 2026-12-16). Runs as the DB owner (SECURITY DEFINER), granted to `authenticated` only.
-- The Data API sets request.jwt.claims from the verified Stack JWT; current_user_id() reads its `sub`.

-- current_user_id(): JWT sub (Data API) with app.user_id fallback (server scripts)
CREATE OR REPLACE FUNCTION public.current_user_id() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('request.jwt.claims', true)::json->>'sub', ''), nullif(current_setting('app.user_id', true), '')) $$;

CREATE OR REPLACE FUNCTION public.ensure_profile() RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid text := current_user_id();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  INSERT INTO profiles (user_id, email) VALUES (uid, coalesce(nullif(current_setting('request.jwt.claims', true)::json->>'email',''), uid || '@unknown'))
  ON CONFLICT (user_id) DO NOTHING;
  RETURN uid;
END $$;

-- create_organization: creator becomes admin; editor/viewer permissions follow the mockup defaults
CREATE OR REPLACE FUNCTION public.create_organization(p_name text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid text; oid uuid;
BEGIN
  uid := public.ensure_profile();
  IF length(trim(p_name)) = 0 THEN RAISE EXCEPTION 'name required'; END IF;
  INSERT INTO organizations (name, created_by) VALUES (trim(p_name), uid) RETURNING id INTO oid;
  INSERT INTO org_members (org_id, user_id, role) VALUES (oid, uid, 'admin');
  INSERT INTO org_permissions (org_id, role, can_create, can_edit, can_delete, can_categories, can_members, can_export) VALUES
    (oid, 'editor', true, true, false, false, false, true),
    (oid, 'viewer', false, false, false, false, false, false);
  RETURN oid;
END $$;

-- use_join_code: admin code joins at once; member code creates a pending request
CREATE OR REPLACE FUNCTION public.use_join_code(p_code text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid text; jc join_codes%ROWTYPE;
BEGIN
  uid := public.ensure_profile();
  SELECT * INTO jc FROM join_codes WHERE code = upper(trim(p_code)) AND revoked_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid code'; END IF;
  IF EXISTS (SELECT 1 FROM org_members WHERE org_id = jc.org_id AND user_id = uid) THEN RETURN 'already_member'; END IF;
  IF jc.kind = 'admin' THEN
    INSERT INTO org_members (org_id, user_id, role) VALUES (jc.org_id, uid, 'admin') ON CONFLICT DO NOTHING;
    RETURN 'joined';
  END IF;
  INSERT INTO join_requests (org_id, user_id) VALUES (jc.org_id, uid) ON CONFLICT DO NOTHING;
  RETURN 'pending';
END $$;

-- decide_join: admin approves (joins as editor, as in the mockup) or rejects
CREATE OR REPLACE FUNCTION public.decide_join(p_request uuid, p_approve boolean) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE jr join_requests%ROWTYPE; uid text := current_user_id();
BEGIN
  SELECT * INTO jr FROM join_requests WHERE id = p_request AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'request not found'; END IF;
  IF member_role(jr.org_id) IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'admin only'; END IF;
  IF p_approve THEN
    INSERT INTO org_members (org_id, user_id, role) VALUES (jr.org_id, jr.user_id, 'editor') ON CONFLICT DO NOTHING;
    UPDATE join_requests SET status = 'approved', decided_by = uid, decided_at = now() WHERE id = p_request;
    RETURN 'approved';
  END IF;
  UPDATE join_requests SET status = 'rejected', decided_by = uid, decided_at = now() WHERE id = p_request;
  RETURN 'rejected';
END $$;

GRANT EXECUTE ON FUNCTION public.ensure_profile(), public.create_organization(text), public.use_join_code(text), public.decide_join(uuid, boolean) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.ensure_profile(), public.create_organization(text), public.use_join_code(text), public.decide_join(uuid, boolean) FROM PUBLIC, anonymous;
