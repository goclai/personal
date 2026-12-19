// Who can open each page on unworq.com.
//
// Add one line per page. The key is the page's path.
//   mode: 'public'   — anyone with the link can open it
//   mode: 'password' — visitors type a shared password first.
//                      Set the password in Vercel as an environment variable
//                      named PASSWORD_<PATH IN CAPITALS>, e.g. PASSWORD_WEDDING_VENUES
//   mode: 'email'    — visitors enter their email before they can see the page.
//                      Each email is written to the Vercel logs (search "email_gate").
//
// Pages not listed here are public.

export default {
  '/wedding-venues': { mode: 'public', title: 'Wedding venue shortlist' },
  // The guest list must stay above '/pajama-party': the first matching line wins.
  '/pajama-party/guests': { mode: 'password', title: 'Pajama party guest list' },
  // Never set a password for this one: it keeps the raw guest list address closed.
  '/api/guests': { mode: 'password', title: 'Pajama party guest list' },
  '/pajama-party': { mode: 'public', title: 'Ende Lonely Jew on XMas Pajama Party' },
};
