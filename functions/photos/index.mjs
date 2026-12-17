// JodNote photo function (Neon Functions, nodejs24). Issues short-lived presigned S3 URLs for the
// private bucket. Credentials AWS_* and AWS_ENDPOINT_URL_S3 / AWS_REGION are injected by Neon.
// Caller authentication: the caller's own Neon Auth JWT is forwarded to the Data API, which verifies
// the signature and applies RLS. Only users who can see the request in the Data API get a URL.
const DATA_API = 'https://ep-floral-water-bdtquyrw.apirest.c-8.us-east-2.aws.neon.tech/neondb/rest/v1';
const BUCKET = 'jodnote-photos';
const ALLOWED_ORIGIN = 'https://ippe-monte.github.io';
const EXPIRES = 300;
const enc = new TextEncoder();

const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin'
};
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'content-type': 'application/json' } });
const fail = (msg, status = 400) => json({ error: msg }, status);

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function sha256Hex(s){ return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
async function hmac(key, data){
  const k = typeof key === 'string' ? enc.encode(key) : key;
  const ck = await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', ck, enc.encode(data)));
}
const rfc3986 = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const encPath = key => key.split('/').map(rfc3986).join('/');

/* SigV4 query-string presign for S3 (path style) */
async function presign(method, key){
  const akid = process.env.AWS_ACCESS_KEY_ID, secret = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION || 'us-east-2';
  const endpoint = new URL(process.env.AWS_ENDPOINT_URL_S3);
  const host = endpoint.host;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const params = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${akid}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(EXPIRES),
    'X-Amz-SignedHeaders': 'host'
  };
  const query = Object.keys(params).sort().map(k => `${rfc3986(k)}=${rfc3986(params[k])}`).join('&');
  const canonicalUri = `/${BUCKET}/${encPath(key)}`;
  const canonicalRequest = [method, canonicalUri, query, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256Hex(canonicalRequest)].join('\n');
  let kk = await hmac('AWS4' + secret, dateStamp);
  kk = await hmac(kk, region);
  kk = await hmac(kk, 's3');
  kk = await hmac(kk, 'aws4_request');
  const signature = hex(await hmac(kk, stringToSign));
  return `${endpoint.origin}${canonicalUri}?${query}&X-Amz-Signature=${signature}`;
}

/* Membership check through the Data API with the caller's own token (RLS applies) */
async function canSee(auth, table, filter){
  const res = await fetch(`${DATA_API}/${table}?select=id&${filter}&limit=1`, { headers: { authorization: auth, accept: 'application/json' } });
  if (!res.ok) return false;
  const rows = await res.json();
  return Array.isArray(rows) && rows.length > 0;
}

const handler = {
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return fail('method not allowed', 405);
    const auth = request.headers.get('authorization') || '';
    if (!auth.toLowerCase().startsWith('bearer ')) return fail('unauthorized', 401);
    let body;
    try { body = await request.json(); } catch { return fail('bad json'); }
    const { action, org_id, request_id } = body || {};
    const uuid = /^[0-9a-f-]{36}$/i;
    if (!uuid.test(org_id || '') || !uuid.test(request_id || '')) return fail('bad ids');
    // The request must be visible to this caller in the Data API
    if (!(await canSee(auth, 'requests', `id=eq.${request_id}&org_id=eq.${org_id}`))) return fail('forbidden', 403);

    if (action === 'upload') {
      const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[body.contentType];
      if (!ext) return fail('unsupported type');
      const key = `orgs/${org_id}/requests/${request_id}/${crypto.randomUUID()}.${ext}`;
      return json({ key, url: await presign('PUT', key), expires_in: EXPIRES });
    }
    if (action === 'view') {
      const key = String(body.key || '');
      if (!key.startsWith(`orgs/${org_id}/requests/${request_id}/`) || key.includes('..')) return fail('bad key', 400);
      // the stored key must belong to this request in the Data API too
      if (!(await canSee(auth, 'request_images', `storage_path=eq.${encodeURIComponent(key)}&request_id=eq.${request_id}`))) return fail('forbidden', 403);
      return json({ url: await presign('GET', key), expires_in: EXPIRES });
    }
    return fail('unknown action');
  }
};
export default handler;
