// The pajama party guest list. Reached only through /pajama-party/guests/,
// which middleware.js locks with a password (see access.js).
import { list, get } from '@vercel/blob';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function readAll() {
  const out = [];
  let cursor, hasMore = true;
  while (hasMore) {
    const page = await list({ prefix: 'pajama-party-2026/rsvps/', cursor, limit: 1000 });
    for (const b of page.blobs) {
      try {
        const r = await get(b.pathname, { access: 'private' });
        if (r && r.statusCode === 200) out.push(JSON.parse(await new Response(r.stream).text()));
      } catch { /* skip a file that will not read */ }
    }
    hasMore = page.hasMore; cursor = page.cursor;
  }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  let rows;
  try { rows = await readAll(); }
  catch (err) {
    console.error(JSON.stringify({ event: 'guest_list_failed', message: String(err && err.message || err) }));
    return res.status(500).send('The guest list could not be loaded. Check that Blob storage is connected to this project in Vercel.');
  }
  // The latest answer from each name counts.
  const latest = new Map();
  for (const r of [...rows].reverse()) latest.set(String(r.name).toLowerCase(), r);
  const current = [...latest.values()];
  const yes = current.filter((r) => r.coming);
  const heads = yes.reduce((n, r) => n + (Number(r.size) || 1), 0);
  const when = (iso) => { try { return new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
  const tr = rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="${r.coming ? 'y' : 'n'}">${r.coming ? 'Coming' : "Can't make it"}</td><td class="num">${r.coming ? esc(r.size) : ''}</td><td class="num">${r.bucks == null ? '' : '$' + esc(r.bucks)}</td><td>${esc(r.note || '')}</td><td class="t">${esc(when(r.at))}</td></tr>`).join('');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Pajama party guest list</title>
<style>
:root{color-scheme:light dark}*{box-sizing:border-box}
body{margin:0;padding:28px 18px 60px;background:light-dark(#f4f1ec,#151515);color:light-dark(#1d1d1d,#f2f2f2);font:16px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:860px;margin:0 auto}
h1{font-size:28px;line-height:1.15;margin:0 0 4px;letter-spacing:-.02em}
p{margin:0 0 20px;color:light-dark(#666,#aaa)}
.tiles{display:flex;gap:12px;flex-wrap:wrap;margin:0 0 22px}
.tiles div{flex:1 1 150px;padding:14px 16px;border-radius:14px;background:light-dark(#fff,#222);border:1px solid light-dark(#ddd,#3a3a3a)}
.tiles b{display:block;font-size:30px;line-height:1.1;font-variant-numeric:tabular-nums}
.tiles span{font-size:13px;color:light-dark(#666,#aaa)}
.wrap{overflow-x:auto;border-radius:14px;border:1px solid light-dark(#ddd,#3a3a3a);background:light-dark(#fff,#222)}
table{border-collapse:collapse;width:100%;min-width:560px}
th,td{text-align:left;padding:10px 14px;border-bottom:1px solid light-dark(#eee,#333);vertical-align:top}
th{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:light-dark(#666,#aaa)}
tr:last-child td{border-bottom:0}
.num{font-variant-numeric:tabular-nums}.t{white-space:nowrap;color:light-dark(#666,#aaa);font-size:14px}
.y{color:light-dark(#17693f,#6fd39b);font-weight:600}.n{color:light-dark(#a3271f,#f08a80);font-weight:600}
.empty{padding:26px 16px;text-align:center;color:light-dark(#666,#aaa)}
</style></head><body><main>
<h1>Pajama party guest list</h1>
<p>Friday, December 25, 2026 at 2:00 PM. Newest RSVP first. If someone answers twice, their latest answer is the one counted.</p>
<div class="tiles"><div><b>${heads}</b><span>people coming</span></div><div><b>${yes.length}</b><span>yes RSVPs</span></div><div><b>${current.length - yes.length}</b><span>can't make it</span></div></div>
<div class="wrap">${rows.length ? `<table><thead><tr><th>Name</th><th>Answer</th><th>Party of</th><th>Xmas Bucks</th><th>Note</th><th>Sent</th></tr></thead><tbody>${tr}</tbody></table>` : '<div class="empty">No RSVPs yet.</div>'}</div>
</main></body></html>`);
}
