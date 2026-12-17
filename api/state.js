/* ═══════════════════════════════════════════════════════════════
   الجرد السنوي — فندق الماسة 2 · خادم المزامنة بين أعضاء الفريق
   تصميم وتطوير: المهندس علي كبلان

   يحفظ بيانات الجرد المشتركة في قاعدة Upstash Redis المجانية
   (تُربط من Vercel ← Storage). كل قسم يُحفظ في حقل مستقل، لذلك
   يستطيع أكثر من عضو العمل على أقسام مختلفة في الوقت نفسه.

   GET  /api/state?rev=N  → { rev } إن لم يتغير شيء، أو { rev, data }
   POST /api/state        ← { set: { field: value } } → { rev, prev }
   ═══════════════════════════════════════════════════════════════ */
'use strict';

const HASH = 'almasa2:inventory';
const REV = 'almasa2:inventory:rev';
const FIELD_RE = /^(settings|custom|typeTpl|e:[A-Za-z0-9_-]{1,60})$/;
const MAX_VALUE = 300 * 1024;

const env = process.env;
/* يبحث عن متغيرات قاعدة البيانات بأي اسم يضيفه Vercel (مع بادئة مخصصة أو بدونها) */
function findEnv(suffixes, exclude) {
  for (const suf of suffixes) {
    if (env[suf]) return env[suf];
    const k = Object.keys(env).find(n => n.endsWith('_' + suf) && !(exclude && exclude.test(n)) && env[n]);
    if (k) return env[k];
  }
  return '';
}
const DB_URL = findEnv(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']).replace(/\/$/, '');
const DB_TOKEN = findEnv(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN'], /READ_ONLY/);
const PIN = (env.TEAM_PIN || '').trim();
/* أسماء المتغيرات المتعلقة بالقاعدة فقط (بدون قيمها) للمساعدة في التشخيص */
const relatedEnv = () => Object.keys(env).filter(n => /KV_|REDIS|UPSTASH|TEAM_PIN/.test(n)).sort();

function send(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function redis(commands) {
  const r = await fetch(DB_URL + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + DB_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands)
  });
  if (!r.ok) throw new Error('db ' + r.status);
  const out = await r.json();
  for (const x of out) if (x && x.error) throw new Error(x.error);
  return out.map(x => x.result);
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

module.exports = async function handler(req, res) {
  if (!DB_URL || !DB_TOKEN) return send(res, 503, { error: 'not_configured', found_env_names: relatedEnv(), has_url: !!DB_URL, has_token: !!DB_TOKEN });
  if (PIN && String(req.headers['x-team-pin'] || '').trim() !== PIN) return send(res, 401, { error: 'pin' });

  try {
    if (req.method === 'GET') {
      const url = new URL(req.url, 'http://x');
      const have = url.searchParams.get('rev');
      const [rev] = await redis([['GET', REV]]);
      const cur = Number(rev || 0);
      if (have !== null && Number(have) === cur) return send(res, 200, { rev: cur });
      // نقرأ رقم النسخة قبل البيانات: إن تغيّرت البيانات أثناء القراءة يُعاد جلبها في الدورة التالية
      const [rev2, flat] = await redis([['GET', REV], ['HGETALL', HASH]]);
      const data = {};
      for (let i = 0; i < (flat || []).length; i += 2) {
        try { data[flat[i]] = JSON.parse(flat[i + 1]); } catch (e) { /* حقل تالف: تجاهله */ }
      }
      return send(res, 200, { rev: Number(rev2 || 0), data });
    }

    if (req.method === 'POST') {
      const body = await readBody(req);
      const set = body && body.set;
      if (!set || typeof set !== 'object') return send(res, 400, { error: 'bad_body' });
      const args = [];
      for (const [f, v] of Object.entries(set)) {
        if (!FIELD_RE.test(f)) return send(res, 400, { error: 'bad_field', field: f });
        const s = JSON.stringify(v);
        if (s.length > MAX_VALUE) return send(res, 413, { error: 'too_large', field: f });
        args.push(f, s);
      }
      if (!args.length) return send(res, 400, { error: 'empty' });
      const [, rev] = await redis([['HSET', HASH, ...args], ['INCR', REV]]);
      return send(res, 200, { rev: Number(rev), prev: Number(rev) - 1 });
    }

    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 502, { error: 'db', message: String(e.message || e) });
  }
};
