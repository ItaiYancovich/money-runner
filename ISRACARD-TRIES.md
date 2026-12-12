# Getting Isracard automatically: what was tried (12 Dec 2026)

| # | Try | Where from | Result |
|---|-----|-----------|--------|
| 1 | Daily job, real Chrome, with logins | GitHub server (USA) | Mizrahi OK (18 transactions). Isracard failed in 3 s: the login page did not load. |
| 2 | Same, again, with the reason logged | GitHub server (USA) | Isracard: "Failed to navigate to .../personalarea/Login" with an error status. No ID or password was sent. |
| 3 | `curl` of the login page, no login | Oracle Cloud Shell, Jerusalem (Israel) | 403 |
| 4 | Probe (`tools/probe.mjs`), no login: plain fetch, headless Chrome, Chrome with a window | GitHub server (USA) | `digital.isracard.co.il` (the personal area): 403 from **Cloudflare**, page "ביצוע אימות אבטחה" (a bot check). `www.isracard.co.il` (the public site): 200. |
| 5 | Look for Isracard emails (statements, alerts) | Gmail | None in the last 4 months. |

## What this means

Isracard's personal area sits behind Cloudflare's bot check. Cloudflare shows the check to
cloud servers (GitHub, Oracle), in Israel or abroad. It is not about the country: a phone in
Berlin gets in. Getting past a site's bot check on purpose is not something this project does,
so the job must run from a normal connection, or get the card data another way.

## Ways that stay automatic

1. **Card charges through Mizrahi.** If the card was issued through the bank, Mizrahi's site
   lists its charges too, and Mizrahi already works from GitHub. Needs one exploring run on
   the bank site to find the card page.
2. **A small always-on computer at home** (old laptop, mini PC or Raspberry Pi) runs the job
   on the home internet connection. Cloudflare usually lets home connections through, but this
   is not proven until tested.
3. **Your own laptop** runs the job when it is on. Automatic, but only on days it is on.

`tools/probe.mjs` (workflow "isracard probe (no logins)") can be run again at any time. It
sends no login.
