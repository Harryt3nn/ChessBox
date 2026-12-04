// Writes legal/THIRD_PARTY_LICENSES.txt: the licence of every package bundled into the app.
// MIT / BSD / ISC all require their notice to travel with copies, and webpack strips it from the bundle.
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const appDir = path.resolve(import.meta.dirname, '..');
const out = path.join(appDir, 'legal', 'THIRD_PARTY_LICENSES.txt');

// a fixed command string: execSync goes through the shell, which finds npm.cmd on Windows
const dirs = execSync('npm ls --omit=dev --all --parseable', { cwd: appDir, encoding: 'utf8' })
  .split(/\r?\n/)
  .filter((dir) => dir && path.resolve(dir) !== appDir);

const seen = new Set();
const sections = [];
for (const dir of dirs) {
  let pkg;
  try {
    pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
  } catch {
    continue; // npm lists optional packages that weren't installed on this platform
  }
  const id = `${pkg.name}@${pkg.version}`;
  if (seen.has(id)) continue;
  seen.add(id);

  const licenceFile = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
  const text = licenceFile ? readFileSync(path.join(dir, licenceFile), 'utf8').trim() : '(no licence file in the package)';
  sections.push(`${id} · ${pkg.license ?? 'UNKNOWN'}\n${'-'.repeat(60)}\n${text}`);
}

sections.sort();
writeFileSync(out, `Third-party software bundled with ChessBox\n\n${sections.join('\n\n\n')}\n`);
console.log(`third-party licences: ${sections.length} packages → ${path.relative(appDir, out)}`);
