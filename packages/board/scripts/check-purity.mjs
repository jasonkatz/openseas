// Holds the board SDK to its own clock (ADR 0109 decision 3, ADR 0110): fails if any source file names a
// timer, a clock, chance, a host or a package. The one import it may make of a package is of types, from the
// puzzle engine. Run as `pnpm --filter @openseas/board lint`; the package's test runs it too.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const BANNED = [
  /\bDate\b/,
  /\bMath\.random\b/,
  /\bsetTimeout\b/,
  /\bsetInterval\b/,
  /\brequestAnimationFrame\b/,
  /\bperformance\b/,
  /\bprocess\./,
  /\bconsole\./,
  /\bfetch\(/,
  /\brequire\(/,
  /\bglobalThis\b/,
  /\bwindow\b/,
  /\blocalStorage\b/,
  // Any import of a package, but types from the puzzle engine.
  /^\s*import\s+(?!type\s[^"']*from\s+["']@openseas\/puzzle["'])[^"']*from\s+["'](?!\.)/,
  /^\s*export\s+(?!type\s[^"']*from\s+["']@openseas\/puzzle["'])[^"']*from\s+["'](?!\.)/,
];

/** Every line of the SDK's source that names what it may not, as `file:line: text`. */
export function impure(root = fileURLToPath(new URL("../src", import.meta.url))) {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith(".ts")) files.push(p);
    }
  };
  walk(root);
  const found = [];
  for (const file of files) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        const code = line.trimStart();
        if (code.startsWith("//") || code.startsWith("*") || code.startsWith("/*")) return;
        for (const re of BANNED) if (re.test(line)) found.push(`${file}:${i + 1}: ${line.trim()}`);
      });
  }
  return { files: files.length, found };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { files, found } = impure();
  for (const f of found) console.error(`names what the board SDK may not: ${f}`);
  if (found.length > 0) process.exit(1);
  console.log(`board purity check passed (${files} files)`);
}
