# personal

Jonathon's personal site, served at **unworq.com** from Vercel.

- `index.html` — the landing page at unworq.com
- `wedding-venues/` — the wedding venue shortlist at unworq.com/wedding-venues/
- `pajama-party/` — the Xmas-day pajama party invite and RSVP at unworq.com/pajama-party/ (RSVPs are emailed through formsubmit.co)
- `access.js` — who can open each page: public, password or email
- `middleware.js` — enforces `access.js` before a page loads

## Adding a page

Put it in its own folder (for example `trip-ideas/index.html`) and push. It's live at `unworq.com/trip-ideas/`.

## Locking a page

In `access.js`, set the page's mode:

- `public` — anyone with the link
- `password` — add an environment variable in Vercel named `PASSWORD_<PATH>` (for `/trip-ideas` that's `PASSWORD_TRIP_IDEAS`), then redeploy
- `email` — visitors enter an email first; each one is logged in Vercel (Logs → search `email_gate`)

Unlocks last 30 days per browser. `GATE_SECRET` in Vercel signs the unlock cookies; changing it signs everyone out.
