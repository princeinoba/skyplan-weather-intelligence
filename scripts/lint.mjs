import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const scanRoots = ["api", "scripts", "src", "tests"];
const jsFiles = [];
const textFiles = [];

async function walk(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (["dist", "node_modules", ".git", ".vercel"].includes(entry.name)) continue;
    const full = join(path, entry.name);
    if (entry.isDirectory()) await walk(full);
    else {
      const extension = extname(entry.name);
      if ([".js", ".mjs"].includes(extension)) jsFiles.push(full);
      if ([".js", ".mjs", ".json", ".md", ".css", ".html", ".webmanifest", ".txt"].includes(extension) || entry.name.startsWith(".env")) textFiles.push(full);
    }
  }
}
for (const directory of scanRoots) await walk(join(root, directory));
for (const file of ["package.json", "package-lock.json", "vercel.json", ".env.example", "README.md", "AGENTS.md", "SECURITY.md", "NOTICE.md", "DEPLOYMENT.md"]) textFiles.push(join(root, file));

const errors = [];
for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) errors.push(`${relative(root, file)}: ${result.stderr.trim()}`);
}

for (const file of ["package.json", "package-lock.json", "vercel.json", "src/static/site.webmanifest"]) {
  try { JSON.parse(await readFile(join(root, file), "utf8")); }
  catch (error) { errors.push(`${file}: invalid JSON (${error.message})`); }
}

const packageJSON = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
if (Object.keys(packageJSON.dependencies || {}).length || Object.keys(packageJSON.devDependencies || {}).length) errors.push("package.json: external dependencies are not allowed in the clean-room release");
if (packageJSON.engines?.node !== "24.x") errors.push("package.json: Node engine must be 24.x");

const deployableFiles = textFiles.filter(file => !file.includes("docs/") && !file.endsWith("NOTICE.md") && !file.endsWith("README.md") && !file.endsWith("DEPLOYMENT.md") && !file.endsWith("AGENTS.md") && !file.endsWith("SECURITY.md"));
const historicalKeyPattern = new RegExp(["8364edf40a", "aaa47bca43e4", "b4901faf72"].join(""), "i");
const openWeatherHostPattern = new RegExp(["api", "openweathermap", "org"].join("\\."), "i");
const legacyRuntimePattern = new RegExp(["mysql" + "2", "express" + "-handlebars", "bootstrap" + "\\.min", "fontawesome" + "\\.com", "code" + "\\.jquery\\.com"].join("|"), "i");
const prohibited = [
  [historicalKeyPattern, "historical exposed OpenWeather key"],
  [openWeatherHostPattern, "direct OpenWeather browser/provider endpoint"],
  [/NEXT_PUBLIC_[A-Z0-9_]*(KEY|TOKEN|SECRET)/, "browser-prefixed secret"],
  [/localStorage\.clear\s*\(/, "whole-origin localStorage.clear"],
  [/\beval\s*\(/, "eval"],
  [/new\s+Function\s*\(/, "new Function"],
  [legacyRuntimePattern, "legacy runtime or browser dependency"]
];
for (const file of deployableFiles) {
  const text = await readFile(file, "utf8");
  for (const [pattern, label] of prohibited) if (pattern.test(text)) errors.push(`${relative(root, file)}: contains ${label}`);
}

for (const file of ["src/templates/pages.mjs", "src/templates/layout.mjs", "src/templates/helpers.mjs"]) {
  const text = await readFile(join(root, file), "utf8");
  if (/\son[a-z]+\s*=\s*["']/i.test(text)) errors.push(`${file}: inline event handler detected`);
  if (/\sstyle\s*=\s*["']/i.test(text)) errors.push(`${file}: inline style attribute detected`);
  if (/<script[^>]+src=["']https?:/i.test(text)) errors.push(`${file}: external browser script detected`);
  if (/<link[^>]+href=["']https?:/i.test(text)) errors.push(`${file}: external stylesheet/font detected`);
  if (/<img[^>]+src=["']https?:/i.test(text)) errors.push(`${file}: external browser image detected`);
}

const envText = await readFile(join(root, ".env.example"), "utf8");
if (/AI_GATEWAY_API_KEY=\S+/.test(envText)) errors.push(".env.example: AI key value must remain empty");

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`${jsFiles.length} JavaScript files passed syntax checks.`);
console.log(`${new Set(textFiles.map(file => relative(root, file))).size} source and configuration files passed policy checks.`);
