// Probe: what does Mizrahi's login page show from this server? Sends no login, types nothing, reads no account.
// Prints the page title, the first words, and the ids/names/types of the input fields, so a changed login form can be seen.
import puppeteer from 'puppeteer';
const URL = 'https://www.mizrahi-tefahot.co.il/login/index.html#/auth-page-he';
const short = (s, n = 300) => String(s || '').replace(/\s+/g, ' ').slice(0, n);
const ip = await fetch('https://ifconfig.co/json').then(r => r.json()).then(j => `${j.country} ${j.asn_org}`).catch(() => '?');
console.log('server location:', ip);
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--disable-dev-shm-usage', '--no-first-run'] });
try {
  const p = await b.newPage();
  const bad = [];
  p.on('response', r => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().split('?')[0]}`); });
  const r = await p.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 }).catch(e => (console.log('goto error', short(e.message)), null));
  console.log('status', r ? r.status() : 'none', 'final url', p.url().split('?')[0]);
  for (const wait of [5, 15]) {
    await new Promise(z => setTimeout(z, wait * 1000));
    console.log(`\n--- after ${wait}s more`);
    console.log('title:', short(await p.title().catch(() => '')));
    console.log('text:', short(await p.evaluate(() => document.body ? document.body.innerText : '').catch(() => ''), 500));
    console.log('old username field #userNumberDesktopHeb:', !!(await p.$('#userNumberDesktopHeb')), '| old password field #passwordDesktopHeb:', !!(await p.$('#passwordDesktopHeb')), '| spinner:', !!(await p.$('div.ngx-overlay.loading-foreground')));
    for (const f of p.frames()) {
      const inputs = await f.evaluate(() => [...document.querySelectorAll('input,button')].map(e => `${e.tagName.toLowerCase()} id=${e.id} name=${e.name || ''} type=${e.type || ''} class=${String(e.className).slice(0, 60)} ph=${(e.placeholder || '').slice(0, 30)} text=${(e.innerText || '').trim().slice(0, 30)}`)).catch(() => []);
      console.log(`frame ${f.url().split('?')[0].slice(0, 120)}: ${inputs.length} fields`);
      for (const i of inputs.slice(0, 25)) console.log('   ', i);
    }
  }
  console.log('\nfailed requests:', bad.slice(0, 15).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(0);
