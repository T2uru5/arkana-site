import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (n === ".git" || n === "node_modules") continue;
    const p = join(dir, n);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
const textFiles = walk(root).filter((p) => /\.(html|css|js|mjs|json|md|yml|txt|svg)$/.test(p));
const pageTexts = ["support/index.html", "support/terms.html", "support/privacy.html"].map(read);

const cfg = json("data/config.json");

test("config: card is 16 digits, Luhn-valid, name present", () => {
  assert.match(cfg.CARD_NUMBER, /^\d{16}$/);
  let s = 0;
  [...cfg.CARD_NUMBER].reverse().forEach((c, i) => { let d = +c; if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; });
  assert.equal(s % 10, 0, "Luhn");
  assert.ok(cfg.RECIPIENT_NAME.trim().length > 2);
});

test("config: CARD_SHA256 (if set by the owner) matches the card", () => {
  const want = (process.env.CARD_SHA256 || "").trim().toLowerCase();
  if (!want) return;
  assert.equal(createHash("sha256").update(cfg.CARD_NUMBER).digest("hex"), want, "card number differs from owner's hash");
});

test("card number and recipient name appear only in data/config.json", () => {
  const spaced = cfg.CARD_NUMBER.replace(/(\d{4})(?=\d)/g, "$1 ");
  for (const f of textFiles) {
    const rel = relative(root, f);
    if (rel === "data/config.json" || rel.startsWith("test/")) continue;
    const t = readFileSync(f, "utf8");
    assert.ok(!t.includes(cfg.CARD_NUMBER) && !t.includes(spaced), `${rel} contains the card number`);
    assert.ok(!t.toUpperCase().includes(cfg.RECIPIENT_NAME.toUpperCase()), `${rel} contains the recipient name`);
  }
});

test("items: valid statuses, amounts and receipt links", () => {
  const d = json("data/items.json");
  const all = [...d.items, d.long_term];
  assert.ok(d.items.length >= 17);
  const ids = new Set();
  for (const it of all) {
    assert.ok(it.id && !ids.has(it.id), "unique id"); ids.add(it.id);
    assert.ok(it.title && it.why);
    assert.ok(["needed", "collected", "bought"].includes(it.status), it.id);
    assert.ok(it.amount_kzt === null || it.amount_kzt === undefined || (typeof it.amount_kzt === "number" && it.amount_kzt > 0), it.id);
    if (it.receipt_url) assert.match(it.receipt_url, /^https:\/\//);
    if (it.status === "bought") assert.ok(it.receipt_url, `${it.id}: bought needs a receipt link`);
  }
});

test("supporters: only entries with explicit public consent", () => {
  for (const s of json("data/supporters.json").supporters) {
    assert.equal(s.consent_public, true);
    assert.ok(s.name && s.consent_ref, "name and consent_ref required");
    assert.ok(!/[@\d]{5,}/.test(s.name), "no contacts in the name");
  }
});

test("forbidden wording on support pages", () => {
  const banned = [/министерств/i, /одобрен/i, /партн[её]р/i, /гарантируем/i, /окупится/i, /холдинг/i];
  for (const t of pageTexts) for (const re of banned) assert.ok(!re.test(t), String(re));
});

test("shares, investment and profit are mentioned only in negation", () => {
  const stems = /(долю|доли|долей|инвест|прибыл)/i;
  for (const t of pageTexts) {
    const plain = t.replace(/<[^>]+>/g, " ");
    for (const sent of plain.split(/(?<=[.!?])\s+/)) {
      if (stems.test(sent)) assert.match(sent, /(^|[^а-яё])(не|нет|без)([^а-яё]|$)/i, `not negated: ${sent.slice(0, 80)}`);
    }
  }
});

test("no emoji on support pages", () => {
  for (const t of pageTexts) assert.ok(!/(?![©®])\p{Extended_Pictographic}/u.test(t));
});

test("support JS: no innerHTML/eval/document.write, no foreign hosts", () => {
  const js = read("assets/js/support.js");
  for (const bad of [/innerHTML/, /\beval\(/, /document\.write/, /new Function/, /https?:\/\/[^"'\s]*\.[a-z]{2,}/i])
    assert.ok(!bad.test(js.replace(/\/\*[\s\S]*?\*\//g, "")), String(bad));
});

test("support pages: no external scripts or stylesheets, one h1, lang, labelled nav", () => {
  for (const [i, t] of pageTexts.entries()) {
    assert.ok(!/<script[^>]+src="https?:|<link[^>]+rel="(stylesheet|preload|icon)"[^>]+href="https?:/i.test(t), "external resource");
    assert.equal((t.match(/<h1[ >]/g) || []).length, 1);
    assert.match(t, /<html lang="ru">/);
    assert.match(t, /<nav[^>]+aria-label=/);
    if (i > 0) assert.match(t, /Черновик\. На проверку юристу/);
  }
});

test("key claims are present in the page", () => {
  const t = pageTexts[0];
  assert.match(t, /Переводите только через Kaspi\. Переводы из других банков не принимаем\./);
  assert.match(t, /id="copy-card"/);
  assert.match(t, /Читать полностью/);
});

test("main page links to the support page", () => {
  assert.match(read("index.html"), /href="support\/"/);
});

test("support pages do not name the company in the footer", () => {
  for (const t of pageTexts) assert.ok(!/Whirle/i.test(t));
});

test("tax promise is tracked in the lawyer TODO", () => {
  assert.match(read(".github/TODO_LAWYER.md"), /налог/i);
});
