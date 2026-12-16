-- JodNote RLS v1 — applied to Neon project shy-forest-17509458 on 2026-12-16.
-- The app connects, then per transaction runs:
--   SET ROLE jodnote_app;  SELECT set_config('app.user_id', '<auth user id>', true);
-- jodnote_app is a NOLOGIN role without table ownership, so RLS applies to it.

CREATE ROLE jodnote_app NOLOGIN;
GRANT USAGE ON SCHEMA public TO jodnote_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO jodnote_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO jodnote_app;

CREATE FUNCTION public.current_user_id() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.user_id', true), '') $$;

CREATE FUNCTION public.member_role(p_org uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM org_members WHERE org_id = p_org AND user_id = public.current_user_id() $$;

CREATE FUNCTION public.has_perm(p_org uuid, p_perm text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r text; ok boolean;
BEGIN
  IF p_perm NOT IN ('can_create','can_edit','can_delete','can_categories','can_members','can_export') THEN RETURN false; END IF;
  r := public.member_role(p_org);
  IF r IS NULL THEN RETURN false; END IF;
  IF r = 'admin' THEN RETURN true; END IF;
  EXECUTE format('SELECT %I FROM org_permissions WHERE org_id = $1 AND role = $2', p_perm) INTO ok USING p_org, r;
  RETURN coalesce(ok, false);
END $$;

CREATE FUNCTION public.org_of_request(p_req uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT org_id FROM requests WHERE id = p_req $$;

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE join_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE log_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_select ON organizations FOR SELECT USING (member_role(id) IS NOT NULL);
CREATE POLICY org_update_admin ON organizations FOR UPDATE USING (member_role(id) = 'admin') WITH CHECK (member_role(id) = 'admin');
CREATE POLICY org_delete_admin ON organizations FOR DELETE USING (member_role(id) = 'admin');

CREATE POLICY profile_select ON profiles FOR SELECT USING (user_id = current_user_id() OR EXISTS (SELECT 1 FROM org_members a JOIN org_members b ON a.org_id = b.org_id WHERE a.user_id = current_user_id() AND b.user_id = profiles.user_id) OR EXISTS (SELECT 1 FROM join_requests jr WHERE jr.user_id = profiles.user_id AND member_role(jr.org_id) = 'admin'));
CREATE POLICY profile_insert_self ON profiles FOR INSERT WITH CHECK (user_id = current_user_id());
CREATE POLICY profile_update_self ON profiles FOR UPDATE USING (user_id = current_user_id()) WITH CHECK (user_id = current_user_id());

CREATE POLICY members_select ON org_members FOR SELECT USING (member_role(org_id) IS NOT NULL);
CREATE POLICY members_admin_write ON org_members FOR ALL USING (member_role(org_id) = 'admin') WITH CHECK (member_role(org_id) = 'admin');

CREATE POLICY perms_select ON org_permissions FOR SELECT USING (member_role(org_id) IS NOT NULL);
CREATE POLICY perms_admin_write ON org_permissions FOR ALL USING (member_role(org_id) = 'admin') WITH CHECK (member_role(org_id) = 'admin');

CREATE POLICY joincodes_admin ON join_codes FOR ALL USING (member_role(org_id) = 'admin') WITH CHECK (member_role(org_id) = 'admin');
CREATE POLICY joinreq_select ON join_requests FOR SELECT USING (user_id = current_user_id() OR member_role(org_id) = 'admin');
CREATE POLICY joinreq_insert_self ON join_requests FOR INSERT WITH CHECK (user_id = current_user_id());
CREATE POLICY joinreq_admin_decide ON join_requests FOR UPDATE USING (member_role(org_id) = 'admin') WITH CHECK (member_role(org_id) = 'admin');

CREATE POLICY cat_select ON categories FOR SELECT USING (member_role(org_id) IS NOT NULL);
CREATE POLICY cat_write ON categories FOR ALL USING (has_perm(org_id, 'can_categories')) WITH CHECK (has_perm(org_id, 'can_categories'));

CREATE POLICY req_select ON requests FOR SELECT USING (member_role(org_id) IS NOT NULL);
CREATE POLICY req_insert ON requests FOR INSERT WITH CHECK (has_perm(org_id, 'can_create') AND created_by = current_user_id());
CREATE POLICY req_update ON requests FOR UPDATE USING (has_perm(org_id, 'can_edit')) WITH CHECK (has_perm(org_id, 'can_edit'));
CREATE POLICY req_delete ON requests FOR DELETE USING (has_perm(org_id, 'can_delete'));

CREATE POLICY logs_select ON request_logs FOR SELECT USING (member_role(org_of_request(request_id)) IS NOT NULL);
CREATE POLICY logs_insert ON request_logs FOR INSERT WITH CHECK (has_perm(org_of_request(request_id), 'can_edit') AND by_user = current_user_id());
CREATE POLICY logs_delete ON request_logs FOR DELETE USING (has_perm(org_of_request(request_id), 'can_delete'));

CREATE POLICY reqimg_select ON request_images FOR SELECT USING (member_role(org_of_request(request_id)) IS NOT NULL);
CREATE POLICY reqimg_write ON request_images FOR ALL USING (has_perm(org_of_request(request_id), 'can_edit')) WITH CHECK (has_perm(org_of_request(request_id), 'can_edit'));

CREATE POLICY logimg_select ON log_images FOR SELECT USING (member_role((SELECT org_of_request(l.request_id) FROM request_logs l WHERE l.id = log_images.log_id)) IS NOT NULL);
CREATE POLICY logimg_write ON log_images FOR ALL
  USING (has_perm((SELECT org_of_request(l.request_id) FROM request_logs l WHERE l.id = log_images.log_id), 'can_edit'))
  WITH CHECK (has_perm((SELECT org_of_request(l.request_id) FROM request_logs l WHERE l.id = log_images.log_id), 'can_edit'));
