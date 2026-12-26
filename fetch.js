// GET /api/fetch?url= — proxy dengan ikuti hop loadstring (maks 4), cap 2MB
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json');
  let url = (req.query.url || '').trim();
  if (!/^https?:\/\//i.test(url)) return res.status(400).json({ ok: false, status: 'belum cocok — URL perlu http/https' });
  const hops = [];
  try {
    for (let hop = 0; hop < 4; hop++) {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0' } });
      const text = await r.text();
      if (text.length > 2 * 1024 * 1024) {
        return res.status(200).json({ ok: false, status: 'melebihi batas — file di atas 2MB', hops });
      }
      hops.push({ url, bytes: text.length });
      const m = text.match(/loadstring\s*\(\s*game:HttpGet\s*\(?\s*["']([^"']+)["']/);
      if (m && m[1] && m[1] !== url) { url = m[1]; continue; }
      return res.status(200).json({ ok: true, url, hops, text });
    }
    return res.status(200).json({ ok: false, status: 'hop melebihi batas — rantai loadstring terlalu panjang', hops });
  } catch (e) {
    return res.status(200).json({ ok: false, status: 'coba ulang — sumber tidak merespons', hops });
  }
};
