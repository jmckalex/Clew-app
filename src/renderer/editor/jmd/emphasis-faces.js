// Clew — an Obsidian-style note app built on the jmarkdown engine.
// Copyright © 2026 J. McKenzie Alexander <jmckalex@gmail.com> · https://jmckalex.org
//
// This file is part of Clew, free software released under the GNU General
// Public License, version 3 or later. Clew is distributed in the hope that it
// will be useful, but WITHOUT ANY WARRANTY. See LICENSE at the repository
// root, or <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: GPL-3.0-or-later

// The dialect's two double-delimiter faces, painted by the delimiter.
// lang-markdown parses `**x**` and `__x__` alike — one node, StrongEmphasis,
// one tag, tags.strong, one class, theme.js's `cmt-strong` — but to the
// engine `**x**` is INTENSE (span.intense, small capitals) and `__x__` an
// UNDERLINE (span.underline). Drawn by the tag, every `__x__` in source mode,
// and in live edit once the cursor was in it, took the intense face (the
// owner's report, 2026-12-06: an underlined phrase turned to bold capitals
// when clicked into).
//
// So under the dialect the face is this plugin's: `jmd-intense` over an
// intense node (the whole node, as cmt-strong drew it) and `jmd-underline`
// over an underline's TEXT — between its marks, and on a later line of a
// quote or a list from after the line's `>`s and indentation, which the
// engine never underlines. The editor carries `cm-jmd-dialect`, under which
// cmt-strong draws nothing (styles/editor.css), so the two nest freely:
// `**__x__**` is both, as the engine draws it. Under `normalSyntax` both
// forms are strong, and none of this is installed (markdown-config.js).
import { ViewPlugin, Decoration, EditorView } from '@codemirror/view';
import { syntaxTree } from '@codemirror/language';

const INTENSE = Decoration.mark({ class: 'jmd-intense' });
const UNDERLINE = Decoration.mark({ class: 'jmd-underline' });

/** A later line's lead-in: indentation and a quote's `>`s. */
const LEAD = /^[ \t]*(?:>[ \t]?)*[ \t]*/;

/**
 * The faces of the StrongEmphasis nodes over [from, to): `{face, from, to}`
 * in document order — one range for an intense node, one per line for an
 * underline's text. Pure but for the tree it reads, so the tests ask it.
 *
 * @param {import('@codemirror/state').EditorState} state
 * @param {number} [from]
 * @param {number} [to]
 * @returns {{ face: 'intense' | 'underline', from: number, to: number }[]}
 */
export function emphasisFaces(state, from = 0, to = state.doc.length) {
	const { doc } = state;
	const out = [];
	syntaxTree(state).iterate({
		from, to,
		enter(node) {
			if (node.name !== 'StrongEmphasis') return;
			if (doc.sliceString(node.from, node.from + 1) === '*') {
				out.push({ face: 'intense', from: node.from, to: node.to });
				return;
			}
			const marks = node.node.getChildren('EmphasisMark');
			const start = marks.length ? marks[0].to : node.from;
			const end = marks.length > 1 ? marks[marks.length - 1].from : node.to;
			for (let pos = start; pos < end;) {
				const line = doc.lineAt(pos);
				const a = pos === line.from ? pos + LEAD.exec(line.text)[0].length : pos;
				const b = Math.min(line.to, end);
				if (b > a) out.push({ face: 'underline', from: a, to: b });
				pos = line.to + 1;
			}
		},
	});
	return out;
}

function build(view) {
	const { visibleRanges } = view;
	if (!visibleRanges.length) return Decoration.none;
	const from = visibleRanges[0].from;
	const to = visibleRanges[visibleRanges.length - 1].to;
	return Decoration.set(emphasisFaces(view.state, from, to)
		.map((r) => (r.face === 'intense' ? INTENSE : UNDERLINE).range(r.from, r.to)), true);
}

/** The faces, kept for the visible text; rebuilt as the parse goes on too. */
const faces = ViewPlugin.fromClass(class {
	constructor(view) { this.decorations = build(view); }
	update(update) {
		if (update.docChanged || update.viewportChanged
			|| syntaxTree(update.state) !== syntaxTree(update.startState)) this.decorations = build(update.view);
	}
}, { decorations: (plugin) => plugin.decorations });

/** The dialect's emphasis faces: the plugin and the editor's `cm-jmd-dialect`. */
export const jmdEmphasisFaces = [
	faces,
	EditorView.editorAttributes.of({ class: 'cm-jmd-dialect' }),
];
