import { execFileSync } from "node:child_process";
import fs from "node:fs";
const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
const patterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{30,}/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bAIza[A-Za-z0-9_-]{30,}/,
];
const findings = [];
for (const path of files) {
  if (/\.(png|jpe?g|woff2?)$/i.test(path)) continue;
  const content = fs.readFileSync(path, "utf8");
  if (patterns.some((p) => p.test(content))) findings.push(path);
  if (/(^|\/)\.env(\.|$)/.test(path) && !path.endsWith(".env.example"))
    findings.push(path);
}
if (findings.length) {
  console.error(
    "Potential secrets or environment files found in:",
    [...new Set(findings)].join(", "),
  );
  process.exit(1);
}
console.log(
  `Secret-pattern scan passed for ${files.length} candidate files. This is a heuristic scan, not a guarantee.`,
);
