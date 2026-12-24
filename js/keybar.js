// The key bar: one line with the main keys of what has them now, then the global ones; a click presses one. A plain
// toast shows in its place while it lasts. It hides on phones, and hints that don't fit the line drop from the end.
//
//   const bar = keyBar({after, rows, shown, onChange});  bar.el, bar.paint(), bar.dispose()
//   after        the element it stands under
//   rows()       the keys that work now: [{spec: 'ctrl+k', bar: 'search', run, rank}], rank 0 what has the focus,
//                1 what waits for it (left out), 2 global
//   shown()      false to hide it
//   onChange(fn) calls fn when rows() may have changed otherwise than by the focus or a key; it may return an unsubscribe
import { h } from './dom.js';
import { statusLine } from './ui.js';
import { host, T } from './host.js';

// The hints for rows: [{label, keys: [{spec, run}], global}]. Binds sharing a label are one hint
// ("[ ] view"); the global ones come last.
export function barHints(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.bar || r.rank === 1) continue;
    const hint = by.get(r.bar) || by.set(r.bar, { label: r.bar, keys: [], global: r.rank === 2 }).get(r.bar);
    hint.keys.push({ spec: r.spec, run: r.run });
  }
  return [...by.values()].sort((a, b) => a.global - b.global);
}

export function keyBar({ after, rows, shown = () => true, onChange }) {
  const bar = h('footer#keybar', { 'aria-label': T('Keys') });
  after.after(bar);
  const phone = matchMedia('(max-width: 700px), (hover: none) and (pointer: coarse)');
  let msg = null, sig = null, raf = 0, gone = false;

  const key = k => h('kbd', host.kbd(k.spec));
  const press = run => e => { e.preventDefault(); run(); };
  const draw = hint => (hint.keys.length === 1
    ? h('button.kb-hint', { type: 'button', tabIndex: -1, onclick: press(hint.keys[0].run), class: hint.global && 'kb-global' }, key(hint.keys[0]), ' ', hint.label)
    : h('span.kb-hint', { class: hint.global && 'kb-global' }, hint.keys.map(k => h('button.kb-key', { type: 'button', tabIndex: -1, onclick: press(k.run) }, key(k))), ' ', hint.label));

  function paint() {
    raf = 0;
    if (gone) return;
    bar.hidden = !shown() || phone.matches;
    document.body.classList.toggle('has-keybar', !bar.hidden);
    if (bar.hidden || msg) return;
    const hints = barHints(rows());
    const now = bar.clientWidth + '|' + hints.map(x => x.label + x.keys.map(k => k.spec).join()).join('|');
    if (now === sig) return;
    sig = now;
    bar.replaceChildren(...hints.map(draw));
    // One line: drop the view's last hints, then the global ones, until it fits.
    const els = [...bar.children].reverse(), glob = el => el.classList.contains('kb-global');
    for (const el of [...els.filter(el => !glob(el)), ...els.filter(glob)]) {
      if (bar.scrollWidth <= bar.clientWidth + 1) break;
      el.remove();
    }
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(paint); };

  // What applies changes with the scopes, the focus, a pressed key (a tab, a mode) and the width.
  const off = onChange && onChange(later);
  const evs = ['focusin', 'pointerup', 'keyup'], size = new ResizeObserver(later);
  for (const ev of evs) document.addEventListener(ev, later, true);
  size.observe(bar);
  phone.addEventListener('change', later);
  // Keeps the focus where it was, so its hints stay.
  bar.addEventListener('mousedown', e => e.preventDefault());

  statusLine((text, kind, ms) => {
    if (bar.hidden || !bar.offsetParent) return null;
    const m = msg = h('span.kb-msg.' + kind, { role: kind === 'err' ? 'alert' : 'status', title: text }, text);
    bar.replaceChildren(m); sig = null;
    const close = () => { if (msg !== m) return; msg = null; paint(); };
    setTimeout(close, ms);
    return close;
  });

  paint();
  return { el: bar, paint: later, dispose() {
    gone = true;
    if (typeof off === 'function') off();
    for (const ev of evs) document.removeEventListener(ev, later, true);
    size.disconnect(); phone.removeEventListener('change', later); cancelAnimationFrame(raf);
    statusLine(null); bar.remove(); document.body.classList.remove('has-keybar');
  } };
}
