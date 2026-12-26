// /api/owner — panel owner (header x-symbolum)
const { kvKeys, kvGet, kvDel, bumpStat } = require('./_lib/store');
const SYM = () => process.env.SYMBOLUM || 'XILX200-ZIKI-LENA';
const isOwner = (req) => (req.headers['x-symbolum'] || '') === SYM();

module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json');
  if (!isOwner(req)) return res.status(403).json({ ok: false, status: 'belum cocok — symbolum salah' });

  if (req.method === 'POST') {
    const { action, key } = req.body || {};
    if (action === 'revoke' && key) { await kvDel('clavis:' + key); return res.status(200).json({ ok: true }); }
    if (action === 'resetStats') { await bumpStat('extractions', -(await kvGet('stats:global') || {}).extractions || 0); return res.status(200).json({ ok: true }); }
    return res.status(200).json({ ok: false, status: 'coba ulang — aksi tidak dikenal' });
  }

  const keys = [];
  for (const k of await kvKeys('clavis:')) {
    const rec = await kvGet(k);
    if (rec) keys.push({ key: k.slice(7), prefix: k.slice(7, 17) + '…', role: rec.role, hwid: rec.hwid ? rec.hwid.slice(0, 12) + '…' : null, createdAt: rec.createdAt, boundAt: rec.boundAt || null, uses: rec.uses || 0 });
  }
  keys.sort((a, b) => b.createdAt - a.createdAt);
  const stats = await kvGet('stats:global') || {};
  res.status(200).json({ ok: true, keys, stats, symbolum: SYM() });
};
