// Usage: node run.mjs            -> runs every experiment
//        node run.mjs e2         -> runs one experiment
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { readdirSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, "experiments");
const outDir = path.join(root, ".build");
mkdirSync(outDir, { recursive: true });

const only = process.argv[2];
const files = readdirSync(src)
  .filter((f) => /^e\d+b?\.jsx$/.test(f))
  .sort(
    (a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)) || a.localeCompare(b),
  )
  .filter((f) => !only || f.startsWith(only + "."));

for (const f of files) {
  const outfile = path.join(outDir, f.replace(".jsx", ".cjs"));
  await build({
    entryPoints: [path.join(src, f)],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    logLevel: "error",
    external: [
      "react",
      "react-dom",
      "react-dom/*",
      "react/*",
      "jsdom",
      "react-error-boundary",
      "@tanstack/react-query",
    ],
    jsx: "transform",
  });
  console.log(`\n==================== ${f} ====================`);
  const r = spawnSync(process.execPath, [outfile], {
    stdio: "inherit",
    cwd: root,
    timeout: 120000,
  });
  if (r.error) {
    console.error(`Failed to run ${f}:`, r.error);
    process.exitCode = 1;
  } else if (r.status !== 0) {
    console.error(`Experiment ${f} failed with exit code ${r.status}`);
    process.exitCode = r.status ?? 1;
  }
}
