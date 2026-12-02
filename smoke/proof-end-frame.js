// proof-end-scenario.js's reading-view half: where each proof's ∎ sits
// against the proof's last line. One line per proof:
//   `smoke-qed-frame: <case> parent=<tag> on-last-line=<bool> dy=<px>
//   right=<px> into-next=<bool> over-content=<bool> clear=<px>
//   [reserved=<bool>] [over-number=<bool>] height=<px> float=… position=…`
// on-last-line: the ∎'s middle lies within the proof's lowest line of
// content (a text line, or a display's box); dy: the ∎'s bottom less that
// line's bottom; right: the proof's right edge less the ∎'s; into-next: the
// ∎ reaches into the element after the proof; over-content: it is drawn over
// text, code or maths of the proof; clear: the space between it and the end
// of the words or formula on its line; reserved (a ∎ after a list or a code
// block): the last item's, or the code block's, text area ends left of the
// ∎, so no line of it can ever run under the mark, however long;
// over-number: over an equation's number; height: the proof's.
const lowestLine = (proof, qed) => {
	let low = null;
	const keep = (r) => { if (r.width > 0 && r.height > 0 && (!low || r.bottom > low.bottom)) low = r; };
	const walker = document.createTreeWalker(proof, NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		if (qed.contains(n) || !n.data.trim() || n.parentElement.closest('mjx-container, mjx-assistive-mml')) continue;
		const range = document.createRange();
		range.selectNodeContents(n);
		for (const r of range.getClientRects()) keep(r);
	}
	for (const m of proof.querySelectorAll('mjx-container[display="true"]')) keep(m.getBoundingClientRect());
	return low;
};
/** The equation number's box, when the ∎ and it share a proof. */
const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const out = [...document.querySelectorAll('.proof-env')].map((proof) => {
	const label = proof.textContent.replace(/^\s*Proof\.\s*/, '').split(/\s+/)[0];
	const qed = proof.querySelector('.qed');
	if (!qed) return `${label} no-qed`;
	const q = qed.getBoundingClientRect();
	const p = proof.getBoundingClientRect();
	const line = lowestLine(proof, qed);
	const mid = (q.top + q.bottom) / 2;
	const next = proof.nextElementSibling?.getBoundingClientRect();
	const cs = getComputedStyle(qed);
	const number = proof.querySelector('.eqn-number')?.getBoundingClientRect();
	// What the ∎ could be drawn over: the proof's text, glyph by line, and each
	// formula as drawn (its SVG — a display's own box is the column's width).
	const drawn = [];
	const walker = document.createTreeWalker(proof, NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		if (qed.contains(n) || !n.data.trim() || n.parentElement.closest('mjx-container')) continue;
		const range = document.createRange();
		range.selectNodeContents(n);
		drawn.push(...range.getClientRects());
	}
	for (const svg of proof.querySelectorAll('mjx-container > svg')) drawn.push(svg.getBoundingClientRect());
	const under = drawn.some((r) => r.width > 0 && overlaps(r, q));
	// How far the ∎ stands from the end of the words or the formula on its line.
	const beside = drawn.filter((r) => r.width > 0 && r.top < q.bottom && q.top < r.bottom);
	const clear = beside.length ? Math.round(q.left - Math.max(...beside.map((r) => r.right))) : 'none';
	const prev = qed.parentElement === proof ? qed.previousElementSibling : null;
	const box = prev?.matches('ul, ol') ? prev.lastElementChild : prev?.matches('pre') ? prev : null;
	let reserved = '';
	if (box) {
		const bs = getComputedStyle(box);
		const textRight = box.getBoundingClientRect().right - parseFloat(bs.paddingRight) - parseFloat(bs.borderRightWidth);
		reserved = ` reserved=${textRight <= q.left + 0.5}`;
	}
	return `${label} parent=${qed.parentElement.tagName.toLowerCase()} on-last-line=${!!line && mid >= line.top && mid <= line.bottom} dy=${line ? Math.round(q.bottom - line.bottom) : 'none'} right=${Math.round(p.right - q.right)} into-next=${!!next && q.bottom > next.top + 0.5} over-content=${under} clear=${clear}${reserved}${number ? ` over-number=${overlaps(number, q)}` : ''} height=${Math.round(p.height)} float=${cs.float} position=${cs.position}`;
});
for (const line of out) console.log('smoke-qed-frame: ' + line);
