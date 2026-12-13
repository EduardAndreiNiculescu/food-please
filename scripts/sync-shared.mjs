// Copiază shared/*.ts în panel/src/shared și app/src/shared.
// Scoate extensia .ts din importurile relative (Metro și Vite le rezolvă fără ea).
// Rulează: node scripts/sync-shared.mjs
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'shared');
const targets = ['panel/src/shared', 'app/src/shared'].map((t) => path.join(root, t));
const header = '// GENERAT din shared/ de scripts/sync-shared.mjs. Nu edita aici: editează shared/ și rulează scriptul.\n';

const files = readdirSync(src).filter((f) => f.endsWith('.ts'));
for (const target of targets) {
  if (!existsSync(path.dirname(target))) continue;
  mkdirSync(target, { recursive: true });
  for (const f of files) {
    const code = readFileSync(path.join(src, f), 'utf8').replace(/(from\s+'\.\/[^']+)\.ts'/g, "$1'");
    writeFileSync(path.join(target, f), header + code);
  }
  console.log(`shared → ${path.relative(root, target)} (${files.length} fișiere)`);
}
