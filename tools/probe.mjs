// Probe: does Isracard's site open from this server? Sends no login, reads no account.
// Prints only status codes, a few response headers, the page title and the first words of the page.
import puppeteer from 'puppeteer';
const URLS = ['https://digital.isracard.co.il/personalarea/Login', 'https://digital.isracard.co.il/', 'https://www.isracard.co.il/'];
const H = ['server', 'x-cdn', 'x-iinfo', 'akamai-grn', 'x-akamai-transformed', 'cf-ray', 'set-cookie'];
const short = s => String(s || '').replace(/\s+/g, ' ').slice(0, 160);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
async function viaFetch(u) {
  try { const r = await fetch(u, { headers: { 'user-agent': UA, 'accept': 'text/html', 'accept-language': 'he-IL,he;q=0.9,en;q=0.8' }, redirect: 'follow' });
    const t = await r.text(); return `fetch ${r.status} server=${r.headers.get('server')} cdn=${r.headers.get('x-cdn')} iinfo=${r.headers.has('x-iinfo')} | ${short(t.replace(/<[^>]+>/g, ' '))}`;
  } catch (e) { return 'fetch error ' + e.message; }
}
async function viaChrome(u, headless) {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless, args: ['--lang=he-IL', '--window-size=1366,900'] });
  try { const p = await b.newPage(); await p.setUserAgent(UA); await p.setExtraHTTPHeaders({ 'accept-language': 'he-IL,he;q=0.9,en;q=0.8' });
    const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 }); await new Promise(z => setTimeout(z, 4000));
    const h = r ? r.headers() : {}; const hs = H.map(k => k === 'set-cookie' ? `cookies=${(h[k] || '').split(/[;\n]/).filter(x => /^\s*[A-Za-z_]+=/.test(x)).map(x => x.split('=')[0].trim()).join(',')}` : `${k}=${h[k] || ''}`).filter(x => !/=$/.test(x)).join(' ');
    const title = await p.title().catch(() => ''); const text = await p.evaluate(() => document.body ? document.body.innerText : '').catch(() => '');
    return `chrome(${headless === false ? 'window' : 'headless'}) ${r ? r.status() : 'no response'} ${hs} | title="${short(title)}" | ${short(text)}`;
  } catch (e) { return `chrome error ${short(e.message)}`; } finally { await b.close(); }
}
const ip = await fetch('https://ifconfig.co/json').then(r => r.json()).then(j => `${j.country} ${j.asn_org}`).catch(() => '?');
console.log('server location:', ip);
for (const u of URLS) {
  console.log('\n' + u); console.log(' ', await viaFetch(u)); console.log(' ', await viaChrome(u, true));
  if (process.env.DISPLAY) console.log(' ', await viaChrome(u, false));
}
process.exit(0);
