import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const out = join(root, "dist");
const routes = ["/", "/planner/", "/saved/", "/data-sources/", "/about/", "/privacy/", "/offline/", "/404/"];
const errors = [];
let assertions = 0;
const assert = (condition, message) => { assertions += 1; if (!condition) errors.push(message); };
const fileFor = path => path === "/" ? join(out, "index.html") : join(out, path.replace(/^\//, ""), "index.html");
const exists = async path => { try { return (await stat(path)).isFile(); } catch { return false; } };

const titles = new Set(); const descriptions = new Set();
for (const route of routes) {
  const file = fileFor(route); assert(await exists(file), `${route}: missing HTML`); if (!(await exists(file))) continue;
  const html = await readFile(file, "utf8");
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1] || "";
  const description = html.match(/<meta name="description" content="([^"]*)">/)?.[1] || "";
  const robots = html.match(/<meta name="robots" content="([^"]*)">/)?.[1] || "";
  assert(title.length >= 12, `${route}: missing/short title`);
  assert(!titles.has(title), `${route}: duplicate title`); titles.add(title);
  assert(description.length >= 40, `${route}: missing/short description`);
  assert(!descriptions.has(description), `${route}: duplicate description`); descriptions.add(description);
  assert(robots.includes("noindex"), `${route}: initial release must be noindex`);
  assert((html.match(/<main\b/g) || []).length === 1, `${route}: expected one main`);
  assert((html.match(/<h1\b/g) || []).length === 1, `${route}: expected one h1`);
  assert(/class="skip-link"[^>]+href="#main-content"/.test(html), `${route}: missing skip link`);
  assert(!/\son[a-z]+\s*=\s*["']/i.test(html), `${route}: inline event handler`);
  assert(!/\sstyle\s*=\s*["']/i.test(html), `${route}: inline style attribute`);
  assert(!/<script(?![^>]*type="application\/ld\+json")[^>]*>(?!\s*<\/script>)[\s\S]*?<\/script>/i.test(html), `${route}: executable inline script`);
  assert(!/<script[^>]+src="https?:/i.test(html), `${route}: external script`);
  assert(!/<link[^>]+href="https?:[^\"]+"[^>]*rel="stylesheet"/i.test(html), `${route}: external stylesheet`);
  assert(!/<img[^>]+src="https?:/i.test(html), `${route}: external image`);
  assert(!/<a\b[^>]*>\s*<\/a>/i.test(html), `${route}: empty anchor`);
  for (const match of html.matchAll(/<img\b([^>]*)>/g)) {
    const attrs = match[1];
    assert(/\balt="[^"]*"/.test(attrs), `${route}: image missing alt`);
    assert(/\bwidth="\d+"/.test(attrs) && /\bheight="\d+"/.test(attrs), `${route}: image missing dimensions`);
  }
  for (const match of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const url = match[1].split(/[?#]/)[0];
    if (url === "/") continue;
    let target;
    if (url.endsWith("/")) target = join(out, url.replace(/^\//, ""), "index.html");
    else target = join(out, url.replace(/^\//, ""));
    assert(await exists(target), `${route}: broken local reference ${url}`);
  }
  assert(!/vercel\.app/.test(html), `${route}: Preview/Production alias must not be hard-coded`);
  const historicalKey = ["8364edf40a", "aaa47bca43e4", "b4901faf72"].join("");
  assert(!html.toLowerCase().includes(historicalKey.toLowerCase()), `${route}: leaked historical key`);
}

assert(await exists(join(out, "404.html")), "missing root 404.html");
const manifest = JSON.parse(await readFile(join(out, "site.webmanifest"), "utf8"));
assert(manifest.name === "SkyPlan Weather Intelligence", "manifest name incorrect");
assert(manifest.icons?.length >= 2, "manifest icons missing");
for (const icon of manifest.icons || []) assert(await exists(join(out, icon.src.replace(/^\//, ""))), `manifest icon missing ${icon.src}`);
const sw = await readFile(join(out, "sw.js"), "utf8");
assert(!sw.includes("__CACHE_VERSION__") && !sw.includes("__PRECACHE__"), "service worker placeholders remain");
assert(sw.includes('url.pathname.startsWith("/api/")'), "service worker must exclude API routes");
assert(!/PRECACHE[^;]*\/api\//s.test(sw), "API route present in precache");
assert((await readFile(join(out, "robots.txt"), "utf8")).includes("Disallow: /"), "robots must block crawl initially");
assert((await readFile(join(out, "sitemap.xml"), "utf8")).includes("<urlset") && !(await readFile(join(out, "sitemap.xml"), "utf8")).includes("<url>"), "initial sitemap must be empty");
assert(await exists(join(out, ".well-known/security.txt")), "security.txt missing");

const vercel = JSON.parse(await readFile(join(root, "vercel.json"), "utf8"));
assert(vercel.framework === null, "Vercel framework must be Other/null");
assert(vercel.buildCommand === "npm run build", "Vercel build command mismatch");
assert(vercel.outputDirectory === "dist", "Vercel output mismatch");
const functionConfig = vercel.functions?.["api/**/*.js"] || {};
assert(!("runtime" in functionConfig), "Vercel Node functions must use the default runtime selected by package.json engines");
assert(functionConfig.maxDuration === 15 && functionConfig.memory === 1024, "Vercel Function limits mismatch");
assert(!("builds" in vercel), "legacy Vercel builds property detected");
assert(["/weather", "/weather/", "/dashboard", "/dashboard/"].every(source => vercel.redirects?.some(redirect => redirect.source === source && redirect.destination === "/" && redirect.permanent === true)), "legacy dashboard redirects must cover canonical trailing-slash hops");
const headerText = JSON.stringify(vercel.headers || []);
for (const header of ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]) assert(headerText.includes(header), `Vercel header missing ${header}`);

const files = [];
async function walk(path) { for (const entry of await readdir(path, { withFileTypes: true })) { const full = join(path, entry.name); if (entry.isDirectory()) await walk(full); else files.push(full); } }
await walk(out);
let total = 0, javascript = 0, css = 0;
for (const file of files) { const size = (await stat(file)).size; total += size; if ([".js", ".mjs"].includes(extname(file))) javascript += size; if (extname(file) === ".css") css += size; assert(!file.endsWith(".map"), `source map exposed ${relative(out, file)}`); }
assert(total <= 1_500_000, `total output ${total} exceeds budget`);
assert(javascript <= 120_000, `JavaScript ${javascript} exceeds budget`);
assert(css <= 70_000, `CSS ${css} exceeds budget`);
const allText = (await Promise.all(files.filter(file => [".html", ".js", ".mjs", ".css", ".json", ".txt", ".xml", ".webmanifest"].includes(extname(file)) || file.endsWith("security.txt")).map(file => readFile(file, "utf8")))).join("\n");
assert(!allText.includes("\r"), "generated text must use normalized LF line endings");
const forbiddenProviderHost = ["api", "openweathermap", "org"].join(".");
const forbiddenHistoricalKey = ["8364edf40a", "aaa47bca43e4", "b4901faf72"].join("");
assert(!allText.toLowerCase().includes(forbiddenProviderHost) && !allText.toLowerCase().includes(forbiddenHistoricalKey.toLowerCase()), "historical OpenWeather key/endpoint in output");
const legacyTokens = ["mysql" + "2", "express" + "-handlebars", "bootstrap" + ".min", "fontawesome" + ".com", "code" + ".jquery.com"];
assert(!legacyTokens.some(token => allText.toLowerCase().includes(token)), "legacy runtime/browser dependency in output");

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`${routes.length} canonical documents and ${files.length} generated files verified.`);
console.log(`${assertions} build assertions passed.`);
console.log(`Output bytes: ${total}; JavaScript: ${javascript}; CSS: ${css}.`);
