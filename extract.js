// POST /api/extract — pipeline extractWithRetry penuh
const { extractWithRetry } = require('./_lib/pipeline');
const { bumpStat, kvGet, kvSet } = require('./_lib/store');

module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, status: 'coba ulang — pakai POST' });
  const { input, type, keygate, runtimeHook, round } = req.body || {};
  let text = req.body.text || '';

  if (type === 'url' || type === 'loadstring') {
    let url = (input || '').trim();
    for (let hop = 0; hop < 4; hop++) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0' } });
        text = await r.text();
        if (text.length > 2 * 1024 * 1024) return res.status(200).json({ ok: false, status: 'melebihi batas — sumber di atas 2MB' });
        const m = text.match(/loadstring\s*\(\s*game:HttpGet\s*\(?\s*["']([^"']+)["']/);
        if (m && m[1] && m[1] !== url) { url = m[1]; continue; }
        break;
      } catch (e) {
        return res.status(200).json({ ok: false, status: 'coba ulang — sumber tidak merespons' });
      }
    }
  } else if (type === 'upload') {
    text = String(text || '');
    if (text.length > 2 * 1024 * 1024) return res.status(200).json({ ok: false, status: 'melebihi batas — upload maks 2MB' });
  } else if (type === 'keygate') {
    text = String(text || '');
  }

  if (!text) return res.status(200).json({ ok: false, status: 'belum cocok — isi masih kosong' });

  const result = await extractWithRetry({ text, url: typeof input === 'string' && /^https?:/.test(input) ? input : undefined, keygate, runtimeHook, maxRounds: round ? 2 : 6 });
  const s = await bumpStat('extractions');
  await bumpStat('totalCoverage', result.coverage.total - (s.totalCoverage || 0) >= 0 ? result.coverage.total : 0);
  res.status(200).json({ ok: true, result });
};
