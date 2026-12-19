// Public: the current top present-grab score, so the game can say "high score to beat".
// Shares only the score and the leader's first name.
import { list, get } from '@vercel/blob';

export default async function handler(req, res) {
  let top = null, name = null, players = 0;
  try {
    let cursor, hasMore = true;
    while (hasMore) {
      const page = await list({ prefix: 'pajama-party-2026/rsvps/', cursor, limit: 1000 });
      for (const b of page.blobs) {
        try {
          const r = await get(b.pathname, { access: 'private' });
          if (!r || r.statusCode !== 200) continue;
          const row = JSON.parse(await new Response(r.stream).text());
          const sc = Number(row.score);
          if (!Number.isFinite(sc) || sc <= 0) continue;
          players++;
          if (top === null || sc > top) { top = sc; name = String(row.name || '').trim().split(/\s+/)[0].slice(0, 20) || null; }
        } catch { /* skip a file that will not read */ }
      }
      hasMore = page.hasMore; cursor = page.cursor;
    }
  } catch (err) {
    console.error(JSON.stringify({ event: 'highscore_failed', message: String(err && err.message || err) }));
    return res.status(500).json({ ok: false });
  }
  res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
  return res.status(200).json({ ok: true, top, name, players });
}
