// A vault for folder-icons-scenario.js: `node smoke/make-folder-icons-vault.mjs <dir>`.
// Folders named as Material Icon Theme names folders — src, docs, test,
// images, Attachments (capitalised as a vault has it), META-INF (a key the
// theme writes in capitals), jinja (an icon with a light variant) — and
// Plain, which the theme does not name (the control: the plain folder). Each
// holds one note, so it can be opened. Generic words only. The directory
// must not exist yet.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: make-folder-icons-vault.mjs <dir>'); process.exit(1); }
if (existsSync(dir)) { console.error(`${dir} exists already`); process.exit(1); }
const FOLDERS =['Attachments', 'META-INF', 'Plain', 'docs', 'images', 'jinja', 'src', 'test'];
for (const folder of FOLDERS) {
	mkdirSync(join(dir, folder), { recursive: true });
	writeFileSync(join(dir, folder, 'Note.md'), 'A note.\n');
}
writeFileSync(join(dir, 'Top.md'), 'The top note.\n');
console.log(dir);
