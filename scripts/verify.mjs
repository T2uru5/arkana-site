// Local gate before every push: link check, then node:test. No dependencies, no cache (--fresh is accepted for symmetry).
import { readFileSync, readdirSync, statSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const steps = [];
function walk(d, out = []) {
  for (const n of readdirSync(d)) {
    if (n === ".git" || n === "node_modules" || n === ".verify") continue;
    const p = join(d, n); statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
function timed(name, fn) {
  const t = Date.now(); let ok = true, info = "";
  try { info = fn() || ""; } catch (e) { ok = false; info = String(e.message || e); }
  steps.push({ name, ok, info, ms: Date.now() - t });
}

timed("links", () => {
  const pages = walk(root).filter((p) => p.endsWith(".html"));
  const ids = new Map();
  for (const p of pages) ids.set(p, new Set([...readFileSync(p, "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  const bad = [];
  for (const p of pages) {
    const html = readFileSync(p, "utf8");
    for (const m of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
      const u = m[1];
      if (!u || /^(https?:|mailto:|tel:|\/\/|data:)/i.test(u)) continue;
      const [path, hash] = u.split("#");
      let target = path ? resolve(dirname(p), path) : p;
      if (path && existsSync(target) && statSync(target).isDirectory()) target = join(target, "index.html");
      if (!existsSync(target)) { bad.push(`${relative(root, p)}: ${u} (file missing)`); continue; }
      if (hash && target.endsWith(".html") && !ids.get(target)?.has(hash)) bad.push(`${relative(root, p)}: ${u} (anchor missing)`);
    }
  }
  if (bad.length) throw new Error(bad.join("; "));
  return `${pages.length} pages`;
});

timed("test", () => {
  const r = spawnSync(process.execPath, ["--test"], { cwd: root, encoding: "utf8", env: { ...process.env } });
  const out = r.stdout + r.stderr;
  const num = (k) => (out.match(new RegExp(`# ${k} (\\d+)`)) || [])[1] ?? "?";
  const info = `pass ${num("pass")}, fail ${num("fail")}`;
  if (r.status !== 0) throw new Error(info + "\n" + out.split("\n").filter((l) => /not ok|error:|✖/.test(l)).slice(0, 8).join("\n"));
  return info;
});

const ok = steps.every((s) => s.ok);
const lines = steps.map((s) => `- ${s.name}: ${s.ok ? "OK" : "FAIL"} (${s.info}; ${s.ms} ms)`);
mkdirSync(join(root, ".verify"), { recursive: true });
writeFileSync(join(root, ".verify", "summary.md"), `# verify\n${lines.join("\n")}\n\nRESULT: ${ok ? "OK" : "FAIL"}\n`);
console.log(lines.join("\n") + `\nRESULT: ${ok ? "OK" : "FAIL"}`);
process.exit(ok ? 0 : 1);
