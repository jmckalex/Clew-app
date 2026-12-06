// `__x__` and `**x**` in source mode and live edit (jmd/emphasis-faces.js;
// the owner's report 2026-12-06: an underline, drawn right while concealed,
// turned to bold small capitals — the INTENSE face — when the cursor went
// into it). lang-markdown parses both as StrongEmphasis, one tag, one class.
// Over Faces.md (`node smoke/make-underline-vault.mjs <dir>`, then run on
// <dir>/dialect and on <dir>/normal). For each word, the face its text is
// drawn in: `caps` (small capitals) or `plain`, the font weight, and `uN` —
// how many elements from the word up to its line draw an underline (one is an
// underline; two are two lines drawn over each other):
//   `smoke-ul: source alpha=plain/400/u1 … ok=true`, then `live` (the cursor
//   on the first line, everything concealed) and `live-revealed` (the cursor
//   in each construct in turn). `gt` is the `>` starting the quote's second
//   line, which an underline running over the two lines must leave alone.
// Expected in the dialect: alpha, bravo, hotel, juliet, lima, november
// underlined and plain; delta, echo intense (caps/700) and not underlined;
// foxtrot, golf, india intense AND underlined; charlie, papa and gt neither.
// `ok` holds a mode to that; under `normalSyntax` (both forms bold) it says
// `ok=n/a` and the faces are logged as they are.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { workspaceStore, editorPool, vaultSettingsStore } = window.__clew;
const log = (s) => console.log('smoke-ul: ' + s);
workspaceStore.setSidebar('left', { open: false });
workspaceStore.setSidebar('right', { open: false });

const UNDER = ['alpha', 'bravo', 'hotel', 'juliet', 'lima', 'november'];
const INTENSE = ['delta', 'echo'];
const BOTH = ['foxtrot', 'golf', 'india'];
const NEITHER = ['charlie', 'papa'];
const WORDS = [...UNDER, ...INTENSE, ...BOTH, ...NEITHER];
const dialect = vaultSettingsStore.get('normalSyntax') !== true;

let view;
const underlines = (el) => {
	let n = 0;
	for (let e = el; e && !e.classList.contains('cm-content'); e = e.parentElement) {
		if (getComputedStyle(e).textDecorationLine.includes('underline')) n++;
		if (e.classList.contains('cm-line')) break;
	}
	return n;
};
const faceOfNode = (node) => {
	const el = node.parentElement;
	const cs = getComputedStyle(el);
	return { caps: cs.fontVariantCaps === 'small-caps', weight: Number(cs.fontWeight), u: underlines(el) };
};
const show = (f) => (f ? `${f.caps ? 'caps' : 'plain'}/${f.weight}/u${f.u}` : 'none');
/** The face of the text holding `word`. */
const faceOf = (word) => {
	const walker = document.createTreeWalker(view.contentDOM, NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode()) if (new RegExp(`\\b${word}\\b`).test(n.data)) return faceOfNode(n);
	return null;
};
/** The face of the `>` that starts the quote's second line (none where live edit hides it). */
const gtFace = () => {
	const line = [...view.contentDOM.querySelectorAll('.cm-line')].find((l) => l.textContent.includes('november'));
	if (!line) return null;
	const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.data.includes('>')) return faceOfNode(n);
	return null;
};
const expected = (word, f) => {
	if (!f) return false;
	if (UNDER.includes(word)) return !f.caps && f.weight < 700 && f.u === 1;
	if (INTENSE.includes(word)) return f.caps && f.weight === 700 && f.u === 0;
	if (BOTH.includes(word)) return f.caps && f.weight === 700 && f.u === 1;
	return !f.caps && f.weight < 700 && f.u === 0;
};
const report = (mode, faces, gt) => {
	const bad = Object.entries(faces).filter(([w, f]) => !expected(w, f)).map(([w]) => w);
	if (gt && (gt.caps || gt.u)) bad.push('gt');
	log(`${mode} ${Object.entries(faces).map(([w, f]) => `${w}=${show(f)}`).join(' ')} gt=${show(gt)}`
		+ ` ok=${dialect ? (bad.length ? `false(${bad.join(',')})` : 'true') : 'n/a'}`);
};
const measureAll = (mode) => report(mode, Object.fromEntries(WORDS.map((w) => [w, faceOf(w)])), gtFace());

try {
	log(`syntax=${dialect ? 'dialect' : 'normal'}`);
	const tab = workspaceStore.openNote('Faces.md', { newTab: true, defaultMode: 'source' });
	workspaceStore.setTabMode(tab.id, 'source');
	await sleep(2500);
	view = editorPool.get(tab.id).view;
	log(`dialect-class=${view.dom.classList.contains('cm-jmd-dialect')}`);
	measureAll('source');

	workspaceStore.setTabMode(tab.id, 'live');
	await sleep(2500);
	view = editorPool.get(tab.id).view;
	view.dispatch({ selection: { anchor: 0 } });
	await sleep(600);
	measureAll('live');

	// The cursor in each construct in turn; its own words measured while it is
	// revealed (a cursor elsewhere conceals the others again).
	const doc = view.state.doc.toString();
	const faces = {};
	let gt = null;
	for (const [at, words] of [['alpha', ['alpha', 'bravo', 'charlie']], ['delta', ['delta', 'echo']],
		['foxtrot', ['foxtrot', 'golf']], ['hotel', ['hotel', 'india', 'juliet']], ['lima', ['lima', 'november', 'papa']]]) {
		view.dispatch({ selection: { anchor: doc.indexOf(at) + 2 } });
		await sleep(600);
		for (const w of words) faces[w] = faceOf(w);
		if (at === 'lima') gt = gtFace();
	}
	report('live-revealed', faces, gt);
	log('done');
} catch (err) { log('ERROR ' + err.stack); }
