// Clew — an Obsidian-style note app built on the jmarkdown engine.
// Copyright © 2026 J. McKenzie Alexander <jmckalex@gmail.com> · https://jmckalex.org
//
// This file is part of Clew, free software released under the GNU General
// Public License, version 3 or later. Clew is distributed in the hope that it
// will be useful, but WITHOUT ANY WARRANTY. See LICENSE at the repository
// root, or <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: GPL-3.0-or-later

// A proof's ∎ on its own last line (the owner's "Fix the ∎", 2026-12-01):
// preview.css places the engine's `span.qed` by WHERE the engine puts it —
// inside the last paragraph when a proof ends in one (left alone), after the
// last block otherwise, after the display in a display's own paragraph. So
// the rule's selectors are held here to the real engine's HTML over proofs
// ending in each way: which marks each one positions, and that the one in a
// proof ending in ordinary text is touched by none. The layout itself is
// smoke/proof-end-scenario.js's (reading view and the PDF, measured).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'clew-proof-end-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const watchWorker = createRequire(import.meta.url).resolve('jmarkdown/src/watch-worker.js');
const cheerio = createRequire(watchWorker)('cheerio');

/** The note through the real engine (its own proofs; no Clew extension). */
function engineHtml(note) {
	fs.mkdirSync(path.join(root, 'home'), { recursive: true });
	fs.mkdirSync(path.join(root, '.jmarkdown'), { recursive: true });
	fs.writeFileSync(path.join(root, '.jmarkdown', 'config.json'), JSON.stringify({ 'Header style': 'fenced' }));
	fs.writeFileSync(path.join(root, 'Note.md'), note);
	const worker = fork(watchWorker, [], { cwd: root, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: { ...process.env, HOME: path.join(root, 'home') } });
	return new Promise((resolve, reject) => {
		worker.on('message', (msg) => {
			if (msg?.type === 'ready') worker.send({ type: 'build', file: 'Note.md', options: { to: 'html', output: 'Note.html' } });
			else if (msg?.type === 'done') { worker.kill(); resolve(fs.readFileSync(path.join(root, 'Note.html'), 'utf8')); }
			else if (msg?.type === 'error') { worker.kill(); reject(new Error(msg.message)); }
		});
		worker.on('error', reject);
	});
}

// One proof for each way a proof can end; its first word names it.
const fence = '```';
const NOTE = `@begin(proof)
Text. It ends in an ordinary paragraph.
@end(proof)

After.

@begin(proof)
List. It ends in a list:

- one
- two
@end(proof)

After.

@begin(proof)
Numbered. It ends in a numbered list:

1. one
2. two
@end(proof)

After.

@begin(proof)
Nested. It ends in a list inside a list:

- one
  - inner
@end(proof)

After.

@begin(proof)
Display. It ends in display maths:

$$
x^2 = y
$$
@end(proof)

After.

@begin(proof)
Code. It ends in a code block:

${fence}
let x = 1;
${fence}
@end(proof)

After.

@begin(proof)
Equation. It ends in a numbered equation:

@begin(equation)
a = b
@end(equation)
@end(proof)

After.
`;

/** preview.css's rules for a proof's end: [selector list, declarations]. */
const RULES = (() => {
	const css = fs.readFileSync(path.join(here, '..', 'src', 'engine', 'preview.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map(([, sel, body]) => [sel.trim(), body.trim()])
		.filter(([sel]) => /\.proof-env/.test(sel));
})();

/** The page as reading view has it once MathJax has run: a display's `$$…$$`
 *  is an `<mjx-container display="true">` (MathJax's own element). */
async function page() {
	const $ = cheerio.load(await engineHtml(NOTE));
	$('.proof-env p').each((_, p) => {
		const $p = $(p);
		const text = $p.contents().filter((_, n) => n.type === 'text').text();
		if (/^\s*\$\$[\s\S]*\$\$\s*$/.test(text)) {
			$p.contents().filter((_, n) => n.type === 'text').remove();
			$p.prepend('<mjx-container class="MathJax" jax="SVG" display="true"><svg></svg></mjx-container>');
		}
	});
	return $;
}

const caseOf = ($, el) => $(el).closest('.proof-env').text().replace(/^\s*Proof\.\s*/, '').split(/[\s.]/)[0];
/** The cases whose elements a selector list matches, in document order. */
const matched = ($, sel, what = (el) => el) => [...new Set($(sel).toArray().map((el) => caseOf($, what(el))))];
const rulesSetting = (decl) => RULES.filter(([, body]) => body.includes(decl)).map(([sel]) => sel);

test('the engine ends each proof where the rule expects its mark', async () => {
	const $ = await page();
	const where = $('.qed').toArray().map((el) => {
		const parent = $(el).parent();
		const prev = $(el).prev();
		return `${caseOf($, el)}:${parent.is('p') ? `p${prev.is('mjx-container') ? '+display' : ''}` : `after-${prev.prop('tagName').toLowerCase()}${prev.is('.equation') ? '.equation' : ''}`}`;
	});
	assert.deepEqual(where, [
		'Text:p', 'List:after-ul', 'Numbered:after-ol', 'Nested:after-ul', 'Display:p+display', 'Code:after-pre', 'Equation:after-div.equation',
	]);
});

test('the rule places every mark but a paragraph\'s, and each in a box of its proof', async () => {
	const $ = await page();
	const absolute = rulesSetting('position: absolute').join(', ');
	assert.deepEqual(matched($, absolute), ['List', 'Numbered', 'Nested', 'Display', 'Code', 'Equation'], 'positioned');
	for (const [sel, body] of RULES) {
		if (!/\.qed(:last-child)?\s*$/.test(sel.split(',').at(-1))) continue;
		assert.ok(!matched($, sel).includes('Text'), `a proof ending in text is left alone: ${sel} { ${body} }`);
	}
	// Each positioned mark's parent is a containing block the rule makes.
	const relative = rulesSetting('position: relative').join(', ');
	const holders = new Set($(relative).toArray());
	for (const el of $(absolute).toArray()) assert.ok(holders.has($(el).parent()[0]), `${caseOf($, el)}: its parent is positioned`);
});

test('a code block\'s mark sits in its padding, a numbered equation\'s on a line of its own', async () => {
	const $ = await page();
	assert.deepEqual(matched($, rulesSetting('bottom: 12px').join(', ')), ['Code']);
	assert.deepEqual(matched($, rulesSetting('position: static').join(', ')), ['Equation']);
});

test('a list\'s last item and a code block keep room for the mark', async () => {
	const $ = await page();
	const room = rulesSetting('padding-right');
	const items = room.filter((sel) => /li:last-child\s*$/.test(sel)).join(', ');
	assert.deepEqual(matched($, items), ['List', 'Numbered', 'Nested']);
	// The OUTER list's last item: the inner list is inside it, the mark beside it.
	assert.deepEqual($(items).toArray().map((li) => $(li).children().length ? 'outer-with-inner' : $(li).text().trim()), ['two', 'two', 'outer-with-inner']);
	assert.deepEqual(matched($, room.filter((sel) => /pre:has/.test(sel)).join(', ')), ['Code']);
});
