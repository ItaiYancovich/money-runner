// Does Isracard's site open from this laptop? Sends no login and reads no account.
// Tries hidden Chrome first, then a real Chrome window placed off screen.
// Last line: RESULT=hidden | RESULT=window | RESULT=blocked
import puppeteer from 'puppeteer';
const URL = 'https://digital.isracard.co.il/personalarea/Login';
const CHECK = /ביצוע אימות אבטחה|just a moment|attention required|verify you are human|checking your browser|access denied/i;
const short = s => String(s || '').replace(/\s+/g, ' ').slice(0, 120);
async function tryIt(visible) {
  const b = await puppeteer.launch({ executablePath: process.env.MONEY_CHROME, headless: !visible,
    args: ['--no-first-run', '--lang=he-IL', ...(visible ? ['--window-position=-2400,-2400', '--window-size=1280,900'] : [])] });
  try {
    const p = await b.newPage();
    const ua = await p.evaluate(() => navigator.userAgent); await p.setUserAgent(ua.replace('HeadlessChrome/', 'Chrome/'));
    const r = await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    let title = '', text = '', ok = false;
    for (let i = 0; i < 10; i++) { // a passing bot check clears itself within a few seconds
      await new Promise(z => setTimeout(z, 2000));
      title = await p.title().catch(() => ''); text = await p.evaluate(() => document.body ? document.body.innerText : '').catch(() => '');
      if (!CHECK.test(title + ' ' + text) && text.trim().length > 20) { ok = true; break; }
    }
    const status = r ? r.status() : 0;
    console.log(`${visible ? 'window' : 'hidden'}: status ${status}, title "${short(title)}", page "${short(text)}" -> ${ok ? 'opens' : 'blocked'}`);
    return ok;
  } catch (e) { console.log(`${visible ? 'window' : 'hidden'}: error ${short(e.message)}`); return false; }
  finally { await b.close().catch(() => {}); }
}
let result = 'blocked';
if (await tryIt(false)) result = 'hidden'; else if (await tryIt(true)) result = 'window';
console.log('RESULT=' + result);
process.exit(0);
