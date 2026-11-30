// The text after a quote inside a paragraph, in source mode and live edit
// (jmd/joined-quotes.js; the owner's report 2026-11-30: drawn in the quote's
// colour there, as the paragraph in reading view), over Joined.md
// (`node smoke/make-joined-quote-vault.mjs <dir>`). Each mode logs the
// computed colour of a word on each line:
//   `smoke-jq: <mode> prose=… quote=… after-quote=… callout-body=…
//   after-callout=… after-quote-as-prose=true after-callout-as-prose=true`
// Before (dev.28's packaged app, measured): both `…-as-prose=false`, the
// lines after the quote and the callout in the quote's colour in both modes.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { workspaceStore } = window.__clew;
const log = (s) => console.log('smoke-jq: ' + s);
workspaceStore.setSidebar('left', { open: false });
workspaceStore.setSidebar('right', { open: false });

/** The computed colour of the text holding `word` on the line whose words start `start`. */
const colourOf = (start, word) => {
	const line = [...document.querySelectorAll('.cm-editor .cm-line')]
		.find((l) => l.textContent.replace(/^[\s>]*(?:\[![\w-]+\]\s*)?/, '').startsWith(start));
	if (!line) return 'no-line';
	const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		if (n.data.includes(word)) return getComputedStyle(n.parentElement).color;
	}
	return 'no-word';
};

const measure = (mode) => {
	const c = {
		prose: colourOf('A plain paragraph', 'plain'),
		quote: colourOf('a quoted line', 'quoted'),
		'after-quote': colourOf('After the quote', 'After'),
		'callout-body': colourOf('its body text', 'body'),
		'after-callout': colourOf('After the callout', 'After'),
	};
	log(`${mode} ${Object.entries(c).map(([k, v]) => `${k}=${v.replace(/ /g, '')}`).join(' ')}`
		+ ` after-quote-as-prose=${c['after-quote'] === c.prose} after-callout-as-prose=${c['after-callout'] === c.prose}`
		+ ` quote-differs=${c.quote !== c.prose}`);
};

try {
	const tab = workspaceStore.openNote('Joined.md', { newTab: true, defaultMode: 'source' });
	workspaceStore.setTabMode(tab.id, 'source');
	await sleep(2500);
	measure('source');
	workspaceStore.setTabMode(tab.id, 'live');
	await sleep(2500);
	measure('live');
	log('done');
} catch (err) { log('ERROR ' + err.stack); }
