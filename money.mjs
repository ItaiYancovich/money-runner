// money daily run, built from the money server kit (src/*.mjs). Do not edit by hand.
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/mock.mjs
var mock_exports = {};
__export(mock_exports, {
  mock: () => mock
});
function mock(company) {
  const iso = (d) => new Date(Date.now() - d * 864e5).toISOString();
  if (company === "mizrahi") return { success: true, accounts: [{ accountNumber: "000-000000", balance: 4210.5, txns: [
    { identifier: 1001, date: iso(20), originalAmount: 7400, originalCurrency: "ILS", chargedAmount: 7400, description: "\u05DE\u05E9\u05DB\u05D5\u05E8\u05EA", status: "completed" },
    { identifier: 1002, date: iso(12), originalAmount: -2310.4, originalCurrency: "ILS", chargedAmount: -2310.4, description: "\u05D9\u05E9\u05E8\u05D0\u05DB\u05E8\u05D8", status: "completed" },
    { identifier: 1003, date: iso(5), originalAmount: -150, originalCurrency: "ILS", chargedAmount: -150, description: "\u05D4\u05E2\u05D1\u05E8\u05D4 \u05D1\u05D1\u05D9\u05D8", status: "completed" }
  ] }] };
  return { success: true, accounts: [{ accountNumber: "1234", txns: [
    { date: iso(9), processedDate: iso(-20), originalAmount: -42, originalCurrency: "ILS", chargedAmount: -42, description: "\u05E9\u05D5\u05E4\u05E8\u05E1\u05DC \u05D3\u05D9\u05DC", status: "completed" },
    { date: iso(7), processedDate: iso(-20), originalAmount: -18.5, originalCurrency: "EUR", chargedAmount: -71.3, description: "REWE Berlin", status: "completed" },
    { date: iso(3), processedDate: iso(-20), originalAmount: -1200, originalCurrency: "ILS", chargedAmount: -400, description: "KSP", installments: { number: 1, total: 3 }, status: "pending" }
  ] }] };
}
var init_mock = __esm({
  "src/mock.mjs"() {
  }
});

// src/run.mjs
import fs2 from "node:fs";
import path from "node:path";
import { execFile as execFile2 } from "node:child_process";
import { promisify as promisify2 } from "node:util";

// src/keys.mjs
import crypto from "node:crypto";
import fs from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
var run = promisify(execFile);
var CONF = process.env.MONEY_CONF_DIR || "/etc/money";
var P = (n) => `${CONF}/${n}`;
async function oci(args) {
  const { stdout } = await run("oci", [
    ...args,
    "--auth",
    "instance_principal",
    "--key-id",
    process.env.MONEY_KMS_KEY_ID,
    "--endpoint",
    process.env.MONEY_KMS_CRYPTO_ENDPOINT
  ], { maxBuffer: 1 << 20 });
  return JSON.parse(stdout).data;
}
function testMaster() {
  const k = Buffer.from(process.env.MONEY_TEST_MASTER || "", "base64");
  if (k.length !== 32) throw new Error("MONEY_TEST_MASTER missing");
  return k;
}
async function unwrapDek(wrapped) {
  if (wrapped.startsWith("test:")) {
    const b = Buffer.from(wrapped.slice(5), "base64"), d2 = crypto.createDecipheriv("aes-256-gcm", testMaster(), b.subarray(0, 12));
    d2.setAuthTag(b.subarray(b.length - 16));
    return Buffer.concat([d2.update(b.subarray(12, b.length - 16)), d2.final()]);
  }
  const d = await oci(["kms", "crypto", "decrypt", "--ciphertext", wrapped]);
  return Buffer.from(d.plaintext, "base64");
}
async function loginKey() {
  const dek = await unwrapDek(fs.readFileSync(P("dek.wrapped"), "utf8").trim());
  const pepper = fs.readFileSync(P("pepper"));
  if (dek.length !== 32 || pepper.length !== 32) throw new Error("key material has the wrong size");
  const k = Buffer.from(crypto.hkdfSync("sha256", Buffer.concat([dek, pepper]), Buffer.from("money-logins"), Buffer.from("v2"), 32));
  dek.fill(0);
  pepper.fill(0);
  return k;
}
var MAGIC = Buffer.from("MNY2");
function open(key, blob, aad) {
  if (!blob.subarray(0, 4).equals(MAGIC)) throw new Error("not a sealed file");
  const d = crypto.createDecipheriv("aes-256-gcm", key, blob.subarray(4, 16));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(blob.subarray(16, 32));
  return Buffer.concat([d.update(blob.subarray(32)), d.final()]);
}
function log(...parts) {
  const s = parts.map(String).join(" ").replace(/\d{5,}/g, (m) => "\u2022".repeat(m.length)).replace(/(password|passwd|token|otp|code)\s*[:=]\s*\S+/gi, "$1=\u2022\u2022\u2022");
  console.error(s);
}

// src/e2e.mjs
import { ml_kem768_x25519 as XWING } from "@noble/post-quantum/hybrid.js";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
var C = globalThis.crypto;
var S = C.subtle;
var te = new TextEncoder();
var td = new TextDecoder();
var b64 = (u) => {
  let s = "";
  const a = u instanceof Uint8Array ? u : new Uint8Array(u);
  for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768));
  return btoa(s);
};
var unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
var hex = (u) => [...u].map((x) => x.toString(16).padStart(2, "0")).join("");
var fingerprint = async (bytes) => hex(new Uint8Array(await S.digest("SHA-256", bytes)).slice(0, 6));
var rnd = (n) => C.getRandomValues(new Uint8Array(n));
async function aesKey(secret, salt, kid) {
  const hk = await S.importKey("raw", secret, "HKDF", false, ["deriveKey"]);
  return S.deriveKey({ name: "HKDF", hash: "SHA-256", salt, info: te.encode("money/data/v2/" + kid) }, hk, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
var signedPart = (m) => te.encode(["money/v2", m.kid, m.created, m.kemct, m.salt, m.iv, m.ct].join("|"));
function newSigner(seed32) {
  return ml_dsa65.keygen(seed32);
}
async function sealTo(ownerPubB64, obj, signer) {
  const pub = unb64(ownerPubB64), kid = await fingerprint(pub);
  const { cipherText, sharedSecret } = XWING.encapsulate(pub);
  const salt = rnd(16), iv = rnd(12), created = (/* @__PURE__ */ new Date()).toISOString();
  const key = await aesKey(sharedSecret, salt, kid);
  sharedSecret.fill(0);
  const ct = await S.encrypt({ name: "AES-GCM", iv, additionalData: te.encode("money/v2|" + kid + "|" + created) }, key, te.encode(JSON.stringify(obj)));
  const m = {
    v: 2,
    suite: "X-Wing(ML-KEM-768+X25519)/HKDF-SHA256/AES-256-GCM/ML-DSA-65",
    kid,
    created,
    kemct: b64(cipherText),
    salt: b64(salt),
    iv: b64(iv),
    ct: b64(ct)
  };
  m.spk = b64(signer.publicKey);
  m.sig = b64(ml_dsa65.sign(signedPart(m), signer.secretKey));
  return JSON.stringify(m);
}

// src/normalize.mjs
var pad = (n) => String(n).padStart(2, "0");
var dmy = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
var q = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
var csv = (rows) => "\uFEFF" + rows.map((r) => r.map(q).join(",")).join("\n") + "\n";
var money = (n) => (Math.round(n * 100) / 100).toFixed(2);
function bankCsv(result) {
  const rows = [["\u05EA\u05D0\u05E8\u05D9\u05DA", "\u05EA\u05D9\u05D0\u05D5\u05E8", "\u05D0\u05E1\u05DE\u05DB\u05EA\u05D0", "\u05D7\u05D5\u05D1\u05D4", "\u05D6\u05DB\u05D5\u05EA", "\u05D9\u05EA\u05E8\u05D4", "\u05E1\u05D8\u05D8\u05D5\u05E1"]];
  for (const acc of result.accounts || []) {
    const txns = [...acc.txns].sort((a, b) => a.date.localeCompare(b.date));
    let bal = typeof acc.balance === "number" ? acc.balance : null;
    const bals = new Array(txns.length).fill("");
    if (bal != null) for (let i = txns.length - 1; i >= 0; i--) {
      bals[i] = money(bal);
      bal -= txns[i].chargedAmount;
    }
    txns.forEach((t, i) => rows.push([
      dmy(t.date),
      [t.description, t.memo].filter(Boolean).join(" - "),
      t.identifier ?? "",
      t.chargedAmount < 0 ? money(-t.chargedAmount) : "",
      t.chargedAmount > 0 ? money(t.chargedAmount) : "",
      bals[i],
      t.status
    ]));
  }
  return csv(rows);
}
function cardCsv(result) {
  const rows = [["\u05EA\u05D0\u05E8\u05D9\u05DA \u05E8\u05DB\u05D9\u05E9\u05D4", "\u05E9\u05DD \u05D1\u05D9\u05EA \u05E2\u05E1\u05E7", "\u05E1\u05DB\u05D5\u05DD \u05E2\u05E1\u05E7\u05D4", "\u05DE\u05D8\u05D1\u05E2 \u05E2\u05E1\u05E7\u05D4", "\u05E1\u05DB\u05D5\u05DD \u05D7\u05D9\u05D5\u05D1", "\u05DE\u05D5\u05E2\u05D3 \u05D7\u05D9\u05D5\u05D1", "\u05EA\u05E9\u05DC\u05D5\u05DE\u05D9\u05DD", "\u05DB\u05E8\u05D8\u05D9\u05E1", "\u05E1\u05D8\u05D8\u05D5\u05E1"]];
  for (const acc of result.accounts || []) for (const t of acc.txns) rows.push([
    dmy(t.date),
    t.description,
    money(-t.originalAmount),
    t.originalCurrency,
    money(-t.chargedAmount),
    t.processedDate ? dmy(t.processedDate) : "",
    t.installments ? `${t.installments.number}/${t.installments.total}` : "",
    String(acc.accountNumber ?? "").slice(-4),
    t.status
  ]);
  return csv(rows);
}

// src/run.mjs
var sh = promisify2(execFile2);
var DRY = process.argv.includes("--dry-run");
var DAYS = +(process.env.MONEY_DAYS || 60);
var OUT = process.env.MONEY_OUT_DIR || "/var/lib/money/out";
var KEEP = +(process.env.MONEY_KEEP_DAYS || 30);
var VISIBLE = process.env.MONEY_SHOW_BROWSER === "1";
var KINDS = { mizrahi: ["bank", bankCsv], isracard: ["card", cardCsv] };
async function scrape(company, credentials) {
  if (DRY) return (await Promise.resolve().then(() => (init_mock(), mock_exports))).mock(company);
  const { createScraper, CompanyTypes } = await import("israeli-bank-scrapers");
  const s = createScraper({
    companyId: CompanyTypes[company],
    startDate: new Date(Date.now() - DAYS * 864e5),
    combineInstallments: false,
    showBrowser: VISIBLE,
    defaultTimeout: 9e4,
    executablePath: process.env.MONEY_CHROME || "/usr/bin/chromium-browser",
    // MONEY_SHOW_BROWSER=1 (laptop only, when a site refuses hidden Chrome): a real window, placed off screen.
    args: ["--disable-dev-shm-usage", "--no-first-run", ...VISIBLE ? ["--window-position=-2400,-2400", "--window-size=1280,900"] : []]
  });
  try {
    return await s.scrape(credentials);
  } finally {
    for (const k of Object.keys(credentials)) credentials[k] = null;
  }
}
async function loadSecrets() {
  if (process.env.MONEY_SOURCE === "env") {
    const E = process.env, take = (n) => {
      const v = E[n];
      delete E[n];
      return v && v.trim() ? v.trim() : null;
    };
    const creds2 = {};
    const mu = take("MIZRAHI_USERNAME"), mp = take("MIZRAHI_PASSWORD");
    if (mu && mp) creds2.mizrahi = { username: mu, password: mp };
    const ii = take("ISRACARD_ID"), ic = take("ISRACARD_CARD6"), ip = take("ISRACARD_PASSWORD");
    if (ii && ic && ip) creds2.isracard = { id: ii, card6Digits: ic, password: ip };
    const seedB64 = take("MONEY_SIGNER_SEED");
    const seed2 = seedB64 ? new Uint8Array(Buffer.from(seedB64, "base64")) : null;
    if (!seed2 || seed2.length !== 32) throw new Error("MONEY_SIGNER_SEED is missing or not 32 bytes");
    const signer2 = newSigner(seed2);
    seed2.fill(0);
    const recipient2 = (E.MONEY_RECIPIENT || fs2.readFileSync(E.MONEY_RECIPIENT_FILE || "recipient.pub", "utf8")).trim();
    return { creds: creds2, signer: signer2, recipient: recipient2 };
  }
  const recipient = fs2.readFileSync(`${CONF}/recipient.pub`, "utf8").trim();
  const key = await loginKey();
  const pt = open(key, fs2.readFileSync(`${CONF}/logins.enc`), "logins");
  const creds = JSON.parse(pt.toString("utf8"));
  pt.fill(0);
  const seed = open(key, fs2.readFileSync(`${CONF}/signer.enc`), "signer");
  const signer = newSigner(new Uint8Array(seed));
  seed.fill(0);
  key.fill(0);
  return { creds, signer, recipient };
}
async function main() {
  let { creds, signer, recipient } = await loadSecrets();
  const files = [], status = {};
  for (const [company, [src, toCsv]] of Object.entries(KINDS)) {
    if (!creds[company]) {
      status[company] = "no login stored";
      continue;
    }
    let r;
    for (let tryNo = 1; ; tryNo++) {
      try {
        r = await scrape(company, { ...creds[company] });
      } catch (e) {
        r = { success: false, errorType: "EXCEPTION", errorMessage: e && e.message };
      }
      if (r.success || r.errorType !== "TIMEOUT" || tryNo >= 2) break;
      log(company, "timed out (the site was slow), trying once more in 60 seconds");
      await new Promise((ok) => setTimeout(ok, 6e4));
    }
    for (const k of Object.keys(creds[company])) creds[company][k] = null;
    delete creds[company];
    if (!r.success) {
      const why = String(r.errorMessage || "").replace(/\s+/g, " ").replace(/\d{4,}/g, (m) => "\u2022".repeat(m.length)).slice(0, 160);
      status[company] = why ? `${r.errorType}: ${why}` : r.errorType;
      log(company, "failed:", r.errorType, why ? "(" + why + ")" : "", r.errorType === "TIMEOUT" ? "- after 2 tries" : "- no retry");
      continue;
    }
    const n = r.accounts.reduce((s, a) => s + a.txns.length, 0);
    files.push({ name: `${src}-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`, src, csv: toCsv(r) });
    status[company] = "ok";
    log(company, "ok:", n, "rows");
  }
  creds = null;
  const bundle = await sealTo(recipient, { made: (/* @__PURE__ */ new Date()).toISOString(), status, files }, signer);
  signer.secretKey.fill(0);
  fs2.mkdirSync(path.join(OUT, "archive"), { recursive: true, mode: 448 });
  const day = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  fs2.writeFileSync(path.join(OUT, "latest.menc"), bundle, { mode: 384 });
  fs2.writeFileSync(path.join(OUT, "archive", day + ".menc"), bundle, { mode: 384 });
  for (const f of fs2.readdirSync(path.join(OUT, "archive")).sort().slice(0, -KEEP)) fs2.unlinkSync(path.join(OUT, "archive", f));
  if (process.env.MONEY_BUCKET && !DRY) {
    for (const [name, file] of [["latest.menc", "latest.menc"], [`archive/${day}.menc`, `archive/${day}.menc`]])
      await sh("oci", [
        "os",
        "object",
        "put",
        "--auth",
        "instance_principal",
        "--bucket-name",
        process.env.MONEY_BUCKET,
        "--name",
        name,
        "--file",
        path.join(OUT, file),
        "--force",
        "--content-type",
        "application/json"
      ]);
    log("uploaded to bucket");
  }
  const vals = Object.values(status);
  if (vals.every((s) => s === "no login stored")) {
    log("no logins were given, so nothing was scraped");
    process.exitCode = 3;
  } else process.exitCode = vals.some((s) => s !== "ok" && s !== "no login stored") ? 2 : 0;
}
main().catch((e) => {
  log("fatal:", e.message);
  process.exitCode = 1;
}).finally(() => setTimeout(() => process.exit(process.exitCode ?? 0), 500));
