/* JodNote (จดโน๊ท) V.2.00.00 — app ที่เชื่อมฐานข้อมูล Neon
 * Auth: Neon Auth (Better Auth) อีเมล/รหัสผ่าน + Google
 * Data: Neon Data API (PostgREST) ภายใต้ RLS — สิทธิ์ถูกบังคับที่ฐานข้อมูลจริง
 * UI ย้ายมาจาก Mockup V.1.08.04 ที่อนุมัติแล้ว
 */
import { createClient } from '@neon/neon-js';

const VERSION = 'V.2.00.00';
const CHANGELOG = [
  'V.2.00.00 — เชื่อมฐานข้อมูลจริง (Neon) เข้าสู่ระบบด้วยอีเมลหรือ Google สร้างทีม/เข้าร่วมด้วยรหัส บันทึกข้อมูลจริง สิทธิ์บังคับที่ฐานข้อมูล',
  'V.1.08.04 — Mockup ฉบับที่อนุมัติ (ไทม์ไลน์ รายงาน A4 ตัวกรอง)'
];
const CONFIG = {
  authUrl: 'https://ep-floral-water-bdtquyrw.neonauth.c-8.us-east-2.aws.neon.tech/neondb/auth',
  dataApiUrl: 'https://ep-floral-water-bdtquyrw.apirest.c-8.us-east-2.aws.neon.tech/neondb/rest/v1',
  photoFnUrl: 'https://br-wild-darkness-bd6by78o-photos.compute.c-8.us-east-2.aws.neon.tech/',
  photoMaxPx: 1600,
  photoMaxPerReq: 5,
  photoMaxBytes: 500 * 1024,
  defaultCategories: ['Process', 'Tooling/Jig', 'Quality', 'Material', 'Design', 'Machine/Equipment', 'Safety', 'Other']
};
const client = createClient({ auth: { url: CONFIG.authUrl }, dataApi: { url: CONFIG.dataApiUrl } });

/* ============ CONSTANTS ============ */
const STATUS = {
  pending:     ['รอแก้ไข', 'st-pending'],
  in_progress: ['กำลังทำ', 'st-prog'],
  done:        ['เสร็จสิ้น', 'st-done'],
  cancelled:   ['ยกเลิก', 'st-cancel']
};
const ROLES = {
  admin:  ['หัวหน้าทีม', 'มีสิทธิ์ทั้งหมด และกำหนดสิทธิ์ของทีม'],
  editor: ['วิศวกร', 'ค่าเริ่มต้น: เพิ่มและแก้ไขงานได้ ลบไม่ได้'],
  viewer: ['ผู้ดู', 'ค่าเริ่มต้น: ดูข้อมูลได้อย่างเดียว']
};
const PERMS = [
  ['create',     'เพิ่มรายการใหม่',            'เปิดฟอร์มสร้างงานและปุ่ม +'],
  ['edit',       'แก้ไขรายการและอัปเดตงาน',    'แก้ไขข้อมูล บันทึกความคืบหน้า และเปลี่ยนสถานะ'],
  ['delete',     'ลบรายการ',                   'ลบรายการและประวัติทั้งหมด'],
  ['categories', 'จัดการหมวดหมู่ปัญหา',        'เพิ่ม เรียงลำดับ แก้ชื่อ หรือลบหมวด'],
  ['members',    'จัดการสมาชิกและอนุมัติ',     'อนุมัติผู้สมัคร เปลี่ยนสิทธิ์ และนำสมาชิกออก'],
  ['export',     'ส่งออก CSV และข้อความ LINE', 'ดาวน์โหลดไฟล์และคัดลอกข้อความสรุป']
];
const DUE_LABEL = { over: 'เกินกำหนด', soon: 'ใกล้ครบกำหนด', ok: 'ปกติ', closed: 'ปิดแล้ว' };
const DAY = 864e5;
const TH_M = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const PIE_COLORS = ['#38BDF8','#FB923C','#34D399','#F472B6','#A78BFA','#FBBF24','#60A5FA','#2DD4BF','#94A3B8','#A3E635'];
const PERM_COL = { create: 'can_create', edit: 'can_edit', delete: 'can_delete', categories: 'can_categories', members: 'can_members', export: 'can_export' };

/* ============ HELPERS ============ */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2 = n => String(n).padStart(2, '0');
const tsOf = v => new Date(v).getTime();
function ymd(d){ return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`; }
function parseYmd(s){ const [y,m,d] = String(s).split('-').map(Number); return new Date(y, m-1, d); }
function addDays(n){ const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()+n); return ymd(d); }
function fmtDate(s){ const d = parseYmd(s); return `${p2(d.getDate())}/${p2(d.getMonth()+1)}/${d.getFullYear()}`; }
function fmtDT(ts){ const d = new Date(ts); return `${p2(d.getDate())}/${p2(d.getMonth()+1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; }
function daysLeft(s){ const t = new Date(); t.setHours(0,0,0,0); return Math.round((parseYmd(s) - t) / DAY); }
function dueState(r){
  if (r.status === 'done' || r.status === 'cancelled') return 'closed';
  const n = daysLeft(r.due_date);
  return n < 0 ? 'over' : n <= 3 ? 'soon' : 'ok';
}
function dueText(r){
  const st = dueState(r);
  if (st === 'closed') return r.status === 'done' ? 'เสร็จแล้ว' : 'ยกเลิกแล้ว';
  const n = daysLeft(r.due_date);
  if (n < 0) return `เกินกำหนด ${-n} วัน`;
  if (n === 0) return 'ครบกำหนดวันนี้';
  return `อีก ${n} วันครบกำหนด`;
}
function initials(name){ return String(name||'?').trim().split(/\s+/).slice(0,2).map(w => w[0]).join('') || '?'; }
function getReq(id){ return S.requests.find(r => r.id === id); }
function catName(id){ return S.categories.find(c => c.id === id)?.name || '—'; }
function userName(uid){
  if (S.me && uid === S.me.id) return S.me.name;
  return S.members.find(m => m.user_id === uid)?.name || 'ไม่ทราบชื่อ';
}
function countCat(id){ return S.requests.filter(r => r.category_id === id).length; }
function role(){ return S.org?.role || 'viewer'; }
/* Client-side gate only for showing buttons; the database (RLS) enforces the real rule */
function can(a){
  const r = role();
  if (r === 'admin') return true;
  return !!(S.perms[r] && S.perms[r][a]);
}
function avatarHtml(name, px = 40){
  return `<span class="av" style="width:${px}px;height:${px}px;font-size:${Math.round(px*0.38)}px">${esc(initials(name))}</span>`;
}
function copyPlain(t, msg){
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove(); toast(msg);
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(() => toast(msg)).catch(fallback);
  else fallback();
}
function genCode(){
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(6));
  return 'JN-' + [...b].map(x => chars[x % chars.length]).join('');
}
/* Unwrap postgrest-js / Better Auth results and throw on error */
async function q(p){
  const { data, error } = await p;
  if (error) throw new Error(error.message || String(error));
  return data;
}
function authCheck(res){
  if (res && res.error) throw new Error(res.error.message || 'เกิดข้อผิดพลาด');
  return res?.data;
}

const IC = {
  plus:'<path d="M12 5v14M5 12h14"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  back:'<path d="M15 18l-6-6 6-6"/>',
  chev:'<path d="M9 6l6 6-6 6"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  export:'<path d="M12 3v12M7 8l5-5 5 5M4 15v5h16v-5"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.8c1.6.8 2.6 2.7 3 5.2"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  home:'<path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  up:'<path d="M12 19V5M6 11l6-6 6 6"/>',
  down:'<path d="M12 5v14M6 13l6 6 6-6"/>',
  shield:'<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
  moon:'<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
  logout:'<path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 8l-4 4 4 4M6 12h11"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  timeline:'<path d="M3 6h10M8 12h13M5 18h9"/><path d="M19 4v16" stroke-dasharray="2 2"/>',
  more:'<circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.2-6 8-6s6.8 2 8 6"/>',
  history:'<path d="M3 12a9 9 0 109-9 9 9 0 00-7.4 3.9"/><path d="M3 4v4.5h4.5M12 7.5V12l3 2"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l3 3"/>',
  img:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>'
};
function I(n, s = 20){
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
}
/* Logo: same drawing as the approved mockup */
function LOGO(s = 40){
  return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" role="img" aria-label="โลโก้ JodNote"><defs><linearGradient id="lgBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38BDF8"/><stop offset=".55" stop-color="#2563EB"/><stop offset="1" stop-color="#7C3AED"/></linearGradient><linearGradient id="lgPg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E0F2FE"/></linearGradient></defs><rect x="2" y="2" width="96" height="96" rx="26" fill="url(#lgBg)"/><circle cx="16" cy="14" r="22" fill="#FFFFFF" opacity=".16"/><rect x="22" y="20" width="54" height="64" rx="9" fill="#1E3A8A"/><rect x="28" y="24" width="44" height="56" rx="5" fill="url(#lgPg)"/>${[34,44,54].map(y=>`<rect x="36" y="${y}" width="26" height="3.6" rx="1.8" fill="#7DD3FC"/>`).join('')}<circle cx="24" cy="32" r="2.6" fill="#FBBF24"/><circle cx="24" cy="50" r="2.6" fill="#FBBF24"/><circle cx="24" cy="68" r="2.6" fill="#FBBF24"/><path d="M34 66 L44 76 L63 56" fill="none" stroke="#FFFFFF" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 66 L44 76 L63 56" fill="none" stroke="#22C55E" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="76" cy="26" r="12" fill="#FBBF24" stroke="#FFFFFF" stroke-width="2.5"/><circle cx="76" cy="26" r="4.6" fill="#FFFFFF"/></svg>`;
}

/* ============ STATE ============ */
const S = {
  ready: false, loadError: '',
  me: null,                 // { id, name, email, phone, position }
  orgs: [], org: null,      // memberships; org = { id, name, role } currently in use
  pendingJoins: [],         // my pending join requests (for onboarding banner)
  categories: [], requests: [], logs: [], members: [],
  perms: {}, joinReqs: [], joinCodes: [],
  page: 'dash', params: {}, hist: [],
  filter: 'all', q: '', draft: null, errs: {},
  upText: '', upStatus: '',
  authTab: 'login', confirmFn: null,
  exportScope: 'active', exportText: '', boardTab: 'all',
  theme: 'light',
  installEvt: null   // beforeinstallprompt event (Chrome/Android/desktop)
};
function resetState(){
  Object.assign(S, { me: null, orgs: [], org: null, pendingJoins: [], categories: [], requests: [], logs: [],
    members: [], perms: {}, joinReqs: [], joinCodes: [], page: 'dash', params: {}, hist: [], draft: null, errs: {} });
  resetUpdate();
}

/* ============ DATA LOADING (all reads go through RLS) ============ */
async function loadMe(user){
  await q(client.rpc('ensure_profile'));
  const prof = await q(client.from('profiles').select('*').eq('user_id', user.id).single());
  const patch = {};
  if (!prof.name && user.name) patch.name = user.name;
  if (user.email && prof.email !== user.email && String(prof.email).endsWith('@unknown')) patch.email = user.email;
  if (Object.keys(patch).length) await q(client.from('profiles').update(patch).eq('user_id', user.id));
  S.me = {
    id: user.id,
    name: prof.name || patch.name || user.name || user.email || 'ผู้ใช้',
    email: patch.email || prof.email,
    phone: prof.phone || '',
    position: prof.position || ''
  };
}
async function loadMemberships(){
  const rows = await q(client.from('org_members').select('role, org_id, organizations(id, name)').eq('user_id', S.me.id));
  S.orgs = rows.map(r => ({ id: r.org_id, name: r.organizations?.name || 'ทีม', role: r.role }));
  if (!S.org || !S.orgs.some(o => o.id === S.org.id)) S.org = S.orgs[0] || null;
  else S.org = S.orgs.find(o => o.id === S.org.id);
  S.pendingJoins = await q(client.from('join_requests').select('id, org_id, organizations(name)').eq('user_id', S.me.id).eq('status', 'pending'));
}
async function loadOrgData(){
  const oid = S.org.id;
  const [cats, reqs, logs, mem, perms, imgs] = await Promise.all([
    q(client.from('categories').select('*').eq('org_id', oid).order('sort_order')),
    q(client.from('requests').select('*').eq('org_id', oid).order('due_date')),
    q(client.from('request_logs').select('id, request_id, by_user, comment, status_changed_to, created_at, requests!inner(org_id)').eq('requests.org_id', oid).order('created_at', { ascending: true })),
    q(client.from('org_members').select('user_id, role, profiles(name, email, phone, position)').eq('org_id', oid)),
    q(client.from('org_permissions').select('*').eq('org_id', oid)),
    q(client.from('request_images').select('id, request_id, storage_path, sort_order, requests!inner(org_id)').eq('requests.org_id', oid).order('sort_order'))
  ]);
  S.categories = cats;
  S.photos = imgs;
  S.requests = reqs;
  S.logs = logs;
  S.members = mem.map(m => ({
    user_id: m.user_id, role: m.role,
    name: m.profiles?.name || m.profiles?.email || 'ไม่ทราบชื่อ',
    email: m.profiles?.email || '', phone: m.profiles?.phone || '', position: m.profiles?.position || ''
  }));
  S.perms = {
    editor: { create: true, edit: true, delete: false, categories: false, members: false, export: true },
    viewer: { create: false, edit: false, delete: false, categories: false, members: false, export: false }
  };
  perms.forEach(p => {
    const key = {};
    for (const [k, col] of Object.entries(PERM_COL)) key[k] = !!p[col];
    S.perms[p.role] = key;
  });
  if (role() === 'admin') {
    S.joinReqs = await q(client.from('join_requests').select('id, user_id, status, created_at, profiles(name, email)').eq('org_id', oid).eq('status', 'pending'));
    S.joinCodes = await q(client.from('join_codes').select('code, kind, created_at').eq('org_id', oid).is('revoked_at', null));
  } else {
    S.joinReqs = [];
    S.joinCodes = [];
  }
}
async function reloadOrg(){
  if (!S.org) return;
  await loadOrgData();
  render();
}
async function bootstrap(){
  try {
    const { data } = await client.auth.getSession();
    const user = data?.user;
    if (!user) { resetState(); return; }
    await loadMe(user);
    await loadMemberships();
    if (S.org) await loadOrgData();
  } catch (e) {
    S.loadError = e.message || String(e);
    if (!S.me) resetState();
  } finally {
    S.ready = true;
    render();
  }
}

/* ============ DERIVED DATA ============ */
function counts(){
  let active = 0, soon = 0, over = 0;
  S.requests.forEach(r => {
    if (r.status === 'pending' || r.status === 'in_progress') {
      active++;
      const st = dueState(r);
      if (st === 'over') over++;
      else if (st === 'soon') soon++;
    }
  });
  return { active, soon, over };
}
function grp(r){ const st = dueState(r); return st === 'over' ? 0 : st === 'closed' ? 2 : 1; }
function sortReqs(arr){
  return arr.sort((a,b) => grp(a) - grp(b)
    || (a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0)
    || tsOf(b.created_at) - tsOf(a.created_at));
}
function visibleReqs(){
  let a = S.requests.slice();
  if (S.filter !== 'all') a = a.filter(r => r.status === S.filter);
  const q = S.q.trim().toLowerCase();
  if (q) a = a.filter(r => [r.jr_no, r.customer, r.model_name, r.model_no, r.title].some(x => String(x||'').toLowerCase().includes(q)));
  const L = S.lf || {}, lc = v => String(v || '').toLowerCase();
  if (L.jr) a = a.filter(r => lc(r.jr_no).includes(lc(L.jr)));
  if (L.cust) a = a.filter(r => lc(r.customer).includes(lc(L.cust)));
  if (L.model) a = a.filter(r => r.model_name === L.model);
  if (L.cat) a = a.filter(r => r.category_id === L.cat);
  if (L.title) a = a.filter(r => lc(r.title).includes(lc(L.title)));
  if (L.dFrom) a = a.filter(r => r.due_date >= L.dFrom);
  if (L.dTo) a = a.filter(r => r.due_date <= L.dTo);
  return sortReqs(a);
}
function scopeReqs(){
  const sc = S.exportScope;
  const arr = S.requests.filter(r => {
    if (sc === 'all') return true;
    const open = r.status === 'pending' || r.status === 'in_progress';
    return open && (sc === 'active' || dueState(r) === 'over');
  });
  return sortReqs(arr);
}
function nextJrNo(meetingYmd){
  const d = parseYmd(meetingYmd);
  const prefix = `JR-${String(d.getFullYear()).slice(2)}${p2(d.getMonth()+1)}-`;
  const used = new Set(S.requests.map(r => r.jr_no));
  let n = S.requests.filter(r => String(r.jr_no).startsWith(prefix)).length + 1;
  while (used.has(prefix + String(n).padStart(3, '0'))) n++;
  return prefix + String(n).padStart(3, '0');
}

/* ============ RENDER: SHELL ============ */
function render(){
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.lang = 'th';
  const logged = !!S.me;
  $('login').hidden = logged;
  $('shell').hidden = !logged;
  if (!S.ready) { $('login').innerHTML = `<div class="lg-card"><div class="lg-logo">${LOGO(112)}</div><p class="lg-sub">กำลังโหลด…</p></div>`; return; }
  if (!logged) { renderLogin(); return; }
  renderHeader();
  renderPage();
  renderNav();
  hydratePhotos();
}
function renderHeader(){
  const u = S.me;
  $('hdr').innerHTML = `
    <div class="hdr-l">${LOGO(40)}
      <div style="min-width:0">
        <div class="app-t">จดโน๊ท (JodNote)</div>
        <div class="app-s">by Monte · ${VERSION}</div>
      </div>
    </div>
    <div class="hdr-r">
      ${S.org ? `<span class="chip rolechip">${ROLES[role()][0]}</span>` : ''}
      <button class="avatar" data-act="go" data-v="profile" aria-label="โปรไฟล์">${esc(initials(u.name))}</button>
    </div>`;
}
function renderPage(){
  const fn = S.org ? (PAGES[S.page] || PAGES.dash) : PAGES.onboard;
  const o = fn();
  $('page').innerHTML = `
    <div class="pbar">
      ${o.back ? `<button class="ibtn" data-act="back" aria-label="ย้อนกลับ">${I('back',22)}</button>` : ''}
      <h1>${o.title}</h1>
      <div class="grow"></div>
      ${o.actions || ''}
    </div>
    <div class="wrap">${o.html}</div>`;
}
function renderNav(){
  const nav = $('nav');
  nav.hidden = !S.org;
  if (!S.org) { nav.innerHTML = ''; return; }
  const it = (p, l, ic, on = S.page === p) => `<button class="ni ${on?'on':''}" data-act="tab" data-v="${p}">${I(ic,22)}<span>${l}</span></button>`;
  const MORE = ['more', 'profile', 'team', 'history', 'settings', 'about', 'export'];
  nav.innerHTML =
    it('dash', 'หน้าหลัก', 'home') +
    it('board', 'Dashboard', 'chart') +
    (can('create') ? `<button class="fab" data-act="new" aria-label="เพิ่มรายการใหม่">${I('plus',26)}</button>` +
      `<button class="ni ni-new" data-act="new">${I('plus',22)}<span>เพิ่มรายการ</span></button>` : '<span></span>') +
    it('ptl', 'Project Timeline', 'timeline') +
    it('more', 'More', 'more', MORE.includes(S.page));
}
function roleBanner(){
  return role() === 'viewer'
    ? `<div class="banner">${I('shield',18)} บัญชีผู้ดู: ดูข้อมูลได้อย่างเดียว ปุ่มเพิ่มและแก้ไขถูกซ่อนไว้</div>`
    : '';
}

/* ============ ROUTER ============ */
function resetUpdate(){ S.upText = ''; S.upStatus = ''; }
function go(p, params = {}, push = true){
  if (push) S.hist.push({ page: S.page, params: S.params });
  S.page = p; S.params = params; S.draft = p === 'form' ? S.draft : null; resetUpdate();
  render(); window.scrollTo(0,0);
}
function tab(p){
  S.hist = []; S.page = p; S.params = {}; S.draft = null; resetUpdate();
  render(); window.scrollTo(0,0);
}
function back(){
  const h = S.hist.pop();
  if (!h) { tab('dash'); return; }
  S.page = h.page; S.params = h.params; S.draft = null; resetUpdate();
  render(); window.scrollTo(0,0);
}

/* ============ PAGES ============ */
const PAGES = {};

PAGES.onboard = () => ({
  title: 'เริ่มต้นใช้งาน',
  html: `
    ${S.loadError ? `<div class="banner">${I('info',18)} ${esc(S.loadError)}</div>` : ''}
    ${S.pendingJoins.length ? `<div class="banner">${I('clock',18)} รอหัวหน้าทีมอนุมัติ: ${S.pendingJoins.map(p => esc(p.organizations?.name || 'ทีม')).join(', ')}</div>` : ''}
    <section class="card">
      <h2>สร้างทีมใหม่</h2>
      <p class="muted sm">คุณจะเป็นหัวหน้าทีม และสร้างรหัสเชิญให้สมาชิกได้</p>
      <div class="field"><label for="org-name">ชื่อทีม / โรงงาน</label><input id="org-name" placeholder="เช่น ฝ่ายผลิต ไลน์ 2"></div>
      <button class="btn pri block" data-act="org-create">สร้างทีม</button>
    </section>
    <section class="card">
      <h2>เข้าร่วมทีมด้วยรหัสเชิญ</h2>
      <p class="muted sm">การเข้าร่วมด้วยรหัสของสมาชิกต้องรอหัวหน้าทีมอนุมัติ</p>
      <div class="field"><label for="org-code">รหัสเชิญ</label><input id="org-code" class="mono" placeholder="เช่น JN-7K2QXM" autocapitalize="characters"></div>
      <button class="btn acc block" data-act="org-join">เข้าร่วมทีม</button>
    </section>
    <button class="btn block" data-act="logout">${I('logout',18)} ออกจากระบบ</button>`
});

PAGES.dash = () => {
  const c = counts();
  return {
    title: 'หน้าหลัก',
    actions: can('create') ? `<button class="btn pri sm" data-act="new">${I('plus',16)} เพิ่มรายการ</button>` : '',
    html: `
      ${roleBanner()}
      <div class="stats">
        <div class="stat stat-a"><b>${c.active}</b><span>งานค้างทั้งหมด</span></div>
        <div class="stat stat-s"><b>${c.soon}</b><span>ใกล้ครบกำหนด (≤ 3 วัน)</span></div>
        <div class="stat stat-o"><b>${c.over}</b><span>เกินกำหนด</span></div>
      </div>
      <label class="searchbox">${I('search',18)}
        <input id="q" type="search" placeholder="ค้นหา JR No., ลูกค้า, โมเดล, หัวข้อ" value="${esc(S.q)}" aria-label="ค้นหารายการ">
      </label>
      <div class="pills">${[['all','ทั้งหมด'],['pending','รอแก้ไข'],['in_progress','กำลังทำ'],['done','เสร็จสิ้น']].map(([v,l]) =>
        `<button class="pill ${S.filter===v?'on':''}" data-act="filter" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="lf-bar">
        <button class="btn sm ${lfActive() ? 'pri' : ''}" data-act="lf-filter">ตัวกรองคอลัมน์${lfActive() ? ` (${lfActive()})` : ''}</button>
        ${lfActive() ? `<button class="btn sm" data-act="lf-clear">ล้างตัวกรอง</button>` : ''}
      </div>
      <div id="list">${listHtml()}</div>
      <div id="tbl">${tblHtml()}</div>`
  };
};
function lfActive(){ const L = S.lf || {}; return ['jr','cust','model','cat','title','dFrom','dTo'].filter(k => L[k]).length; }
function renderList(){
  const el = $('list'); if (el) el.innerHTML = listHtml();
  const t = $('tbl'); if (t) t.innerHTML = tblHtml();
}
/* ตารางรายการสำหรับจอคอม (951px ขึ้นไป) */
function tblHtml(){
  const arr = visibleReqs();
  if (!arr.length) return listHtml();
  const th = ['JR No.','ลูกค้า','Model','หมวดหมู่','หัวข้อ','วันที่ประชุม','วันที่ต้องการ','กำหนด','ประวัติ','สถานะ'];
  return `<div class="req-tbl-wrap"><table class="req-tbl">
    <thead><tr>${th.map(h => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${arr.map(r => {
      const st = dueState(r), nLogs = S.logs.filter(l => l.request_id === r.id).length;
      return `<tr class="due-${st}" data-act="open" data-id="${r.id}" tabindex="0">
        <td class="mono"><b>${esc(r.jr_no)}</b></td>
        <td>${esc(r.customer)}</td>
        <td>${esc(r.model_name)}${r.model_no ? ` (${esc(r.model_no)})` : ''}</td>
        <td>${esc(catName(r.category_id))}</td>
        <td class="ttl-c">${esc(r.title)}</td>
        <td>${fmtDate(r.meeting_date)}</td>
        <td>${fmtDate(r.due_date)}</td>
        <td><span class="due-txt ${st}">${dueText(r)}</span></td>
        <td>${nLogs}</td>
        <td><span class="chip ${STATUS[r.status][1]}">${STATUS[r.status][0]}</span></td>
      </tr>`;
    }).join('')}</tbody></table></div>`;
}
function listHtml(){
  const arr = visibleReqs();
  if (!arr.length) return `<div class="card empty">${I('search',30)}<p>${S.requests.length ? 'ไม่พบรายการที่ตรงกับเงื่อนไข' : 'ยังไม่มีรายการ'}</p>${can('create') ? `<button class="btn pri sm" data-act="new">${I('plus',16)} เพิ่มรายการ</button>` : ''}</div>`;
  return arr.map(reqCard).join('');
}
function reqCard(r){
  const st = dueState(r);
  const nLogs = S.logs.filter(l => l.request_id === r.id).length;
  return `
    <article class="card req due-${st}" data-act="open" data-id="${r.id}">
      <div class="row">
        <span class="chip ${STATUS[r.status][1]}">${STATUS[r.status][0]}</span>
        <span class="due-txt ${st}">${dueText(r)}</span>
      </div>
      <div class="jr">${esc(r.jr_no)} · ${esc(catName(r.category_id))}</div>
      <div class="cust">${esc(r.customer)} — ${esc(r.model_name)}${r.model_no ? ` (${esc(r.model_no)})` : ''}</div>
      <div class="ttl">${esc(r.title)}</div>
      <div class="meta">
        <span>${I('chat',15)} ${nLogs}</span>
        <span>${I('clock',15)} ครบกำหนด ${fmtDate(r.due_date)}</span>
      </div>
    </article>`;
}

/* ---- Create / edit form ---- */
function blankDraft(){
  return { id: null, meeting_date: addDays(0), customer: '', model_name: '', model_no: '', jr_no: '',
    category_id: S.categories[0]?.id || null, title: '', description: '', due_date: addDays(7), pending: [] };
}
function draftFrom(r){
  return { id: r.id, meeting_date: r.meeting_date, customer: r.customer, model_name: r.model_name,
    model_no: r.model_no || '', jr_no: r.jr_no || '', category_id: r.category_id, title: r.title,
    description: r.description || '', due_date: r.due_date, pending: [] };
}
PAGES.form = () => {
  if (!S.draft) S.draft = blankDraft();
  const d = S.draft, E = S.errs || {};
  const custs = [...new Set(S.requests.map(r => r.customer))].sort();
  const err = k => E[k] ? `<span class="err">${E[k]}</span>` : '';
  const fld = (lab, key, type='text', req=false, extra='') =>
    `<div class="field"><label for="f-${key}">${lab}${req ? ' <em>*</em>' : ''}</label>
     <input id="f-${key}" data-f="${key}" type="${type}" value="${esc(d[key])}" ${extra}>
     ${err(key)}</div>`;
  const jrShown = d.id ? esc(d.jr_no) : `<span id="jr-preview">${nextJrNo(d.meeting_date)}</span>`;
  return {
    title: d.id ? 'แก้ไขรายการ' : 'เพิ่มรายการใหม่',
    back: true,
    html: `
      <datalist id="dl-cust">${[...new Set(S.requests.map(r => r.customer))].sort().map(c => `<option value="${esc(c)}"></option>`).join('')}</datalist>
      <form class="form compact" onsubmit="return false">
        <div class="field jr-box">
          <span class="lbl2">JR No. ${d.id ? '' : '<small class="muted">(รันอัตโนมัติ)</small>'}</span>
          <div class="jr-val mono">${jrShown}</div>
        </div>
        <div class="row2">
          ${fld('วันที่ประชุม','meeting_date','date')}
          ${fld('ลูกค้า','customer','text',true,'list="dl-cust" autocomplete="off" placeholder="พิมพ์หรือเลือก"')}
        </div>
        <div class="row2">
          ${fld('ชื่อโมเดล','model_name','text',true,'placeholder="เช่น AP-220"')}
          ${fld('รหัสโมเดล','model_no','text',false,'placeholder="เช่น AP220-A"')}
        </div>
        <div class="field">
          <span class="lbl2">หมวดหมู่</span>
          <div class="pills">${S.categories.map(c => `<button type="button" class="pill ${d.category_id===c.id?'on':''}" data-act="cat" data-v="${c.id}">${esc(c.name)}</button>`).join('')}</div>
        </div>
        ${fld('หัวข้อเรื่อง','title','text',true,'placeholder="สรุปสั้น ๆ"')}
        <div class="field">
          <label for="f-description">รายละเอียด</label>
          <textarea id="f-description" data-f="description" rows="3" placeholder="อธิบายปัญหาหรือสิ่งที่ต้องทำ">${esc(d.description)}</textarea>
        </div>
        ${fld('วันที่ต้องการ (กำหนดเสร็จ)','due_date','date',true)}
        ${photoFormBlock(d)}
        <button type="button" class="btn acc block" data-act="save-req">บันทึกรายการ</button>
        ${d.id && can('delete') ? `<div class="danger-zone"><p class="muted sm">การลบจะลบประวัติและรูปทั้งหมดของรายการนี้ ไม่สามารถกู้คืนได้</p><button type="button" class="btn danger block" data-act="del-ask" data-id="${d.id}">${I('trash',18)} ลบรายการ</button></div>` : ''}
      </form>`
  };
};

async function saveReq(){
  const d = S.draft, E = {};
  const pending = d.pending || [];
  if (!d.customer.trim()) E.customer = 'กรุณาระบุชื่อลูกค้า';
  if (!d.model_name.trim()) E.model_name = 'กรุณาระบุชื่อโมเดล';
  if (!d.title.trim()) E.title = 'กรุณาระบุหัวข้อเรื่อง';
  if (!d.due_date) E.due_date = 'กรุณาระบุวันที่ต้องการ';
  else if (d.meeting_date && d.due_date < d.meeting_date) E.due_date = 'วันที่ต้องการต้องไม่ก่อนวันประชุม';
  S.errs = E;
  if (Object.keys(E).length) { toast('กรุณากรอกข้อมูลที่จำเป็นให้ครบ'); render(); return; }
  const payload = {
    customer: d.customer.trim(), model_name: d.model_name.trim(), model_no: d.model_no.trim(),
    category_id: d.category_id || null, title: d.title.trim(), description: d.description.trim(),
    meeting_date: d.meeting_date, due_date: d.due_date
  };
  const jr = d.jr_no.trim();
  if (d.id) {
    if (jr) payload.jr_no = jr;
    payload.updated_at = new Date().toISOString();
    await q(client.from('requests').update(payload).eq('id', d.id));
    // บันทึกประวัติเฉพาะตอนข้อมูลตัวหนังสือเปลี่ยนจริง (แก้รูปอย่างเดียวไม่นับ)
    const orig = getReq(d.id) || {};
    const fields = ['customer','model_name','model_no','category_id','title','description','meeting_date','due_date','jr_no'];
    const changed = fields.some(k => String(payload[k] ?? '') !== String(orig[k] ?? ''));
    if (changed) await q(client.from('request_logs').insert({ request_id: d.id, by_user: S.me.id, comment: 'แก้ไขข้อมูลรายการ', status_changed_to: null }));
    await uploadPending(d.id, pending);
    S.draft = null; S.errs = {};
    await loadOrgData();
    toast('บันทึกการแก้ไขแล้ว');
    back();
    return;
  }
  payload.org_id = S.org.id;
  payload.created_by = S.me.id;
  payload.status = 'pending';
  payload.jr_no = jr || nextJrNo(d.meeting_date);
  const rows = await q(client.from('requests').insert(payload).select('id'));
  await uploadPending(rows[0].id, pending);
  S.draft = null; S.errs = {};
  await loadOrgData();
  toast('บันทึกรายการแล้ว');
  S.hist = []; S.page = 'detail'; S.params = { id: rows[0].id };
  render(); window.scrollTo(0,0);
}

/* ---- Detail & timeline ---- */
PAGES.detail = () => {
  const r = getReq(S.params.id);
  if (!r) return { title: 'ไม่พบรายการ', back: true, html: `<div class="card empty"><p>รายการนี้ถูกลบแล้ว หรือคุณไม่มีสิทธิ์เข้าถึง</p></div>` };
  const st = dueState(r);
  const logs = S.logs.filter(l => l.request_id === r.id);
  const tl = [
    { ts: r.created_at, by: r.created_by, comment: 'สร้างรายการ', status: null },
    ...logs.map(l => ({ ts: l.created_at, by: l.by_user, comment: l.comment, status: l.status_changed_to }))
  ];
  const canE = can('edit');
  const photoBlock = detailPhotoBlock(r, canE);
  return {
    title: esc(r.jr_no),
    back: true,
    actions: `${can('export') ? `<button class="ibtn" data-act="report-open" data-id="${r.id}" aria-label="ส่งออกรายงาน A4">${I('export',20)}</button>` : ''}${canE ? `<button class="ibtn" data-act="edit" data-id="${r.id}" aria-label="แก้ไขรายการ">${I('edit',20)}</button>` : ''}`,
    html: `
      <section class="card due-${st}">
        <div class="row">
          <span class="chip ${STATUS[r.status][1]}">${STATUS[r.status][0]}</span>
          <span class="due-txt ${st}">${dueText(r)}</span>
        </div>
        <h2 class="det-t">${esc(r.title)}</h2>
        <dl class="kv">
          <dt>JR No.</dt><dd>${esc(r.jr_no)}</dd>
          <dt>ลูกค้า</dt><dd>${esc(r.customer)}</dd>
          <dt>โมเดล</dt><dd>${esc(r.model_name)}${r.model_no ? ` (${esc(r.model_no)})` : ''}</dd>
          <dt>หมวดหมู่</dt><dd>${esc(catName(r.category_id))}</dd>
          <dt>วันที่ประชุม</dt><dd>${fmtDate(r.meeting_date)}</dd>
          <dt>วันที่ต้องการ</dt><dd>${fmtDate(r.due_date)}</dd>
          <dt>สร้างโดย</dt><dd>${esc(userName(r.created_by))} · ${fmtDT(r.created_at)}</dd>
        </dl>
        <p class="desc">${esc(r.description || 'ไม่มีรายละเอียดเพิ่มเติม')}</p>
        ${photoBlock}
      </section>

      ${canE ? `
      <section class="card">
        <h2>อัปเดตงาน</h2>
        <div class="field">
          <label for="upt">บันทึกความคืบหน้า / การแก้ไข <em>*</em></label>
          <textarea id="upt" placeholder="เช่น เปลี่ยนแผ่นรองแล้ว รอทดสอบ">${esc(S.upText)}</textarea>
        </div>
        <div class="lbl">อัปเดตสถานะ (ไม่บังคับ)</div>
        <div class="pills">${[['', 'ไม่เปลี่ยน'], ...Object.keys(STATUS).map(k => [k, STATUS[k][0]])].map(([v,l]) =>
          `<button class="pill ${S.upStatus===v?'on':''}" data-act="pick-status" data-v="${v}">${l}</button>`).join('')}</div>
        <button class="btn acc block" data-act="post-update" data-id="${r.id}">บันทึกอัปเดต</button>
      </section>` : ''}

      <section class="card">
        <h2>ประวัติการอัปเดต</h2>
        <div class="tl">${tl.map(t => `
          <div class="tl-i">
            <div class="when">${fmtDT(t.ts)} · ${esc(userName(t.by))}</div>
            <p>${esc(t.comment)}</p>
            ${t.status ? `<span class="chip ${STATUS[t.status][1]}">เปลี่ยนสถานะเป็น ${STATUS[t.status][0]}</span>` : ''}
          </div>`).join('')}
        </div>
      </section>`
  };
};

async function postUpdate(id){
  const r = getReq(id);
  const txt = S.upText.trim();
  if (!txt) { toast('กรุณาพิมพ์บันทึกความคืบหน้า'); const t = $('upt'); if (t) t.focus(); return; }
  const change = S.upStatus && S.upStatus !== r.status ? S.upStatus : null;
  await q(client.from('request_logs').insert({ request_id: id, by_user: S.me.id, comment: txt, status_changed_to: change }));
  if (change) await q(client.from('requests').update({ status: change, updated_at: new Date().toISOString() }).eq('id', id));
  resetUpdate();
  await loadOrgData();
  toast('บันทึกอัปเดตแล้ว' + (change ? ` · สถานะเป็น ${STATUS[change][0]}` : ''));
  render();
}
async function deleteReq(id){
  S.draft = null;
  await q(client.from('requests').delete().eq('id', id));
  await loadOrgData();
  toast('ลบรายการแล้ว');
  tab('dash');
}

/* ---- Dashboard ---- */
function lrPct(vals){
  const tot = vals.reduce((a,b) => a+b, 0);
  if (!tot) return vals.map(() => 0);
  const raw = vals.map(v => v*100/tot);
  const fl = raw.map(Math.floor);
  let rem = 100 - fl.reduce((a,b) => a+b, 0);
  raw.map((r,i) => [r - fl[i], i]).sort((a,b) => b[0]-a[0]).slice(0, rem).forEach(([,i]) => fl[i]++);
  return fl;
}
function donutSvg(items, total){
  const C = 2 * Math.PI * 55;
  let segs = '';
  if (!total) {
    segs = `<circle cx="75" cy="75" r="55" fill="none" stroke="var(--line)" stroke-width="22"/>`;
  } else {
    let cum = 0;
    items.forEach(it => {
      if (!it.n) return;
      const frac = it.n / total, dash = Math.max(0, frac * C - 2);
      segs += `<circle cx="75" cy="75" r="55" fill="none" stroke="${it.color}" stroke-width="22" stroke-dasharray="${dash.toFixed(2)} ${(C-dash).toFixed(2)}" stroke-dashoffset="${(-cum*C).toFixed(2)}" transform="rotate(-90 75 75)"/>`;
      cum += frac;
    });
  }
  return `<svg class="donut" viewBox="0 0 150 150" role="img" aria-label="กราฟโดนัทสัดส่วนประเภทปัญหา">
    ${segs}
    <text x="75" y="72" text-anchor="middle" font-size="20" font-weight="700" fill="var(--ink)">${total}</text>
    <text x="75" y="90" text-anchor="middle" font-size="10" fill="var(--muted)">งานทั้งหมด</text>
  </svg>`;
}
PAGES.board = () => {
  const total = S.requests.length;
  const done = S.requests.filter(r => r.status === 'done').length;
  const pct = total ? done * 100 / total : 0;
  const open = S.requests.filter(r => r.status === 'pending' || r.status === 'in_progress').length;
  const now = new Date(), cur = new Date(now.getFullYear(), now.getMonth(), 1);
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(cur.getFullYear(), cur.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${p2(d.getMonth()+1)}`;
    months.push({ label: TH_M[d.getMonth()], n: S.requests.filter(r => r.meeting_date.slice(0,7) === key).length });
  }
  const maxM = Math.max(1, ...months.map(m => m.n));
  const W = 360, H = 200, pad = 24, slot = (W - pad*2) / 12, base = 160, top = 26;
  const bars = months.map((m,i) => {
    const h = m.n / maxM * (base - top), x = pad + i*slot + slot*0.2, bw = slot*0.6;
    return `<rect class="bar" x="${x.toFixed(1)}" y="${(base-h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="url(#barG)"/>
      <text x="${(x+bw/2).toFixed(1)}" y="${(base-h-4).toFixed(1)}" text-anchor="middle" font-size="10" fill="var(--ink)">${m.n}</text>
      <text x="${(x+bw/2).toFixed(1)}" y="${base+15}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${m.label}</text>`;
  }).join('');
  const cats = S.categories.map(c => ({ c, n: countCat(c.id) }));
  const shares = lrPct(cats.map(x => x.n));
  return {
    title: 'Dashboard',
    actions: can('export') ? `<button class="btn sm" data-act="go" data-v="export">${I('export',16)} ส่งออก</button>` : '',
    html: `<div class="dash-cols">
      <section class="card">
        <div class="lbl">ภาพรวมงานทั้งหมด</div>
        <div class="stats stats-2">
          <div class="stat stat-a"><b>${total}</b><span>งานทั้งหมด</span></div>
          <div class="stat stat-ok"><b>${done}</b><span>งานที่ปิดแล้ว</span></div>
          <div class="stat stat-y"><b>${pct.toFixed(1)}%</b><span>%Yield</span></div>
          <div class="stat stat-s"><b>${open}</b><span>งานที่ยังไม่ปิด</span></div>
        </div>
        <p class="muted sm">%Yield = งานที่ปิดแล้ว (เสร็จสิ้น) ÷ งานทั้งหมด × 100 โดยงานยกเลิกนับอยู่ในงานทั้งหมด</p>
      </section>
      <section class="card">
        <div class="lbl">จำนวนงานทั้งหมดในแต่ละเดือน (ตามวันที่ประชุม 12 เดือนล่าสุด)</div>
        <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟแท่งจำนวนงานทั้งหมดในแต่ละเดือน">
          <defs><linearGradient id="barG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7DD3FC"/><stop offset="1" stop-color="#0EA5E9"/></linearGradient></defs>
          <line x1="${pad}" x2="${W-pad}" y1="${base}" y2="${base}" stroke="var(--line)"/>
          ${bars}
        </svg>
      </section>
      <section class="card">
        <div class="seg">${[['all','แบบรวม'],['cat','แยกประเภท']].map(([v,l]) =>
          `<button class="${S.boardTab===v?'on':''}" data-act="board-tab" data-v="${v}">${l}</button>`).join('')}</div>
        ${S.boardTab === 'all' ? `
        <div class="lbl">สัดส่วนงานแต่ละประเภทปัญหา</div>
        <div class="donut-wrap">
          ${donutSvg(cats.map((x,i) => ({ n: x.n, color: PIE_COLORS[i % PIE_COLORS.length] })), total)}
          <div class="legend">
            ${cats.map((x,i) => `
              <div class="lg-row">
                <span class="sw" style="background:${PIE_COLORS[i % PIE_COLORS.length]}"></span>
                <span class="lg-name">${esc(x.c.name)}</span>
                <span class="lg-pct">${shares[i]}%</span>
              </div>`).join('')}
          </div>
        </div>` : `
        <div class="lbl">งานแต่ละประเภท (ทั้งหมด / เปิดอยู่ / ปิดแล้ว)</div>
        ${cats.map((x,i) => {
          const rs = S.requests.filter(r => r.category_id === x.c.id);
          const op = rs.filter(r => r.status === 'pending' || r.status === 'in_progress').length;
          const dn = rs.filter(r => r.status === 'done').length;
          return `
          <div class="cat-row2">
            <span class="sw" style="background:${PIE_COLORS[i % PIE_COLORS.length]}"></span>
            <div class="cat-main">
              <div class="cat-name">${esc(x.c.name)}</div>
              <div class="cat-sub">เปิดอยู่ ${op} · ปิดแล้ว ${dn}</div>
            </div>
            <div class="cat-tot"><b>${x.n}</b><span>${shares[i]}%</span></div>
          </div>`; }).join('')}`}
      </section></div>`
  };
};

/* ---- Project timeline (list-style Gantt) ---- */
PAGES.ptl = () => {
  if (!S.ptl) S.ptl = { model: '', cust: '', q: '', range: 120, st: 'open', cf: {}, dFrom: '', dTo: '' };
  const F = S.ptl, CF = F.cf || {};
  const DW = 22, LW = 258, MONTHS = TH_M;
  const now = new Date(); now.setHours(0,0,0,0);
  const today = now.getTime();
  // ถ้าเลือกวันที่เอง ใช้ช่วงนั้นแทนปุ่มช่วงที่แสดง (ค่าว่าง = ใช้ค่าเดิม)
  const cFrom = F.dFrom ? parseYmd(F.dFrom).getTime() : null;
  const cTo = F.dTo ? parseYmd(F.dTo).getTime() : null;
  const from = cFrom ?? (today - 30 * DAY);
  const N = cTo !== null && cTo >= from ? Math.min(Math.round((cTo - from) / DAY) + 1, 400) : Number(F.range);
  const idx = s => Math.round((parseYmd(s).getTime() - from) / DAY);
  const short = s => { const d = parseYmd(s); return `${p2(d.getDate())}/${p2(d.getMonth()+1)}`; };
  const isClosed = r => r.status === 'done' || r.status === 'cancelled';
  const prog = r => r.status === 'done' ? 100 : r.status === 'in_progress' ? 50 : 0;
  const stateOf = r => r.status === 'done' ? 's-done' : dueState(r) === 'over' ? 's-over' : r.status === 'in_progress' ? 's-prog' : 's-pend';
  const stLabel = { open: 'ยังไม่เสร็จ', all: 'ทั้งหมด', done: 'เสร็จแล้ว' };
  const active = ['jr','ds','model','prog','sFrom','sTo','eFrom','eTo'].filter(k => CF[k]).length;

  let rows = S.requests.filter(r => r.status !== 'cancelled');
  if (F.st === 'open') rows = rows.filter(r => r.status !== 'done');
  if (F.st === 'done') rows = rows.filter(r => r.status === 'done');
  if (F.model) rows = rows.filter(r => r.model_name === F.model);
  if (F.cust) rows = rows.filter(r => r.customer === F.cust);
  const q = F.q.trim().toLowerCase();
  if (q) rows = rows.filter(r => [r.jr_no, r.title].some(x => String(x || '').toLowerCase().includes(q)));
  const lc = v => String(v || '').toLowerCase();
  if (CF.jr) rows = rows.filter(r => lc(r.jr_no).includes(lc(CF.jr)));
  if (CF.ds) rows = rows.filter(r => lc(r.title).includes(lc(CF.ds)));
  if (CF.model) rows = rows.filter(r => r.model_name === CF.model);
  if (CF.prog !== undefined && CF.prog !== '') rows = rows.filter(r => String(prog(r)) === String(CF.prog));
  if (CF.sFrom) rows = rows.filter(r => r.meeting_date >= CF.sFrom);
  if (CF.sTo) rows = rows.filter(r => r.meeting_date <= CF.sTo);
  if (CF.eFrom) rows = rows.filter(r => r.due_date >= CF.eFrom);
  if (CF.eTo) rows = rows.filter(r => r.due_date <= CF.eTo);
  rows.sort((a, b) => (a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0));

  const models = [...new Set(S.requests.map(r => r.model_name))].sort();
  const custs = [...new Set(S.requests.map(r => r.customer))].sort();
  const openAll = S.requests.filter(r => !isClosed(r));
  const late = openAll.filter(r => dueState(r) === 'over').length;

  const WD = ['อา','จ','อ','พ','พฤ','ศ','ส'];
  const days = [];
  for (let i = 0; i < N; i++) {
    const d = new Date(from + i * DAY);
    days.push({ day: d.getDate(), wd: WD[d.getDay()], we: d.getDay() === 0 || d.getDay() === 6, td: from + i * DAY === today, m: d.getMonth(), y: d.getFullYear() });
  }
  const months = [];
  days.forEach(d => {
    const last = months[months.length - 1];
    if (last && last.m === d.m && last.y === d.y) last.n++; else months.push({ m: d.m, y: d.y, n: 1 });
  });
  const monthRow = months.map((m, i) => `<div class="gt-mh ${i % 2 ? 'gt-mh-b' : 'gt-mh-a'}" style="width:${m.n*DW}px">${MONTHS[m.m]} ${String(m.y).slice(-2)}</div>`).join('');
  const dayRow = days.map(d => `<div class="gt-dh ${d.td ? 'td' : d.we ? 'we' : ''}" style="width:${DW}px;height:20px">${d.day}</div>`).join('');
  const wdRow = days.map(d => `<div class="gt-dh ${d.td ? 'td' : d.we ? 'we' : ''}" style="width:${DW}px;height:16px;font-size:9.5px">${d.wd}</div>`).join('');
  const shade = `linear-gradient(to right, ${days.map((d, i) => `${d.td ? 'rgba(253,224,71,.4)' : d.we ? 'rgba(148,163,184,.16)' : 'transparent'} ${i*DW}px ${(i+1)*DW}px`).join(',')})`;
  const todayIdx = Math.round((today - from) / DAY);

  const wl = days.map((d, i) => {
    const n = rows.filter(r => !isClosed(r) && idx(r.meeting_date) <= i && i <= idx(r.due_date)).length;
    return `<div class="gt-wv" style="width:${DW}px;background:rgba(59,130,246,${Math.min(0.75, n*0.14).toFixed(2)})">${n || ''}</div>`;
  }).join('');

  const fbtn = (k, label) => `<button class="fbtn ${CF[k] ? 'on' : ''}" data-act="pt-filter" aria-label="ตัวกรอง ${label}" title="ตัวกรอง ${label}">▾</button>`;

  const body = rows.map((r, i) => {
    const a = idx(r.meeting_date), b = idx(r.due_date), p = prog(r);
    let bar = '';
    if (b >= 0 && a <= N - 1) {
      const ca = Math.max(0, a), cb = Math.min(N - 1, b);
      bar = `<div class="gt-b ${stateOf(r)}" data-act="open" data-id="${r.id}" style="left:${ca*DW}px;width:${(cb-ca+1)*DW}px"><div class="fl" style="width:${p}%"></div><span class="pc">${p}%</span></div>`;
    }
    return `
      <div class="gt-row ${dueState(r) === 'over' ? 'over' : ''}">
        <div class="gt-stk" style="width:${LW}px">
          <div class="gt-c w-it">${i+1}</div>
          <div class="gt-c w-jr" title="${esc(r.jr_no || '-')}">${esc(r.jr_no || '-')}</div>
          <div class="gt-c w-ds">
            <div class="ds-t" title="${esc(r.title)}">${esc(r.title)}</div>
            <div class="ds-m">${esc(r.model_name)} · ${p}% · ${short(r.meeting_date)}→${short(r.due_date)}</div>
          </div>
        </div>
        <div class="gt-tl" style="width:${N*DW}px;background:${shade}">
          ${bar}
          ${todayIdx >= 0 && todayIdx < N ? `<div class="gt-tod" style="left:${todayIdx*DW + DW/2}px"></div>` : ''}
        </div>
      </div>`;
  }).join('');

  return {
    title: 'Project Timeline',
    html: `
      <section class="card" style="padding:10px">
        <div class="ptl-bar">
          <div><label for="pt-c">ลูกค้า</label><select id="pt-c" data-ptl="cust"><option value="">ทุกลูกค้า</option>${custs.map(c => `<option value="${esc(c)}" ${F.cust===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
          <div><label for="pt-m">Model</label><select id="pt-m" data-ptl="model"><option value="">ทุก Model</option>${models.map(m => `<option value="${esc(m)}" ${F.model===m?'selected':''}>${esc(m)}</option>`).join('')}</select></div>
          <div><label for="pt-r">ช่วงที่แสดง</label><select id="pt-r" data-ptl="range" ${F.dFrom || F.dTo ? 'disabled' : ''}>${[60,120,180].map(n => `<option value="${n}" ${F.range==n?'selected':''}>${n} วัน</option>`).join('')}</select></div>
          <div><label for="pt-df">จากวันที่</label><input id="pt-df" type="date" value="${esc(F.dFrom || '')}" data-ptl="dFrom"></div>
          <div><label for="pt-dt">ถึงวันที่</label><input id="pt-dt" type="date" value="${esc(F.dTo || '')}" data-ptl="dTo"></div>
          <div><label for="pt-s">สถานะงาน</label><select id="pt-s" data-ptl="st">${Object.keys(stLabel).map(k => `<option value="${k}" ${F.st===k?'selected':''}>${stLabel[k]}</option>`).join('')}</select></div>
          <div class="full"><label for="pt-q">ค้นหา</label><input id="pt-q" type="search" value="${esc(F.q)}" placeholder="JR / รายการ" data-ptl="q"></div>
        </div>
        <div class="ptl-sum">${openAll.length} JR ยังไม่ Completed · เลยกำหนด ${late} · แสดง ${rows.length} รายการ · วันนี้ ${fmtDate(ymd(now))}</div>
        <div class="ptl-cf">
          <button class="btn sm ${active ? 'pri' : ''}" data-act="pt-filter">ตัวกรองคอลัมน์${active ? ` (${active})` : ''}</button>
          ${active ? `<button class="btn sm" data-act="pt-clear">ล้างตัวกรอง</button>` : ''}
        </div>
        <div class="gt-scroll"><div class="gt-grid" style="width:${LW+N*DW}px">
          <div class="gt-hdr" style="height:56px">
            <div class="gt-stk" style="width:${LW}px">
              <div class="gt-c w-it hc">ITEM</div>
              <div class="gt-c w-jr hc">JR NO. ${fbtn('jr','JR NO.')}</div>
              <div class="gt-c w-ds hc">DESCRIPTION ${fbtn('ds','DESCRIPTION')}</div>
            </div>
            <div class="gt-tl" style="width:${N*DW}px;height:56px;display:flex;flex-direction:column">
              <div style="display:flex;height:20px">${monthRow}</div>
              <div style="display:flex;height:20px">${dayRow}</div>
              <div style="display:flex;height:16px">${wdRow}</div>
            </div>
          </div>
          <div class="gt-wl" style="height:24px">
            <div class="gt-stk" style="width:${LW}px;background:var(--bg)"><div class="gt-c" style="width:${LW}px;font-weight:700">จำนวนงานในแต่ละวัน (Work Load)</div></div>
            <div class="gt-tl" style="width:${N*DW}px;display:flex">${wl}</div>
          </div>
          ${body || '<div class="empty" style="padding:14px">ไม่มีรายการตามเงื่อนไข</div>'}
        </div></div>
        <div class="gt-leg">
          <span><i style="background:repeating-linear-gradient(135deg,#FCA5A5 0 4px,#F87171 4px 8px)"></i>เลยกำหนด</span>
          <span><i style="background:#6366F1"></i>กำลังทำ</span>
          <span><i style="background:#EFF6FF;border:1.5px dashed #2563EB"></i>ยังไม่เริ่ม</span>
          <span><i style="background:#10B981"></i>เสร็จสิ้น</span>
          <span><i style="background:#FDE047"></i>วันนี้</span>
        </div>
        <p class="muted sm" style="margin:6px 0 0">ความคืบหน้า: เสร็จสิ้น 100% · กำลังทำ 50% · รอแก้ไข 0% · แตะแถบเพื่อเปิดรายการ</p>
      </section>`
  };
};

/* ---- Export ---- */
PAGES.export = () => {
  if (!can('export')) return { title: 'ส่งออกรายงาน', back: true, html: `<div class="card empty">${I('shield',30)}<p>บทบาทนี้ยังไม่ได้รับสิทธิ์ส่งออกรายงาน (หัวหน้าทีมเปิดได้ในหน้าทีมและสิทธิ์)</p></div>` };
  const list = scopeReqs();
  return {
    title: 'ส่งออกรายงาน',
    back: true,
    html: `
      <section class="card">
        <div class="lbl">เลือกรายการที่จะส่งออก</div>
        <div class="pills">${[['active','งานค้าง'],['over','เกินกำหนด'],['all','ทั้งหมด']].map(([v,l]) =>
          `<button class="pill ${S.exportScope===v?'on':''}" data-act="exp-scope" data-v="${v}">${l}</button>`).join('')}</div>
        <p class="muted sm">พบ ${list.length} รายการตามเงื่อนไข</p>
        <button class="btn pri block" data-act="exp-csv">${I('export',18)} ดาวน์โหลดไฟล์ CSV (เปิดด้วย Excel ได้)</button>
        <p class="muted sm">ไฟล์เป็น UTF-8 มี BOM เพื่อให้ภาษาไทยไม่เพี้ยนเมื่อเปิดใน Excel</p>
      </section>
      <section class="card">
        <div class="lbl">ข้อความสรุปสำหรับส่งเข้ากลุ่ม LINE ประชุม</div>
        <button class="btn acc block" data-act="exp-line">${I('chat',18)} สร้างข้อความสรุป</button>
        <textarea id="exp-text" class="mono" rows="10" style="margin-top:10px" placeholder="กดสร้างข้อความสรุปก่อน แล้วแก้ไขได้ตามต้องการ">${esc(S.exportText)}</textarea>
        <button class="btn block" data-act="exp-copy" ${S.exportText ? '' : 'disabled'}>${I('copy',18)} คัดลอกข้อความ</button>
      </section>`
  };
};
function buildLine(list){
  const c = counts();
  const L = [];
  L.push(`สรุปงานจากการประชุม (JodNote) ประจำวันที่ ${fmtDate(ymd(new Date()))}`);
  L.push(`งานค้าง ${c.active} | ใกล้ครบกำหนด ${c.soon} | เกินกำหนด ${c.over}`);
  if (!list.length) L.push('', 'ไม่มีรายการตามเงื่อนไขที่เลือก');
  const groups = [
    ['เกินกำหนด',       r => dueState(r) === 'over'],
    ['ใกล้ครบกำหนด',    r => dueState(r) === 'soon'],
    ['กำลังทำ',         r => r.status === 'in_progress' && dueState(r) === 'ok'],
    ['รอแก้ไข',         r => r.status === 'pending' && dueState(r) === 'ok'],
    ['เสร็จสิ้น',       r => r.status === 'done']
  ];
  groups.forEach(([name, fn]) => {
    const items = list.filter(fn);
    if (!items.length) return;
    L.push('', `[${name}] ${items.length} รายการ`);
    items.forEach((r, i) => L.push(`${i+1}. ${r.jr_no} ${r.customer} / ${r.model_name}: ${r.title} (กำหนด ${fmtDate(r.due_date)})`));
  });
  L.push('', `ผู้สรุป: ${S.me.name}`);
  return L.join('\n');
}
function exportCsv(){
  const rows = scopeReqs();
  if (!rows.length) { toast('ไม่มีรายการให้ส่งออกในเงื่อนไขนี้'); return; }
  const head = ['วันที่ประชุม','JR No.','ลูกค้า','โมเดล','รหัสโมเดล','หมวดหมู่','หัวข้อ','รายละเอียด','วันที่ต้องการ','สถานะ','สถานะกำหนดส่ง','สร้างโดย','จำนวนการอัปเดต'];
  const cell = v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s; };
  const lines = [head.map(cell).join(',')];
  rows.forEach(r => lines.push([
    fmtDate(r.meeting_date), r.jr_no, r.customer, r.model_name, r.model_no, catName(r.category_id), r.title,
    r.description, fmtDate(r.due_date), STATUS[r.status][0], DUE_LABEL[dueState(r)], userName(r.created_by),
    S.logs.filter(l => l.request_id === r.id).length
  ].map(cell).join(',')));
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jodnote-${ymd(new Date())}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`ส่งออก ${rows.length} รายการแล้ว`);
}

/* ---- A4 report for one JR (labels in English, as agreed) ---- */
PAGES.report = () => {
  const r = getReq(S.params.id);
  if (!r) return { title: 'รายงาน', back: true, html: `<div class="card empty"><p>ไม่พบรายการ</p></div>` };
  const logs = S.logs.filter(l => l.request_id === r.id);
  return {
    title: 'รายงาน A4',
    back: true,
    actions: `<button class="btn pri sm" data-act="print">พิมพ์ / PDF</button>`,
    html: `
      <div class="a4 a4-flow">
        <h1 style="font-size:22px;margin:0 0 4px">Production Request Report</h1>
        <div style="font-size:13px;color:#475569;margin-bottom:14px">จดโน๊ท (JodNote) · generated ${fmtDT(Date.now())}</div>
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          ${[
            ['JR No.', r.jr_no], ['Customer', r.customer], ['Model', `${r.model_name}${r.model_no ? ` (${r.model_no})` : ''}`],
            ['Category', catName(r.category_id)], ['Meeting date', fmtDate(r.meeting_date)], ['Due date', fmtDate(r.due_date)],
            ['Status', `${STATUS[r.status][0]} · ${DUE_LABEL[dueState(r)]}`], ['Created by', userName(r.created_by)]
          ].map(([k,v]) => `<tr><td style="border:1px solid #CBD5E1;padding:6px;width:30%;background:#F1F5F9"><b>${k}</b></td><td style="border:1px solid #CBD5E1;padding:6px">${esc(v)}</td></tr>`).join('')}
        </table>
        <h3 style="font-size:15px;margin:16px 0 6px">Title</h3>
        <p style="margin:0 0 10px">${esc(r.title)}</p>
        <h3 style="font-size:15px;margin:16px 0 6px">Description</h3>
        <p style="margin:0 0 10px;white-space:pre-wrap">${esc(r.description || '-')}</p>
        ${photosOf(r.id).length ? `<h3 style="font-size:15px;margin:16px 0 6px">Photos</h3>
        <div class="ph-grid ph-report">${photosOf(r.id).map(p => `<figure class="ph"><img data-photo="${esc(p.storage_path)}" data-rid="${r.id}" alt="รูปประกอบ"></figure>`).join('')}</div>` : ''}
        <h3 style="font-size:15px;margin:16px 0 6px">Progress log</h3>
        <table style="width:100%;border-collapse:collapse;font-size:12px">
          <tr><th style="border:1px solid #CBD5E1;padding:5px;background:#F1F5F9;text-align:left">Date</th><th style="border:1px solid #CBD5E1;padding:5px;background:#F1F5F9;text-align:left">By</th><th style="border:1px solid #CBD5E1;padding:5px;background:#F1F5F9;text-align:left">Update</th><th style="border:1px solid #CBD5E1;padding:5px;background:#F1F5F9;text-align:left">Status</th></tr>
          ${logs.length ? logs.map(l => `<tr><td style="border:1px solid #CBD5E1;padding:5px">${fmtDT(l.created_at)}</td><td style="border:1px solid #CBD5E1;padding:5px">${esc(userName(l.by_user))}</td><td style="border:1px solid #CBD5E1;padding:5px">${esc(l.comment)}</td><td style="border:1px solid #CBD5E1;padding:5px">${l.status_changed_to ? STATUS[l.status_changed_to][0] : '-'}</td></tr>`).join('') : `<tr><td colspan="4" style="border:1px solid #CBD5E1;padding:5px;color:#64748B">No updates yet</td></tr>`}
        </table>
      </div>`
  };
};

/* ---- More menu ---- */
PAGES.more = () => {
  const me = S.me;
  const row = (act, v, ic, title, cap, tone = '') => `
    <button class="mrow ${tone}" data-act="${act}"${v ? ` data-v="${v}"` : ''}>
      <span class="mic">${I(ic,20)}</span>
      <span class="mtx"><b>${title}</b>${cap ? `<small>${cap}</small>` : ''}</span>
      <span class="mchev">${I('chev',18)}</span>
    </button>`;
  return {
    title: 'More',
    html: `<div class="more-cols">
      <section class="card mprof">
        ${avatarHtml(me.name, 56)}
        <div class="mpi"><b>${esc(me.name)}</b><span class="muted sm">${esc(me.position || 'ยังไม่ได้ระบุตำแหน่ง')}</span>
          <span class="chip rolechip" style="margin-top:4px;align-self:flex-start">${ROLES[role()][0]} · ${esc(S.org.name)}</span></div>
      </section>
      <section class="card more-a">
        <div class="lbl">ทีมงาน</div>
        ${row('go','team','key','ทีมและสิทธิ์',`${S.members.length} คนในทีม · รหัสเชิญ คำขอเข้าร่วม สิทธิ์`)}
        ${row('go','history','history','ประวัติการทำงาน','อัปเดตและการเปลี่ยนสถานะล่าสุด')}
      </section>
      <section class="card more-b">
        <div class="lbl">บัญชีและระบบ</div>
        ${row('go','profile','profile','โปรไฟล์','ชื่อ ตำแหน่ง เบอร์โทร')}
        ${row('go','settings','gear','ตั้งค่า','หมวดหมู่ปัญหา')}
        ${can('export') ? row('go','export','export','ส่งออกรายงาน','CSV และข้อความ LINE') : ''}
        ${row('go','about','info','เกี่ยวกับแอพ',`เวอร์ชัน ${VERSION}`)}
      </section>
      ${installRow() ? `<section class="card more-d">${installRow()}</section>` : ''}
      <section class="card more-c">
        ${row('theme','','moon','โหมดมืด-สว่าง',`ตอนนี้: โหมด${S.theme==='light'?'สว่าง':'มืด'} · กดเพื่อสลับ`)}
      </section>
      <section class="card more-e">
        ${row('logout','','logout','ออกจากระบบ','', 'danger')}
      </section>
      <div class="center muted sm more-foot">JodNote (จดโน๊ท) by Monte · ${VERSION}</div></div>`
  };
};

PAGES.profile = () => ({
  title: 'โปรไฟล์', back: true,
  html: `
    <section class="card">
      <div class="field"><label for="pf-name">ชื่อ-นามสกุล</label><input id="pf-name" value="${esc(S.me.name)}"></div>
      <div class="field"><label for="pf-email">อีเมล</label><input id="pf-email" value="${esc(S.me.email)}" disabled></div>
      <div class="field"><label for="pf-phone">เบอร์โทร</label><input id="pf-phone" type="tel" value="${esc(S.me.phone)}"></div>
      <div class="field"><label for="pf-pos">ตำแหน่ง</label><input id="pf-pos" value="${esc(S.me.position)}"></div>
      <button class="btn acc block" data-act="profile-save">บันทึกโปรไฟล์</button>
    </section>
    <button class="btn block" data-act="logout">${I('logout',18)} ออกจากระบบ</button>`
});
async function saveProfile(){
  const name = $('pf-name').value.trim();
  if (!name) { toast('กรุณาระบุชื่อ'); return; }
  const patch = { name, phone: $('pf-phone').value.trim(), position: $('pf-pos').value.trim(), updated_at: new Date().toISOString() };
  await q(client.from('profiles').update(patch).eq('user_id', S.me.id));
  Object.assign(S.me, { name: patch.name, phone: patch.phone, position: patch.position });
  await loadOrgData();
  toast('บันทึกโปรไฟล์แล้ว');
  render();
}

/* ---- Team: join code, join approvals, members, permission matrix ---- */
PAGES.team = () => {
  const canM = can('members'), admin = role() === 'admin';
  const code = S.joinCodes.find(c => c.kind === 'member')?.code || '';
  return {
    title: 'ทีมและสิทธิ์', back: true,
    html: `
      ${canM ? '' : `<div class="banner">${I('shield',18)} บัญชีนี้ดูได้อย่างเดียว การอนุมัติและการกำหนดสิทธิ์เป็นของหัวหน้าทีม</div>`}
      <section class="card">
        <div class="lbl">รหัสเชิญของทีม</div>
        <p class="sm muted" style="margin:0 0 10px">ผู้ที่ใช้รหัสนี้ต้องรอหัวหน้าทีมอนุมัติก่อนเข้าทีม</p>
        ${code ? `<div class="row">
          <span class="code">${esc(code)}</span>
          <div class="row" style="gap:6px;flex-wrap:nowrap">
            <button class="ibtn" data-act="code-copy" data-v="${esc(code)}" aria-label="คัดลอกรหัส">${I('copy',18)}</button>
            ${admin ? `<button class="btn sm" data-act="code-regen">สร้างรหัสใหม่</button>` : ''}
          </div></div>` : `<p class="muted sm">${canM ? 'ยังไม่มีรหัส' : 'เฉพาะหัวหน้าทีมที่มองเห็นรหัส'}</p>${admin ? `<button class="btn sm" data-act="code-regen">สร้างรหัส</button>` : ''}`}
      </section>
      <section class="card">
        <div class="lbl">ผู้สมัครรออนุมัติ (${S.joinReqs.length})</div>
        ${S.joinReqs.length ? S.joinReqs.map(j => `
          <div class="jq">
            <div class="nm">${esc(j.profiles?.name || 'ไม่ทราบชื่อ')}</div>
            <div class="em">${esc(j.profiles?.email || '')}</div>
            ${canM ? `<div class="row" style="justify-content:flex-end;margin-top:8px">
              <button class="btn sm danger" data-act="jr-reject" data-id="${j.id}">ปฏิเสธ</button>
              <button class="btn sm pri" data-act="jr-approve" data-id="${j.id}">อนุมัติ</button></div>` : ''}
          </div>`).join('') : '<p class="muted sm">ไม่มีคำขอที่รออนุมัติ</p>'}
      </section>
      <section class="card">
        <div class="lbl">สมาชิก (${S.members.length})</div>
        ${S.members.map(m => `
          <button class="mrow" data-act="mem-open" data-id="${m.user_id}" ${canM ? '' : 'disabled'}>
            <span class="mic">${avatarHtml(m.name, 36)}</span>
            <span class="mtx"><b>${esc(m.name)}${m.user_id === S.me.id ? ' (คุณ)' : ''}</b><small>${ROLES[m.role][0]} · ${esc(m.position || m.email)}</small></span>
            ${canM ? `<span class="mchev">${I('chev',18)}</span>` : ''}
          </button>`).join('')}
      </section>
      <section class="card">
        <div class="lbl">สิทธิ์การใช้งานแต่ละบทบาท</div>
        <p class="sm muted" style="margin:0 0 6px">${admin ? 'กด เปิด / ปิด เพื่อกำหนดสิทธิ์ของวิศวกรและผู้ดู หัวหน้าทีมมีสิทธิ์ทั้งหมดเสมอ' : 'เฉพาะหัวหน้าทีมเท่านั้นที่กำหนดสิทธิ์ได้'}</p>
        <div class="pm" style="border-bottom:1px solid var(--line)"><span class="sm muted" style="font-weight:700">สิทธิ์</span><span class="fix">วิศวกร</span><span class="fix">ผู้ดู</span></div>
        ${PERMS.map(([k,l,desc]) => `
          <div class="pm"><div>${l}<small>${desc}</small></div>
            ${['editor','viewer'].map(r => `<button class="tg ${S.perms[r][k] ? 'on' : ''}" data-act="perm" data-r="${r}" data-k="${k}" ${admin ? '' : 'disabled'}>${S.perms[r][k] ? 'เปิด' : 'ปิด'}</button>`).join('')}
          </div>`).join('')}
        <p class="sm muted" style="margin:8px 0 0">ผู้อนุมัติคำขอเข้าร่วมจะได้บทบาทวิศวกรก่อน แล้วหัวหน้าทีมปรับบทบาทได้ภายหลัง</p>
      </section>`
  };
};
function memberSheet(uid){
  const m = S.members.find(x => x.user_id === uid); if (!m) return;
  const self = uid === S.me.id;
  openSheet(`
    <h3>${esc(m.name)}</h3>
    <p class="muted sm">${esc(m.email)}</p>
    <div class="lbl" style="margin-top:12px">กำหนดบทบาท</div>
    <div class="roles">${Object.keys(ROLES).map(k => `<button class="pill ${m.role===k?'on':''}" data-act="mem-role" data-id="${m.user_id}" data-v="${k}" ${self?'disabled':''}>${ROLES[k][0]}</button>`).join('')}</div>
    <p class="muted sm">${self ? 'ไม่สามารถเปลี่ยนบทบาทของตัวเองได้' : ROLES[m.role][1]}</p>
    ${self ? '' : `<button class="btn danger block" data-act="mem-remove" data-id="${m.user_id}">นำออกจากทีม</button>`}
    <button class="btn block" data-act="sheet-close">ปิด</button>`);
}
async function setMemberRole(uid, r){
  if (uid === S.me.id) return;
  await q(client.from('org_members').update({ role: r }).eq('org_id', S.org.id).eq('user_id', uid));
  closeSheet();
  await loadOrgData();
  toast('เปลี่ยนบทบาทแล้ว');
  render();
}
async function removeMember(uid){
  await q(client.from('org_members').delete().eq('org_id', S.org.id).eq('user_id', uid));
  await loadOrgData();
  toast('นำสมาชิกออกจากทีมแล้ว');
  render();
}
async function decideJoin(id, approve){
  await q(client.rpc('decide_join', { p_request: id, p_approve: approve }));
  await loadOrgData();
  toast(approve ? 'อนุมัติแล้ว เข้าเป็นวิศวกร' : 'ปฏิเสธคำขอแล้ว');
  render();
}
async function togglePerm(r, k){
  const cur = !!S.perms[r][k];
  await q(client.from('org_permissions').update({ [PERM_COL[k]]: !cur }).eq('org_id', S.org.id).eq('role', r));
  await loadOrgData();
  render();
}
async function regenCode(){
  const oid = S.org.id;
  await q(client.from('join_codes').update({ revoked_at: new Date().toISOString() }).eq('org_id', oid).eq('kind', 'member').is('revoked_at', null));
  await q(client.from('join_codes').insert({ code: genCode(), org_id: oid, kind: 'member', created_by: S.me.id }));
  await loadOrgData();
  toast('สร้างรหัสเชิญใหม่แล้ว รหัสเก่าใช้ไม่ได้');
  render();
}

/* ---- Activity history ---- */
PAGES.history = () => {
  const rows = S.logs.slice().sort((a,b) => tsOf(b.created_at) - tsOf(a.created_at)).slice(0, 100);
  return {
    title: 'ประวัติการทำงาน', back: true,
    html: rows.length ? `<section class="card">${rows.map(l => {
      const r = getReq(l.request_id);
      return `<div class="jq" data-act="open" data-id="${l.request_id}">
        <div class="em">${fmtDT(l.created_at)} · ${esc(userName(l.by_user))}</div>
        <div class="nm">${esc(r?.jr_no || 'รายการที่ถูกลบ')} — ${esc(l.comment)}</div>
        ${l.status_changed_to ? `<span class="chip ${STATUS[l.status_changed_to][1]}">${STATUS[l.status_changed_to][0]}</span>` : ''}
      </div>`; }).join('')}</section>` : `<div class="card empty"><p>ยังไม่มีประวัติการทำงาน</p></div>`
  };
};

/* ---- Settings: categories ---- */
PAGES.settings = () => {
  const canC = can('categories');
  return {
    title: 'ตั้งค่า', back: true,
    html: `
      ${canC ? '' : `<div class="banner">${I('shield',18)} เฉพาะผู้มีสิทธิ์จัดการหมวดหมู่เท่านั้นที่แก้ไขได้</div>`}
      <section class="card">
        <div class="lbl">หมวดหมู่ปัญหา (${S.categories.length})</div>
        ${S.categories.map((c, i) => `
          <div class="urow">
            <span class="mtx"><b>${esc(c.name)}</b><small>${countCat(c.id)} รายการ</small></span>
            ${canC ? `<span class="row" style="gap:4px;flex-wrap:nowrap">
              <button class="ibtn" data-act="cat-up" data-i="${i}" aria-label="เลื่อนขึ้น" ${i===0?'disabled':''}>${I('up',18)}</button>
              <button class="ibtn" data-act="cat-down" data-i="${i}" aria-label="เลื่อนลง" ${i===S.categories.length-1?'disabled':''}>${I('down',18)}</button>
              <button class="ibtn" data-act="cat-edit" data-id="${c.id}" aria-label="แก้ชื่อ">${I('edit',18)}</button>
              <button class="ibtn" data-act="cat-del" data-id="${c.id}" aria-label="ลบ">${I('trash',18)}</button>
            </span>` : ''}
          </div>`).join('')}
        ${canC ? `<div class="field" style="margin-top:12px"><label for="cat-new">เพิ่มหมวดหมู่</label>
          <div class="row" style="gap:8px;flex-wrap:nowrap"><input id="cat-new" placeholder="ชื่อหมวดหมู่"><button class="btn pri sm" data-act="cat-add">เพิ่ม</button></div></div>
          <p class="muted sm">การลบหมวดหมู่ไม่ลบรายการ รายการเหล่านั้นจะไม่มีหมวดหมู่</p>` : ''}
      </section>`
  };
};
async function addCategory(){
  const name = $('cat-new').value.trim();
  if (!name) { toast('กรุณาระบุชื่อหมวดหมู่'); return; }
  const next = Math.max(-1, ...S.categories.map(c => c.sort_order)) + 1;
  await q(client.from('categories').insert({ org_id: S.org.id, name, sort_order: next }));
  await loadOrgData();
  toast('เพิ่มหมวดหมู่แล้ว');
  render();
}
async function moveCat(i, dir){
  const a = S.categories[i], b = S.categories[i + dir];
  if (!a || !b) return;
  await q(client.from('categories').update({ sort_order: b.sort_order }).eq('id', a.id));
  await q(client.from('categories').update({ sort_order: a.sort_order }).eq('id', b.id));
  await loadOrgData();
  render();
}

/* ---- About ---- */
PAGES.about = () => ({
  title: 'เกี่ยวกับแอพ', back: true,
  html: `
    <section class="card">
      <div class="lbl">เวอร์ชัน ${VERSION}</div>
      <ul class="sm" style="padding-left:18px;margin:0">${CHANGELOG.map(c => `<li style="margin:6px 0">${esc(c)}</li>`).join('')}</ul>
    </section>
    <section class="card">
      <div class="lbl">ยังไม่ครบในรุ่นนี้</div>
      <ul class="sm" style="padding-left:18px;margin:0">
        <li>รูปภาพประกอบรายการและการอัปเดต (ต้องตรวจสอบ API อัปโหลดไฟล์ของ Neon ก่อน)</li>
        <li>รูปโปรไฟล์ และการสลับภาษา TH/EN</li>
        <li>การเรียกใช้ Google ต้องตั้งค่า Google OAuth ของแอพเอง หากต้องการใช้งานจริง</li>
      </ul>
    </section>`
});

/* ============ LOGIN ============ */
function renderLogin(){
  const reg = S.authTab === 'signup';
  $('login').innerHTML = `
    <div class="lg-card">
      <div class="lg-logo">${LOGO(112)}</div>
      <h1 class="lg-title">จดโน๊ท . JodNote</h1>
      <p class="lg-sub">จดไว ตามง่าย ไม่หลุดทุกเคสหน้างาน</p>
      ${S.loadError ? `<div class="banner">${I('info',18)} ${esc(S.loadError)}</div>` : ''}
      <button class="btn lg-google" data-act="g-login"><span class="gicon"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg></span> เข้าสู่ระบบด้วย Google</button>
      <div class="lg-or">หรือใช้อีเมล</div>
      ${reg ? `
        <div class="field"><input id="s-name" placeholder="ชื่อ-นามสกุล" aria-label="ชื่อ-นามสกุล"></div>
        <div class="field"><input id="s-email" type="email" placeholder="อีเมล" autocomplete="username" aria-label="อีเมล"></div>
        <div class="field"><input id="s-pw" type="password" placeholder="รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)" autocomplete="new-password" aria-label="รหัสผ่าน"></div>
        <button class="btn lg-submit" data-act="do-signup">สมัครสมาชิก</button>
        <button class="lg-link" data-act="auth-tab" data-v="login">มีบัญชีแล้ว? เข้าสู่ระบบ</button>
      ` : `
        <div class="field"><input id="l-email" type="email" placeholder="อีเมล" autocomplete="username" aria-label="อีเมล"></div>
        <div class="field"><input id="l-pw" type="password" placeholder="รหัสผ่าน" autocomplete="current-password" aria-label="รหัสผ่าน"></div>
        <button class="btn lg-submit" data-act="do-login">เข้าสู่ระบบ</button>
        <button class="lg-link" data-act="auth-tab" data-v="signup">ยังไม่มีบัญชี? สมัครใหม่</button>
      `}
    </div>
    ${S.installEvt && !isStandalone() ? `<button class="btn block" data-act="install" style="margin-top:12px">${I('up',18)} ติดตั้งแอพลงในเครื่อง</button>` : ''}
    <div class="lg-ver">${VERSION}</div>`;
}

/* ============ SHEETS, TOAST ============ */
function openSheet(html){
  $('sheet').innerHTML = '<div class="grip"></div>' + html;
  $('sheetBg').classList.add('open');
}
function closeSheet(){ $('sheetBg').classList.remove('open'); }
function ask(title, msg, label, fn){
  S.confirmFn = fn;
  openSheet(`<h3>${esc(title)}</h3><p class="muted">${esc(msg)}</p>
    <button class="btn danger block" data-act="confirm-yes">${esc(label)}</button>
    <button class="btn block" data-act="sheet-close">ยกเลิก</button>`);
}
function toast(msg){
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2400);
}
function setBusy(btn, on){ if (btn) { btn.disabled = on; btn.dataset.busy = on ? '1' : ''; } }

/* ============ FORM DRAFT SYNC ============ */
function syncDraft(){
  if (!S.draft) return;
  document.querySelectorAll('[data-f]').forEach(el => { S.draft[el.dataset.f] = el.value; });
}

/* ============ PHOTOS (Neon Object Storage ผ่าน Neon Function) ============ */
const photosOf = rid => (S.photos || []).filter(p => p.request_id === rid);
async function authToken(){
  const { data } = await client.auth.getSession();
  const sess = data?.session;
  const t = sess?.access_token || sess?.token; // SDK field names vary by version
  if (!t) throw new Error('ยังไม่ได้เข้าสู่ระบบ');
  return t;
}
async function photoApi(body){
  let res;
  try {
    res = await fetch(CONFIG.photoFnUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + await authToken() },
      body: JSON.stringify({ org_id: S.org.id, ...body })
    });
  } catch (e) { throw new Error('เชื่อมต่อบริการรูปไม่ได้ (' + e.message + ')'); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || 'HTTP ' + res.status);
  return j;
}
async function decodeImage(file){
  try { return await createImageBitmap(file); } catch (e1) { /* ลองวิธีที่สอง */ }
  const url = URL.createObjectURL(file);
  try {
    const el = new Image();
    el.src = url;
    await el.decode();
    return el;
  } catch (e2) {
    throw new Error('เปิดไฟล์รูปนี้ไม่ได้ ลองเลือกเป็น JPG หรือ PNG');
  } finally { URL.revokeObjectURL(url); }
}
async function shrinkImage(file){
  const img = await decodeImage(file);
  const iw = img.width, ih = img.height;
  const k = Math.min(1, CONFIG.photoMaxPx / Math.max(iw, ih));
  const w = Math.round(iw * k), h = Math.round(ih * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  img.close?.();
  const toBlob = q => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('แปลงรูปไม่สำเร็จ')), 'image/jpeg', q));
  for (const q of [0.85, 0.7, 0.55]) {
    const b = await toBlob(q);
    if (b.size <= CONFIG.photoMaxBytes) return b;
  }
  throw new Error('รูปใหญ่เกินไปหลังย่อ (เกิน 500 KB)');
}
async function uploadPhoto(reqId, file, sort){
  const blob = await shrinkImage(file);
  const { key, url } = await photoApi({ action: 'upload', request_id: reqId, contentType: 'image/jpeg' });
  let put;
  try { put = await fetch(url, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: blob }); }
  catch (e) { throw new Error('ส่งไฟล์ไปยังที่เก็บไม่ได้ (' + e.message + ')'); }
  if (!put.ok) throw new Error('ส่งไฟล์ไปยังที่เก็บไม่สำเร็จ (' + put.status + ')');
  await q(client.from('request_images').insert({ request_id: reqId, storage_path: key, sort_order: sort }));
}
async function uploadPending(reqId, files){
  if (!files.length) return;
  let fail = 0, lastErr = '';
  const base = photosOf(reqId).length;
  // อัปโหลดพร้อมกันทุกรูป (เดิมทีละรูป) เพื่อลดเวลารอตอนบันทึก
  const results = await Promise.allSettled(files.map((f, i) => uploadPhoto(reqId, f, base + i)));
  results.forEach(r => { if (r.status === 'rejected') { fail++; lastErr = r.reason?.message || 'ไม่ทราบสาเหตุ'; console.warn('photo upload', r.reason); } });
  await loadOrgData();
  if (fail) toast(`อัปโหลดรูปไม่สำเร็จ ${fail} จาก ${files.length} รูป: ${lastErr}`);
}
const photoUrls = {};
async function photoSrc(rid, key){
  const hit = photoUrls[key];
  if (hit && hit.exp > Date.now()) return hit.url;
  const { url } = await photoApi({ action: 'view', request_id: rid, key });
  photoUrls[key] = { url, exp: Date.now() + 240000 };
  return url;
}
async function hydratePhotos(){
  const imgs = [...document.querySelectorAll('img[data-photo]')];
  await Promise.all(imgs.map(async el => {
    try { el.src = await photoSrc(el.dataset.rid, el.dataset.photo); }
    catch (e) { el.alt = 'โหลดรูปไม่ได้'; el.classList.add('ph-err'); }
  }));
}
function photoFormBlock(d){
  const saved = d.id ? photosOf(d.id) : [];
  const pend = d.pending || [];
  return `
    <div class="field">
      <span class="lbl2">รูปภาพ <small class="muted">(ไม่เกิน ${CONFIG.photoMaxPerReq} รูป · ย่อให้อัตโนมัติ)</small></span>
      <div class="ph-grid">
        ${saved.map(p => `<figure class="ph"><img data-photo="${esc(p.storage_path)}" data-rid="${d.id}" alt="รูปประกอบ"><button type="button" class="ph-x" data-act="photo-del" data-id="${p.id}" aria-label="ลบรูป">×</button></figure>`).join('')}
        ${pend.map((f, i) => `<figure class="ph ph-new"><img src="${f._url ||= URL.createObjectURL(f)}" alt="รูปที่จะอัปโหลด"><button type="button" class="ph-x" data-act="photo-unpick" data-v="${i}" aria-label="เอารูปออก">×</button></figure>`).join('')}
        ${saved.length + pend.length < CONFIG.photoMaxPerReq ? `<button type="button" class="ph ph-add" data-act="photo-pick">${I('plus',22)}<span>เพิ่มรูป</span></button>` : ''}
      </div>
      <input id="ph-input" class="ph-input-sr" type="file" accept="image/*" multiple>
    </div>`;
}
function detailPhotoBlock(r, canE){
  const ps = photosOf(r.id);
  if (!ps.length) return '';
  return `<div class="ph-grid ph-detail">${ps.map(p => `<figure class="ph"><img data-photo="${esc(p.storage_path)}" data-rid="${r.id}" alt="รูปประกอบ"></figure>`).join('')}</div>`;
}
// รูป HEIC/HEIF จากกล้อง iPhone/Samsung: Chrome บน Android เปิดไม่ได้ จึงแปลงเป็น JPEG ตอนเลือกรูป
const HEIC_LIB = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
let heicLibP = null;
const isHeic = f => /heic|heif/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
function loadHeicLib(){
  if (window.heic2any) return Promise.resolve(window.heic2any);
  if (!heicLibP) heicLibP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = HEIC_LIB; s.async = true;
    s.onload = () => window.heic2any ? res(window.heic2any) : (heicLibP = null, rej(new Error('heic lib')));
    s.onerror = () => { heicLibP = null; rej(new Error('heic lib')); };
    document.head.appendChild(s);
  });
  return heicLibP;
}
async function toJpegFile(file){
  if (!isHeic(file)) return file;
  const conv = await loadHeicLib();
  const out = await conv({ blob: file, toType: 'image/jpeg', quality: 0.9 });
  const blob = Array.isArray(out) ? out[0] : out;
  const base = file.name.replace(/\.[^.]+$/, '') || 'photo';
  return new File([blob], base + '.jpg', { type: 'image/jpeg' });
}
document.addEventListener('change', async e => {
  if (e.target.id !== 'ph-input' || !S.draft) return;
  syncDraft();
  const all = [...e.target.files];
  e.target.value = '';
  const draftId = S.draft.id;
  const images = all.filter(f => f.type.startsWith('image/') || isHeic(f));
  const room = Math.max(0, CONFIG.photoMaxPerReq - photosOf(draftId).length - (S.draft.pending || []).length);
  if (images.length > room) toast(`เพิ่มได้อีกไม่เกิน ${room} รูปต่อรายการ`);
  const take = images.slice(0, room);
  if (take.some(isHeic)) toast('กำลังแปลงรูปเป็น JPG…');
  const done = [];
  for (const f of take) {
    try { done.push(await toJpegFile(f)); }
    catch (err) { toast(`แปลงรูป ${f.name} ไม่สำเร็จ ลองถ่ายหรือเลือกใหม่เป็น JPG`); }
  }
  if (!S.draft || S.draft.id !== draftId) return;
  S.draft.pending = (S.draft.pending || []).concat(done);
  render();
});

/* ============ PWA INSTALL ============ */
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
function installRow(){
  if (isStandalone()) return '';
  if (S.installEvt) return `<button class="mrow" data-act="install"><span class="mic">${I('up',20)}</span><span class="mtx"><b>ติดตั้งแอพลงในเครื่อง</b><small>เปิดจากหน้าโฮมได้เหมือนแอพทั่วไป</small></span><span class="mchev">${I('chev',18)}</span></button>`;
  if (isIOS()) return `<div class="mrow" style="cursor:default"><span class="mic">${I('up',20)}</span><span class="mtx"><b>ติดตั้งบน iPhone</b><small>แตะปุ่ม แชร์ (ลูกศรขึ้น) แล้วเลือก "เพิ่มไปยังหน้าจอโฮม"</small></span></div>`;
  return '';
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; render(); });
window.addEventListener('appinstalled', () => { S.installEvt = null; render(); toast('ติดตั้งจดโน๊ทแล้ว'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* ============ ACTIONS ============ */
const ACT = {
  'g-login': async () => {
    const res = await client.auth.signIn.social({ provider: 'google', callbackURL: location.href.split('#')[0] });
    authCheck(res);
  },
  'do-login': async (el) => {
    const email = $('l-email').value.trim(), password = $('l-pw').value;
    if (!email || !password) { toast('กรุณากรอกอีเมลและรหัสผ่าน'); return; }
    setBusy(el, true);
    try {
      authCheck(await client.auth.signIn.email({ email, password }));
    } finally { setBusy(el, false); }
    S.ready = false; render();
    await bootstrap();
    toast(`ยินดีต้อนรับ ${S.me?.name || ''}`);
  },
  'do-signup': async (el) => {
    const name = $('s-name').value.trim(), email = $('s-email').value.trim(), password = $('s-pw').value;
    if (!name || !email || password.length < 8) { toast('กรุณากรอกชื่อ อีเมล และรหัสผ่านอย่างน้อย 8 ตัวอักษร'); return; }
    setBusy(el, true);
    try {
      authCheck(await client.auth.signUp.email({ email, password, name }));
    } finally { setBusy(el, false); }
    S.ready = false; render();
    await bootstrap();
    toast('สมัครสมาชิกแล้ว');
  },
  'auth-tab': el => { S.authTab = el.dataset.v; S.loadError = ''; render(); },
  logout: async () => {
    await client.auth.signOut();
    resetState(); S.loadError = '';
    closeSheet();
    render();
    toast('ออกจากระบบแล้ว');
  },
  go: el => go(el.dataset.v, el.dataset.id ? { id: el.dataset.id } : {}),
  tab: el => tab(el.dataset.v),
  back: () => back(),
  new: () => { if (!can('create')) return; S.draft = blankDraft(); S.errs = {}; go('form', {}); },
  edit: el => {
    const r = getReq(el.dataset.id); if (!r) return;
    S.draft = draftFrom(r); S.errs = {}; go('form', { id: r.id });
  },
  open: el => go('detail', { id: el.dataset.id }),
  filter: el => { S.filter = el.dataset.v; render(); },
  cat: el => { syncDraft(); S.draft.category_id = el.dataset.v; render(); },
  'photo-pick': () => document.getElementById('ph-input')?.click(),
  'photo-unpick': el => { syncDraft(); S.draft.pending.splice(+el.dataset.v, 1); render(); },
  'photo-del': el => ask('ลบรูปนี้?', 'รูปจะถูกลบออกจากรายการนี้', 'ลบรูป', async () => {
    await q(client.from('request_images').delete().eq('id', el.dataset.id));
    await loadOrgData(); toast('ลบรูปแล้ว');
  }),
  'save-req': () => { syncDraft(); return saveReq(); },
  'pick-status': el => { S.upStatus = el.dataset.v; render(); },
  'post-update': el => { S.upText = $('upt')?.value ?? S.upText; return postUpdate(el.dataset.id); },
  'del-ask': el => ask('ลบรายการนี้?', 'ประวัติทั้งหมดจะถูกลบด้วย ไม่สามารถกู้คืนได้', 'ลบรายการ', () => deleteReq(el.dataset.id)),
  'confirm-yes': async () => {
    const f = S.confirmFn; S.confirmFn = null; closeSheet();
    if (f) await f();
  },
  'sheet-close': () => closeSheet(),
  'report-open': el => go('report', { id: el.dataset.id }),
  print: () => {
    // ชื่อไฟล์ PDF ที่เบราว์เซอร์เสนอ มาจาก document.title จึงตั้งเป็นเลข JR ชั่วคราวตอนพิมพ์
    const r = S.page === 'report' ? getReq(S.params.id) : null;
    const prev = document.title;
    if (r && r.jr_no) document.title = r.jr_no;
    const restore = () => { document.title = prev; window.removeEventListener('afterprint', restore); };
    window.addEventListener('afterprint', restore);
    setTimeout(restore, 60000);
    window.print();
  },
  'exp-scope': el => { S.exportScope = el.dataset.v; render(); },
  'exp-csv': () => exportCsv(),
  'exp-line': () => { S.exportText = buildLine(scopeReqs()); render(); },
  'exp-copy': () => copyPlain($('exp-text')?.value || S.exportText, 'คัดลอกข้อความแล้ว'),
  'board-tab': el => { S.boardTab = el.dataset.v; render(); },
  'profile-save': () => saveProfile(),
  'mem-open': el => memberSheet(el.dataset.id),
  'mem-role': el => setMemberRole(el.dataset.id, el.dataset.v),
  'mem-remove': el => ask('นำสมาชิกออกจากทีม?', 'สมาชิกจะไม่เห็นข้อมูลของทีมนี้อีก', 'นำออกจากทีม', () => removeMember(el.dataset.id)),
  'jr-approve': el => decideJoin(el.dataset.id, true),
  'jr-reject': el => decideJoin(el.dataset.id, false),
  perm: el => togglePerm(el.dataset.r, el.dataset.k),
  'code-regen': () => regenCode(),
  'code-copy': el => copyPlain(el.dataset.v, 'คัดลอกรหัสแล้ว'),
  'cat-add': () => addCategory(),
  'cat-up': el => moveCat(+el.dataset.i, -1),
  'cat-down': el => moveCat(+el.dataset.i, 1),
  'cat-edit': el => {
    const c = S.categories.find(x => x.id === el.dataset.id); if (!c) return;
    openSheet(`<h3>แก้ชื่อหมวดหมู่</h3>
      <div class="field" style="margin-top:12px"><label for="cat-edit-name">ชื่อใหม่</label><input id="cat-edit-name" value="${esc(c.name)}"></div>
      <button class="btn pri block" data-act="cat-save" data-id="${c.id}">บันทึก</button>
      <button class="btn block" data-act="sheet-close">ยกเลิก</button>`);
  },
  'cat-save': async el => {
    const name = $('cat-edit-name').value.trim();
    if (!name) { toast('กรุณาระบุชื่อ'); return; }
    await q(client.from('categories').update({ name }).eq('id', el.dataset.id));
    closeSheet(); await loadOrgData(); toast('แก้ชื่อหมวดหมู่แล้ว'); render();
  },
  'cat-del': el => ask('ลบหมวดหมู่นี้?', 'รายการในหมวดนี้จะไม่มีหมวดหมู่ (ไม่ถูกลบ)', 'ลบหมวดหมู่', async () => {
    await q(client.from('categories').delete().eq('id', el.dataset.id));
    await loadOrgData(); toast('ลบหมวดหมู่แล้ว'); render();
  }),
  'org-create': async () => {
    const name = $('org-name').value.trim();
    if (!name) { toast('กรุณาระบุชื่อทีม'); return; }
    const oid = await q(client.rpc('create_organization', { p_name: name }));
    await q(client.from('categories').insert(CONFIG.defaultCategories.map((n, i) => ({ org_id: oid, name: n, sort_order: i }))));
    await q(client.from('join_codes').insert({ code: genCode(), org_id: oid, kind: 'member', created_by: S.me.id }));
    await loadMemberships();
    S.org = S.orgs.find(o => o.id === oid) || S.orgs[0];
    await loadOrgData();
    tab('dash');
    toast(`สร้างทีม ${name} แล้ว`);
  },
  'org-join': async () => {
    const code = $('org-code').value.trim().toUpperCase();
    if (!code) { toast('กรุณาระบุรหัสเชิญ'); return; }
    const res = await q(client.rpc('use_join_code', { p_code: code }));
    await loadMemberships();
    if (res === 'pending') { render(); toast('ส่งคำขอแล้ว รอหัวหน้าทีมอนุมัติ'); return; }
    if (S.org) await loadOrgData();
    tab('dash');
    toast(res === 'already_member' ? 'คุณเป็นสมาชิกทีมนี้อยู่แล้ว' : 'เข้าร่วมทีมแล้ว');
  },
  theme: () => { S.theme = S.theme === 'light' ? 'dark' : 'light'; render(); },
  install: async () => {
    if (!S.installEvt) return;
    S.installEvt.prompt();
    const choice = await S.installEvt.userChoice;
    S.installEvt = null;
    if (choice.outcome === 'accepted') toast('กำลังติดตั้งจดโน๊ท…');
    render();
  }
};

document.addEventListener('change', e => {
  const k = e.target.dataset?.ptl;
  if (!k || !S.ptl) return;
  S.ptl[k] = k === 'range' ? Number(e.target.value) : e.target.value;
  if ((k === 'dFrom' || k === 'dTo') && S.ptl.dFrom && S.ptl.dTo && S.ptl.dTo < S.ptl.dFrom) { toast('วันที่ถึงต้องไม่ก่อนวันที่จาก'); S.ptl[k] = ''; }
  render();
});

ACT['pt-filter'] = () => {
  const CF = S.ptl.cf || {};
  const progs = ['', '0', '50', '100'];
  const progOpts = progs.map(v => `<option value="${v}" ${String(CF.prog ?? '') === v ? 'selected' : ''}>${v === '' ? 'ทั้งหมด' : v + '%'}</option>`).join('');
  const models = [...new Set(S.requests.map(r => r.model_name))].sort();
  openSheet(`<h3>ตัวกรองคอลัมน์</h3>
    <div class="cf-grid">
      <div><label for="cf-jr">JR NO. มีคำว่า</label><input id="cf-jr" value="${esc(CF.jr || '')}" placeholder="เช่น 001"></div>
      <div><label for="cf-ds">DESCRIPTION มีคำว่า</label><input id="cf-ds" value="${esc(CF.ds || '')}" placeholder="เช่น ชิ้นงาน"></div>
      <div><label for="cf-model">MODEL</label><select id="cf-model"><option value="">ทั้งหมด</option>${models.map(m => `<option value="${esc(m)}" ${CF.model===m?'selected':''}>${esc(m)}</option>`).join('')}</select></div>
      <div><label for="cf-prog">PROGRESS</label><select id="cf-prog">${progOpts}</select></div>
      <div><label for="cf-sf">START ตั้งแต่</label><input id="cf-sf" type="date" value="${CF.sFrom || ''}"></div>
      <div><label for="cf-st">START ถึง</label><input id="cf-st" type="date" value="${CF.sTo || ''}"></div>
      <div><label for="cf-ef">END ตั้งแต่</label><input id="cf-ef" type="date" value="${CF.eFrom || ''}"></div>
      <div><label for="cf-et">END ถึง</label><input id="cf-et" type="date" value="${CF.eTo || ''}"></div>
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn sm" data-act="pt-clear">ล้างทั้งหมด</button>
      <button class="btn pri sm block" data-act="pt-apply">ใช้ตัวกรอง</button>
    </div>`);
};
ACT['pt-apply'] = () => {
  const v = id => document.getElementById(id).value.trim();
  S.ptl.cf = { jr: v('cf-jr'), ds: v('cf-ds'), model: v('cf-model'), prog: v('cf-prog'), sFrom: v('cf-sf'), sTo: v('cf-st'), eFrom: v('cf-ef'), eTo: v('cf-et') };
  closeSheet(); render();
};
ACT['pt-clear'] = () => { S.ptl.cf = {}; closeSheet(); render(); };

/* ตัวกรองคอลัมน์ของหน้าหลัก */
ACT['lf-filter'] = () => {
  const L = S.lf || {};
  const custs = [...new Set(S.requests.map(r => r.customer))].sort();
  const models = [...new Set(S.requests.map(r => r.model_name))].sort();
  openSheet(`<h3>ตัวกรองคอลัมน์</h3>
    <div class="cf-grid">
      <div><label for="lf-jr">JR No. มีคำว่า</label><input id="lf-jr" value="${esc(L.jr || '')}" placeholder="เช่น 001"></div>
      <div><label for="lf-cust">ลูกค้า</label><select id="lf-cust"><option value="">ทั้งหมด</option>${custs.map(c => `<option value="${esc(c)}" ${L.cust===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
      <div><label for="lf-model">Model</label><select id="lf-model"><option value="">ทั้งหมด</option>${models.map(m => `<option value="${esc(m)}" ${L.model===m?'selected':''}>${esc(m)}</option>`).join('')}</select></div>
      <div><label for="lf-cat">หมวดหมู่</label><select id="lf-cat"><option value="">ทั้งหมด</option>${S.categories.map(c => `<option value="${c.id}" ${L.cat===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div><label for="lf-title">หัวข้อ มีคำว่า</label><input id="lf-title" value="${esc(L.title || '')}" placeholder="เช่น Cover"></div>
      <div><label for="lf-df">วันที่ต้องการ ตั้งแต่</label><input id="lf-df" type="date" value="${L.dFrom || ''}"></div>
      <div><label for="lf-dt">วันที่ต้องการ ถึง</label><input id="lf-dt" type="date" value="${L.dTo || ''}"></div>
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn sm" data-act="lf-clear">ล้างทั้งหมด</button>
      <button class="btn pri sm block" data-act="lf-apply">ใช้ตัวกรอง</button>
    </div>`);
};
ACT['lf-apply'] = () => {
  const v = id => (document.getElementById(id)?.value || '').trim();
  S.lf = { jr: v('lf-jr'), cust: v('lf-cust'), model: v('lf-model'), cat: v('lf-cat'), title: v('lf-title'), dFrom: v('lf-df'), dTo: v('lf-dt') };
  closeSheet(); render();
};
ACT['lf-clear'] = () => { S.lf = {}; closeSheet(); render(); };

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  try { await fn(el); }
  catch (err) { toast(err?.message || String(err)); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.matches('[data-f]') && S.draft) {
    S.draft[t.dataset.f] = t.value;
    if (t.dataset.f === 'meeting_date' && !S.draft.id) { const jp = $('jr-preview'); if (jp) jp.textContent = nextJrNo(t.value); }
  }
  else if (t.id === 'q') { S.q = t.value; renderList(); }
  else if (t.id === 'upt') S.upText = t.value;
  else if (t.id === 'exp-text') S.exportText = t.value;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('#l-pw')) $('login').querySelector('[data-act="do-login"]')?.click();
  if (e.key === 'Enter' && e.target.matches('#s-pw')) $('login').querySelector('[data-act="do-signup"]')?.click();
});

bootstrap();
