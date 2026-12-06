// Two vaults for underline-scenario.js: `node smoke/make-underline-vault.mjs <dir>`
// makes <dir>/dialect (Clew's dialect: `__x__` underline, `**x**` intense) and
// <dir>/normal (the same note under `normalSyntax: true`, where both are bold).
// Faces.md holds each form once, nested both ways, and an underline running
// over two lines of a quote. Generic words only — each word is used once, so
// the scenario can find it. The directory must not exist yet.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: make-underline-vault.mjs <dir>'); process.exit(1); }
if (existsSync(dir)) { console.error(`${dir} exists already`); process.exit(1); }

const NOTE = `Start.

A sentence with __alpha bravo__ and charlie after.

A sentence with **delta echo** in it.

Both at once: **__foxtrot golf__** then plain.

Inside out: __hotel **india** juliet__ then plain.

Before a quote, the sentence says:
> kilo and __lima mike
> november oscar__ papa.
After the quote.
`;

for (const [name, settings] of [['dialect', null], ['normal', { normalSyntax: true }]]) {
	const vault = join(dir, name);
	mkdirSync(vault, { recursive: true });
	writeFileSync(join(vault, 'Faces.md'), NOTE);
	if (settings) {
		mkdirSync(join(vault, '.clew'), { recursive: true });
		writeFileSync(join(vault, '.clew', 'vault-settings.json'), JSON.stringify(settings, null, '\t') + '\n');
	}
}
console.log(dir);
