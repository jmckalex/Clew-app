// Every page of Settings as this host draws it (components/views/
// clew-settings-view.js), for a before/after diff of a change that must leave
// a host's settings as they were — the iPad items of 2026-12-02 (the Spelling
// hint by the host, the pages the host has) changed shared code the Mac also
// runs. Any vault; a fresh profile. Logs, for each page in the sidebar's order:
//   `smoke-settings: page <id> title=… intro=…`
//   `smoke-settings: <id> heading …` / `<id> row …` / `<id> hint …` — each
//   section heading, row label and hint, in the page's order;
// then `smoke-settings: pages [<id>, …]` and `smoke-settings: done`. Diff two
// runs' lines (`grep smoke-settings:`): no difference means the host's
// settings are unchanged, word for word.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { actions } = window.__clew;
const log = (s) => console.log('smoke-settings: ' + s);
const until = async (test, ms = 8000) => {
	for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (test()) return true;
	return false;
};
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
try {
	actions.openSettings();
	await until(() => document.querySelector('.settings-view .settings-nav-item'));
	await sleep(600);
	const ids = [...document.querySelectorAll('.settings-view .settings-nav-item')].map((i) => i.dataset.page);
	for (const id of ids) {
		actions.openSettings(id);
		await until(() => document.querySelector(`.settings-view .settings-nav-item.is-active[data-page="${CSS.escape(id)}"]`));
		await sleep(250);
		const page = [...document.querySelectorAll('.settings-view .settings-page')].find((p) => p.offsetParent !== null);
		if (!page) { log(`page ${id} not-drawn`); continue; }
		log(`page ${id} title=${JSON.stringify(text(page.querySelector('.settings-page-title') ?? page))} intro=${JSON.stringify(page.querySelector('.settings-page-intro') ? text(page.querySelector('.settings-page-intro')) : null)}`);
		for (const el of page.querySelectorAll('.settings-section > h2, .settings-row label, .settings-hint, .hotkey-name')) {
			const kind = el.matches('h2') ? 'heading' : el.matches('.settings-hint') ? 'hint' : el.matches('.hotkey-name') ? 'hotkey' : 'row';
			log(`${id} ${kind} ${JSON.stringify(text(el))}`);
		}
	}
	log(`pages ${JSON.stringify(ids)}`);
} catch (err) { log('ERROR ' + err.stack); }
log('done');
