// Clew — an Obsidian-style note app built on the jmarkdown engine.
// Copyright © 2026 J. McKenzie Alexander <jmckalex@gmail.com> · https://jmckalex.org
//
// This file is part of Clew, free software released under the GNU General
// Public License, version 3 or later. Clew is distributed in the hope that it
// will be useful, but WITHOUT ANY WARRANTY. See LICENSE at the repository
// root, or <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: GPL-3.0-or-later

// The editor's faces for `**x**` and `__x__` (src/renderer/editor/jmd/
// emphasis-faces.js) held to the ENGINE: one note, built by the real
// watch-worker, and every word the editor paints intense or underlined must be
// a word the engine puts in span.intense or span.underline — and no other. The
// owner's report (2026-12-06): lang-markdown tags both forms alike, and an
// underline took the intense face once the cursor was in it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import { noteMarkdown } from '../src/renderer/editor/jmd/markdown-config.js';
import { emphasisFaces } from '../src/renderer/editor/jmd/emphasis-faces.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'clew-emphasis-faces-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const watchWorker = createRequire(import.meta.url).resolve('jmarkdown/src/watch-worker.js');
// The engine's own cheerio (its lockfile's, installed by engine-deps).
const cheerio = createRequire(watchWorker)('cheerio');

function engineHtml(note) {
	fs.mkdirSync(path.join(root, 'home'), { recursive: true });
	fs.mkdirSync(path.join(root, '.jmarkdown'), { recursive: true });
	fs.writeFileSync(path.join(root, '.jmarkdown', 'config.json'), JSON.stringify({ 'Header style': 'fenced', 'Joined quotes': true }));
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

// Each word once. Nested both ways, over the lines of a quote and of a list
// item, beside a subscript and an intense word that is not underlined.
const NOTE = `Plain words, then __alpha bravo__ and charlie.

Some **delta echo** words.

Both: **__foxtrot golf__** then hotel.

Inside out: __india **juliet** kilo__ then lima.

> mike and __november oscar
> papa quebec__ romeo.

- sierra __tango uniform
  victor whiskey__ xray
- a subscript H_2O beside __yankee__, and zulu.
`;

/** A state of `doc` with its WHOLE syntax tree (paragraph-indents.test.js#parsed). */
function parsed(doc, options = {}) {
	const made = EditorState.create({ doc, extensions: [noteMarkdown(options)] });
	ensureSyntaxTree(made, doc.length, 5000);
	const state = made.update({}).state;
	assert.equal(syntaxTree(state).length, doc.length, 'the whole note parsed');
	return state;
}

const words = (text) => new Set(text.replace(/[*_]/g, ' ').split(/[^A-Za-z]+/).filter((w) => /^[a-z]{3,}$/.test(w)));
const sorted = (set) => [...set].sort();

test('every word the editor paints intense or underlined is one the engine does, and no other', async () => {
	const $ = cheerio.load(await engineHtml(NOTE));
	const engine = { intense: new Set(), underline: new Set() };
	for (const face of ['intense', 'underline']) $(`span.${face}`).each((_, el) => { for (const w of words($(el).text())) engine[face].add(w); });
	assert.ok(engine.underline.has('papa') && engine.intense.has('juliet'), 'the engine read the note');

	const state = parsed(NOTE);
	const editor = { intense: new Set(), underline: new Set() };
	for (const r of emphasisFaces(state)) for (const w of words(state.doc.sliceString(r.from, r.to))) editor[r.face].add(w);
	assert.deepEqual(sorted(editor.underline), sorted(engine.underline));
	assert.deepEqual(sorted(editor.intense), sorted(engine.intense));
});

test('an underline is painted between its marks, and on a later line after its lead-in', () => {
	const state = parsed(NOTE);
	const texts = emphasisFaces(state).filter((r) => r.face === 'underline').map((r) => state.doc.sliceString(r.from, r.to));
	assert.deepEqual(texts, ['alpha bravo', 'foxtrot golf', 'india **juliet** kilo', 'november oscar', 'papa quebec',
		'tango uniform', 'victor whiskey', 'yankee']);
});

test('an intense node is painted whole, its marks with it, as the tag painted it', () => {
	const state = parsed(NOTE);
	const texts = emphasisFaces(state).filter((r) => r.face === 'intense').map((r) => state.doc.sliceString(r.from, r.to));
	assert.deepEqual(texts, ['**delta echo**', '**__foxtrot golf__**', '**juliet**']);
});

test('the dialect marks its editor; standard markdown (both forms bold) has none of it', () => {
	const classes = (state) => state.facet(EditorView.editorAttributes).map((a) => (typeof a === 'function' ? '' : a.class)).join(' ');
	assert.match(classes(parsed(NOTE)), /\bcm-jmd-dialect\b/);
	assert.doesNotMatch(classes(parsed(NOTE, { normalSyntax: true })), /\bcm-jmd-dialect\b/);
});
