import { next } from '@vercel/functions';
import access from './access.js';

export const config = { matcher: ['/((?!_vercel|favicon\\.ico|robots\\.txt).*)'] };

const DAY = 86400;
const enc = new TextEncoder();

function findRule(pathname) {
  for (const [path, rule] of Object.entries(access)) {
    if (pathname === path || pathname.startsWith(path + '/')) return { path, ...rule };
  }
  return null;
}

const envKey = (path) => path.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '_').toUpperCase();
const cookieName = (path) => 'unworq_' + envKey(path).toLowerCase();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function sign(text, secret) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

async function makeToken(path, who, secret) {
  const body = b64(enc.encode(JSON.stringify({ p: path, w: who, e: Math.floor(Date.now() / 1000) + 30 * DAY })));
  return body + '.' + (await sign(body, secret));
}

async function checkToken(token, path, secret) {
  if (!token || !token.includes('.')) return false;
  const [body, sig] = token.split('.');
  if ((await sign(body, secret)) !== sig) return false;
  try {
    const data = JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/')));
    return data.p === path && data.e > Date.now() / 1000;
  } catch {
    return false;
  }
}

function readCookie(req, name) {
  const all = req.headers.get('cookie') || '';
  const hit = all.split(/;\s*/).find((c) => c.startsWith(name + '='));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function gatePage(rule, error) {
  const isEmail = rule.mode === 'email';
  const field = isEmail
    ? '<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required autofocus>'
    : '<input name="password" type="password" autocomplete="current-password" placeholder="Password" required autofocus>';
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${escapeHtml(rule.title || 'unworq')}</title>
<style>
:root{color-scheme:light dark}*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:light-dark(#f4f1ec,#151515);color:light-dark(#1d1d1d,#f2f2f2);font:16px/1.5 system-ui,-apple-system,sans-serif;padding:24px}
form{width:100%;max-width:380px}
.mark{font-weight:800;letter-spacing:-.02em;font-size:20px;margin-bottom:40px}
h1{font-size:30px;line-height:1.1;margin:0 0 8px;letter-spacing:-.02em}
p{margin:0 0 24px;color:light-dark(#666,#aaa)}
input{width:100%;font:inherit;font-size:17px;padding:14px 16px;border-radius:12px;border:1px solid light-dark(#ccc,#444);background:light-dark(#fff,#222);color:inherit}
button{margin-top:12px;width:100%;font:inherit;font-weight:700;padding:14px;border:0;border-radius:12px;background:light-dark(#1d1d1d,#f2f2f2);color:light-dark(#fff,#111);cursor:pointer}
.err{color:#d33;font-size:14px;margin:10px 0 0}
</style></head><body><form method="post">
<div class="mark">unworq</div>
<h1>${escapeHtml(rule.title || 'Private page')}</h1>
<p>${isEmail ? 'Enter your email to view this page.' : 'Enter the password to view this page.'}</p>
${field}${error ? `<p class="err">${escapeHtml(error)}</p>` : ''}
<button type="submit">${isEmail ? 'Continue' : 'Unlock'}</button>
</form></body></html>`;
  return new Response(html, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

export default async function middleware(req) {
  const url = new URL(req.url);
  const rule = findRule(url.pathname);
  if (!rule || rule.mode === 'public') return next();

  const secret = process.env.GATE_SECRET;
  if (!secret) return new Response('This page is not set up yet (GATE_SECRET is missing).', { status: 500 });

  const name = cookieName(rule.path);
  if (await checkToken(readCookie(req, name), rule.path, secret)) {
    return next({ headers: { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
  }

  if (req.method === 'POST') {
    const form = await req.formData().catch(() => null);
    let who = null;
    if (rule.mode === 'password') {
      const expected = process.env['PASSWORD_' + envKey(rule.path)];
      if (!expected) return gatePage(rule, 'No password has been set for this page yet.');
      if (form && form.get('password') === expected) who = 'password';
      else return gatePage(rule, 'That password didn’t work. Try again.');
    } else if (rule.mode === 'email') {
      const email = String((form && form.get('email')) || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return gatePage(rule, 'Please enter a valid email address.');
      console.log(JSON.stringify({ event: 'email_gate', page: rule.path, email, at: new Date().toISOString() }));
      who = email;
    }
    const token = await makeToken(rule.path, who, secret);
    return new Response(null, {
      status: 303,
      headers: {
        location: url.pathname + url.search,
        'set-cookie': `${name}=${encodeURIComponent(token)}; Path=/; Max-Age=${30 * DAY}; HttpOnly; Secure; SameSite=Lax`,
        'cache-control': 'no-store',
      },
    });
  }

  return gatePage(rule);
}
