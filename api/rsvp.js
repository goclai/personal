// Saves one pajama party RSVP as a small private file in Vercel Blob storage.
// The guest list page (/pajama-party/guests/) reads them back.
import { put } from '@vercel/blob';

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'POST only' });
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, error: 'Bad request' });

  // Hidden field real people never fill in. Bots do; pretend it worked and save nothing.
  if (clean(body.hp, 50)) return res.status(200).json({ ok: true });

  const name = clean(body.name, 80);
  if (!name) return res.status(400).json({ ok: false, error: 'Name is required' });
  const coming = body.coming === true || body.coming === 'yes';
  const size = coming ? Math.max(1, Math.min(20, parseInt(body.size, 10) || 1)) : 0;
  const note = clean(body.note, 500);
  const at = new Date().toISOString();
  const num = (v, max) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : null; };
  const score = num(body.score, 5000);   // best present-grab score, if they played
  const presents = num(body.presents, 500);
  const plays = num(body.plays, 3);

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'guest';
  try {
    await put(`pajama-party-2026/rsvps/${at.replace(/[:.]/g, '-')}-${slug}.json`,
      JSON.stringify({ name, coming, size, note, score, presents, plays, at }),
      { access: 'private', addRandomSuffix: true, contentType: 'application/json' });
  } catch (err) {
    console.error(JSON.stringify({ event: 'rsvp_save_failed', message: String(err && err.message || err) }));
    return res.status(500).json({ ok: false, error: 'Could not save' });
  }
  console.log(JSON.stringify({ event: 'rsvp_saved', coming, size, at }));
  return res.status(200).json({ ok: true });
}
