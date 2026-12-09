import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");
function walk(d, out = []) {
  for (const n of readdirSync(d)) {
    if (n === ".git" || n === "node_modules" || n === ".verify") continue;
    const p = join(d, n); statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
const pages = walk(root).filter((p) => p.endsWith(".html"));

test("every page has the back-to-top button, its css and js", () => {
  assert.ok(pages.length >= 2);
  for (const p of pages) {
    const t = readFileSync(p, "utf8");
    assert.match(t, /<button type="button" class="to-top" id="to-top" aria-label="(Наверх|Back to top)">/, p);
    assert.match(t, /assets\/css\/totop\.css/, p);
    assert.match(t, /assets\/js\/totop\.js" defer/, p);
  }
});

test("label language matches the page language", () => {
  assert.match(read("index.html"), /aria-label="Наверх"/);
  assert.match(read("en/index.html"), /aria-label="Back to top"/);
});

test("arrow icon is hidden from assistive tech", () => {
  for (const p of pages) assert.match(readFileSync(p, "utf8"), /<svg[^>]+aria-hidden="true"[^>]+focusable="false"/);
});

test("css: round fixed button, hidden by default, focus ring, safe-area, no layout shift, print hidden", () => {
  const css = read("assets/css/totop.css");
  assert.match(css, /\.to-top\{position:fixed;/);
  assert.match(css, /border-radius:50%/);
  assert.match(css, /opacity:0;pointer-events:none/);
  assert.match(css, /\.to-top\.show,\.to-top:focus-visible\{opacity:1;pointer-events:auto/);
  assert.match(css, /\.to-top:focus-visible\{outline:/);
  assert.match(css, /env\(safe-area-inset-bottom/);
  assert.match(css, /@media print\{\.to-top\{display:none\}\}/);
  assert.match(css, /width:44px;height:44px/);
});

test("js: variant A (scroll up or page end, never while reading down), smooth scroll honours prefers-reduced-motion, passive listener", () => {
  const js = read("assets/js/totop.js");
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /behavior: reduce\.matches \? "auto" : "smooth"/);
  assert.match(js, /y > window\.innerHeight/);
  assert.match(js, /past && \(up >= UP_SHOW \|\| nearEnd\)/);
  assert.match(js, /if \(dy < 0\) up \+= -dy; else if \(dy > 0\) up = 0;/);
  assert.match(js, /passive: true/);
  assert.ok(!/innerHTML|eval\(|document\.write/.test(js));
});

test("header is opaque so the big logo does not show through the mobile menu", () => {
  const css = read("assets/css/site.css");
  const rule = css.match(/header\.top\{[^}]*\}/)[0];
  assert.match(rule, /background:var\(--graphite\)/);
  assert.ok(!/rgba\(/.test(rule), "header background must not be translucent");
});
