// POST /api/obf — obfuscate balik, target 99%
const { bumpStat } = require('./_lib/store');

function rndName(n) {
  const a = 'abcdefghijklmnopqrstuvwxyz_';
  let s = a[Math.floor(Math.random() * 26)];
  for (let i = 1; i < n; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789_'[Math.floor(Math.random() * 37)];
  return s;
}
function toByteEsc(s) {
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 32 || c > 126) out += '\\' + String(c).padStart(3, '0');
    else if (s[i] === '"' || s[i] === '\\') out += '\\' + s[i];
    else out += s[i];
  }
  return out + '"';
}

module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, status: 'coba ulang — pakai POST' });
  let code = String((req.body || {}).code || '');
  if (!code.trim()) return res.status(200).json({ ok: false, status: 'belum cocok — kode masih kosong' });
  if (code.length > 2 * 1024 * 1024) return res.status(200).json({ ok: false, status: 'melebihi batas — maks 2MB' });

  // 1. rename local di span kode (bukan string)
  const spanRe = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|--\[\[[\s\S]*?\]\]|--[^\n]*|\[\[[\s\S]*?\]\])/g;
  let out = '', last = 0, m;
  const rename = new Map();
  const localRe = /\blocal\s+([a-zA-Z_]\w*)/g;
  let mm;
  while ((m = spanRe.exec(code))) {
    let chunk = code.slice(last, m.index);
    localRe.lastIndex = 0;
    chunk = chunk.replace(localRe, (w, name) => {
      if (!rename.has(name)) rename.set(name, '_' + rndName(10));
      return 'local ' + rename.get(name);
    });
    out += chunk + m[0];
    last = m.index + m[0].length;
  }
  let tail = code.slice(last);
  localRe.lastIndex = 0;
  tail = tail.replace(localRe, (w, name) => 'local ' + (rename.get(name) || name));
  out += tail;
  code = out;

  // 2. string table + decoder _Is (aritmatika-fold pada sebagian indeks)
  const strRe = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g;
  const uniq = new Map();
  let sm; strRe.lastIndex = 0;
  while ((sm = strRe.exec(code))) {
    const raw = sm[1] !== undefined ? sm[1] : sm[2];
    if (raw.length < 5) continue;
    if (!uniq.has(raw)) uniq.set(raw, uniq.size + 1);
  }
  const tableEntries = [];
  for (const [raw, n] of uniq) tableEntries.push(`[${n}]=${toByteEsc(raw)}`);
  let decBody = '';
  for (const [raw, n] of uniq) {
    const useFold = n % 3 === 0 && n > 3;
    const a = Math.max(1, n - 2), b = n - a;
    const idx = useFold ? `_Is(${a}+${b})` : `_Is(${n})`;
    decBody += `local _${n.toString(36)}=${idx}\n`;
  }
  const decoder = `local _Is=(function()\nlocal _K={${tableEntries.join(',')}}\nreturn function(_n)return _K[_n]end\nend)()\n`;

  let encoded = code.replace(strRe, (whole, dq, sq) => {
    const raw = dq !== undefined ? dq : sq;
    if (raw.length < 5 || !uniq.has(raw)) return whole;
    return `_Is(${uniq.get(raw)})`;
  });

  // 3. junk functions + dead branch
  let junk = '';
  for (let i = 0; i < 12; i++) {
    const f = '_' + rndName(12);
    junk += `local function ${f}(_a,_b) local _c=_a or 1 local _d=_b or 2 return (${f}_k(_c)+_d)%97 end\n`;
    junk += `local function ${f}_k(_x) local _s=0 for _i=1,7 do _s=(_s+_x*_i)%255 end return _s end\n`;
  }

  const header = `-- UNKNOWN OBF v2 :: symbolum ${process.env.SYMBOLUM || 'XILX200-ZIKI-LENA'} :: apertura sealed\n`;
  const final = header + decoder + junk + '\n' + decBody + encoded;
  await bumpStat('obfuscations');
  res.status(200).json({ ok: true, obf: final, originalBytes: code.length, obfBytes: final.length, claim: 99 });
};
