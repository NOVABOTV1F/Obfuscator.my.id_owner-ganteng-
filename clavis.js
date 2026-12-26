// /api/clavis — clavis 100-karakter one-time (owner + co-author)
const crypto = require('crypto');
const { kvGet, kvSet, kvDel, bumpStat } = require('./_lib/store');

function mintKey() {
  // 100 char dari base64url dua blok
  const a = crypto.randomBytes(64).toString('base64url');
  const b = crypto.randomBytes(48).toString('base64url');
  return (a + b).slice(0, 100);
}
const isOwner = (req) => (req.headers['x-symbolum'] || '') === (process.env.SYMBOLUM || 'XILX200-ZIKI-LENA');

module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json');
  const { action, key, hwid, role } = req.body || {};

  if (req.method === 'GET' && req.query.action === 'status') {
    if (!key) return res.status(200).json({ ok: false, status: 'belum cocok — clavis kosong' });
    const rec = await kvGet('clavis:' + key);
    if (!rec) return res.status(200).json({ ok: false, status: 'belum cocok — clavis tidak dikenal' });
    return res.status(200).json({ ok: true, bound: !!rec.hwid, role: rec.role, createdAt: rec.createdAt, boundAt: rec.boundAt || null });
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, status: 'coba ulang — pakai POST' });

  if (action === 'mint') {
    if (!isOwner(req)) return res.status(403).json({ ok: false, status: 'belum cocok — symbolum salah' });
    const k = mintKey();
    await kvSet('clavis:' + k, { role: role === 'co-author' ? 'co-author' : 'owner', hwid: null, createdAt: Date.now(), uses: 0 }, 60 * 60 * 24 * 30);
    await bumpStat('keysMinted');
    return res.status(200).json({ ok: true, key: k, role: role === 'co-author' ? 'co-author' : 'owner' });
  }

  if (action === 'bind') {
    if (!key || !hwid) return res.status(200).json({ ok: false, status: 'belum cocok — clavis + hwid wajib diisi' });
    const rec = await kvGet('clavis:' + key);
    if (!rec) return res.status(200).json({ ok: false, status: 'belum cocok — clavis tidak dikenal' });
    if (rec.hwid && rec.hwid !== hwid) return res.status(200).json({ ok: false, status: 'belum cocok — clavis sudah terikat perangkat lain' });
    if (!rec.hwid) { rec.hwid = hwid; rec.boundAt = Date.now(); await kvSet('clavis:' + key, rec, 60 * 60 * 24 * 30); await bumpStat('binds'); }
    return res.status(200).json({ ok: true, role: rec.role, bound: true });
  }

  if (action === 'verify') {
    if (!key || !hwid) return res.status(200).json({ ok: false, status: 'belum cocok — clavis + hwid wajib diisi' });
    const rec = await kvGet('clavis:' + key);
    if (!rec) return res.status(200).json({ ok: false, status: 'belum cocok — clavis tidak dikenal' });
    if (!rec.hwid) return res.status(200).json({ ok: false, status: 'belum cocok — clavis belum terikat, jalan bind dulu' });
    if (rec.hwid !== hwid) return res.status(200).json({ ok: false, status: 'belum cocok — perangkat ini bukan pemilik clavis' });
    rec.uses = (rec.uses || 0) + 1;
    await kvSet('clavis:' + key, rec, 60 * 60 * 24 * 30);
    return res.status(200).json({ ok: true, role: rec.role, uses: rec.uses });
  }

  if (action === 'revoke') {
    if (!isOwner(req)) return res.status(403).json({ ok: false, status: 'belum cocok — symbolum salah' });
    if (!key) return res.status(200).json({ ok: false, status: 'belum cocok — clavis kosong' });
    await kvDel('clavis:' + key);
    return res.status(200).json({ ok: true });
  }

  return res.status(200).json({ ok: false, status: 'coba ulang — aksi tidak dikenal' });
};
