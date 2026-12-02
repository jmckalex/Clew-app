// Where a proof's ∎ sits in reading view and the reading-view PDF, over
// Proofs.md (`node smoke/make-proof-end-vault.mjs <dir>`): proofs ending in
// ordinary text, a list, a numbered list, display maths and a code block.
// Run with `CLEW_SMOKE_FRAME_SCRIPT=smoke/proof-end-frame.js
// CLEW_SMOKE_FRAME_MATCH=Proofs.md` for the reading view's numbers (one
// `smoke-qed-frame:` line a proof, the frame script's header says what each
// number is), and `CLEW_SMOKE_EXPORT_DIR=<abs>` for the PDF
// (`clew:export-notes-print`): `smoke-qed: printed [...]`, to be read with
// `pdftotext -bbox` — the ∎ on the line of the proof's last words, or a
// line of its own.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { workspaceStore, ipc } = window.__clew;
const log = (s) => console.log('smoke-qed: ' + s);
workspaceStore.setSidebar('left', { open: false });
workspaceStore.setSidebar('right', { open: false });
try {
	const tab = workspaceStore.openNote('Proofs.md', { newTab: true, defaultMode: 'reading' });
	workspaceStore.setTabMode(tab.id, 'reading');
	await sleep(4000);
	const result = await ipc.invoke('clew:export-notes-print', { paths: ['Proofs.md'] }).catch((err) => ({ error: String(err) }));
	log(`printed ${JSON.stringify(result?.written ?? result)}`);
	await sleep(500);
} catch (err) { log('ERROR ' + err.stack); }
