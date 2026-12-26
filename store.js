// store.js - lapisan KV: Upstash Redis REST jika env ada, else Map per-instance
const UP = process.env.UPSTASH_URL, UT = process.env.UPSTASH_TOKEN;
const mem = new Map();

async function rest(cmd, args) {
  const r = await fetch(`${UP}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${UT}` },
    body: JSON.stringify([cmd, ...args])
  });
  const j = await r.json();
  return j && j[0] !== undefined ? j[0] : null;
}

async function kvGet(k) {
  if (UP && UT) { const v = await rest('GET', [k]); return v ? JSON.parse(v) : null; }
  const e = mem.get(k); if (!e) return null;
  if (e.exp && Date.now() > e.exp) { mem.delete(k); return null; }
  return e.v;
}

async function kvSet(k, v, ttlSec) {
  if (UP && UT) {
    const args = [k, JSON.stringify(v)];
    if (ttlSec) { await rest('SET', args); return rest('EXPIRE', [k, ttlSec]); }
    return rest('SET', args);
  }
  mem.set(k, { v, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 });
}

async function kvDel(k) {
  if (UP && UT) return rest('DEL', [k]);
  mem.delete(k);
}

async function kvKeys(prefix) {
  if (UP && UT) return rest('KEYS', [`${prefix}*`]) || [];
  const out = []; const now = Date.now();
  for (const [k, e] of mem) if (k.startsWith(prefix) && (!e.exp || now <= e.exp)) out.push(k);
  return out;
}

async function bumpStat(field, inc) {
  const s = (await kvGet('stats:global')) || { extractions: 0, obfuscations: 0, totalCoverage: 0, keysMinted: 0, binds: 0 };
  s[field] = (s[field] || 0) + (inc === undefined ? 1 : inc);
  await kvSet('stats:global', s);
  return s;
}

module.exports = { kvGet, kvSet, kvDel, kvKeys, bumpStat };
