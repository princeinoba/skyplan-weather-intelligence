import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const snapshot = async directory => {
  const entries = [];
  async function walk(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) await walk(full);
      else {
        const bytes = await readFile(full);
        entries.push({ path: relative(directory, full).replaceAll("\\", "/"), size: bytes.length, hash: createHash("sha256").update(bytes).digest("hex") });
      }
    }
  }
  await walk(directory);
  entries.sort((a, b) => a.path.localeCompare(b.path));
  return entries;
};

const temp = await mkdtemp(join(tmpdir(), "skyplan-determinism-"));
try {
  const first = join(temp, "first"); const second = join(temp, "second");
  const result1 = spawnSync(process.execPath, [join(root, "scripts/build.mjs")], { cwd: root, encoding: "utf8" });
  if (result1.status !== 0) throw new Error(result1.stderr || "first build failed");
  await cp(join(root, "dist"), first, { recursive: true });
  const result2 = spawnSync(process.execPath, [join(root, "scripts/build.mjs")], { cwd: root, encoding: "utf8" });
  if (result2.status !== 0) throw new Error(result2.stderr || "second build failed");
  await cp(join(root, "dist"), second, { recursive: true });
  const a = await snapshot(first); const b = await snapshot(second);
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    const paths = new Set([...a.map(item => item.path), ...b.map(item => item.path)]);
    const differences = [...paths].filter(path => a.find(item => item.path === path)?.hash !== b.find(item => item.path === path)?.hash);
    throw new Error(`Non-deterministic output: ${differences.join(", ")}`);
  }
  const treeHash = createHash("sha256").update(JSON.stringify(a)).digest("hex");
  const total = a.reduce((sum, item) => sum + item.size, 0);
  console.log(`Deterministic generated-tree SHA-256: ${treeHash}`);
  console.log(`${a.length} files and ${total} bytes were identical across two builds.`);
} finally { await rm(temp, { recursive: true, force: true }); }
