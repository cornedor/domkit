// Dialogs and messages: toast, modal, pick (fuzzy list picker), prompt, confirm, chip.
import { h, clear, pointerMoved } from './dom.js';
import { icon } from './icons.js';
import { fuzzy } from './fuzzy.js';
import { host, T } from './host.js';

// toast('Moved', {kind:'ok'|'err'|'info', action:{label, run}, ms})
// The last toasts, oldest first.
const LOG_MAX = 100;
export const messages = [];
// A plain message (text, no action) goes to the key bar when it shows (keybar.js): line(msg, kind, ms) → close, or null.
let line = null;
export const statusLine = fn => { line = fn; };

export function toast(msg, { kind = 'info', action, ms } = {}) {
  if (typeof msg === 'string' && msg && (!messages.length || messages[messages.length - 1].text !== msg)) {
    messages.push({ at: new Date(), text: msg, err: kind === 'err' });
    if (messages.length > LOG_MAX) messages.shift();
  }
  const inLine = line && typeof msg === 'string' && !action && line(msg, kind, ms || (kind === 'err' ? 6000 : 2800));
  if (inLine) return inLine;
  const box = document.getElementById('toasts') || document.body.appendChild(h('div#toasts'));
  const t = h('div.toast.' + kind, { role: kind === 'err' ? 'alert' : 'status' }, h('span', msg),
    action && h('button.btn.link', { onclick: () => { action.run(); close(); } }, action.label));
  const close = () => { t.remove(); };
  box.append(t);
  setTimeout(close, ms || (kind === 'err' ? 6000 : action ? 6000 : 2800));
  return close;
}
export const errToast = e => toast(e && e.message ? e.message : String(e), { kind: 'err' });

// modal(node, {title, wide, onClose}) → {close, el}. Esc closes; focus returns.
export function modal(content, { title, wide = false, onClose, className = '' } = {}) {
  const returnTo = document.activeElement; // per modal: a picker opened inside a modal returns to it
  const back = h('div.overlay', { onmousedown: e => { if (e.target === back) { e.preventDefault(); close(); } } }); // or the click takes the focus given back
  const box = h('div.modal' + (wide ? '.wide' : '') + (className ? '.' + className : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '', tabIndex: -1 }, // a click on its text keeps focus, and so tab, in it
    title && h('div.modal-title', title), content);
  back.append(box);
  document.body.append(back);
  const k = host.scope('modal', { modal: true, el: back });
  k.bind('Escape', () => close(), 'close', { input: true, hidden: true });
  let closed = false;
  function close(val) {
    if (closed) return; closed = true;
    k.dispose(); back.remove();
    if (returnTo && returnTo.isConnected && returnTo.focus) returnTo.focus();
    if (onClose) onClose(val);
  }
  const controls = () => [...box.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter(x => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length);
  // Keep Tab inside the dialog; a modal above this one leaves the trap to it.
  back.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.defaultPrevented) return;
    const items = controls();
    if (!items.length) { e.preventDefault(); return; }
    const a = document.activeElement, i = items.indexOf(a);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); items[items.length - 1].focus(); }
    else if (!e.shiftKey && (i < 0 || i === items.length - 1)) { e.preventDefault(); items[0].focus(); }
  });
  const all = controls();
  (all.find(x => x.hasAttribute('autofocus') || x.autofocus) || all.find(x => x.matches('input,textarea,select,button')) || box).focus();
  return { close, el: box, scope: k };
}

// pick({title, items, label(item), detail?(item), render?(item, match)→node, multi, selected, placeholder, create?, query?, current?})
// → Promise<item | item[] | null>. Type to filter, ↑/↓ or ctrl+n/p, Enter picks, Esc cancels. `query` starts the filter
// typed, `current` puts the cursor on that item.
// With `multi`, space (nothing typed), Tab (clears what was typed, for the next one) or a click ticks a row; Enter or
// the foot's Apply button takes the ticks. `enterPicks` makes Enter pick the row under the cursor alone until one is ticked,
// and a click outside a row's box picks that row alone at once.
// `first: q => item | null` puts that item at the top for what is typed (a name typed in full).
// With `create: q => item` and no match, Enter on typed text creates an item.
// With `search: async q => items` the list is also fed by the server (debounced).
// With `star: {on: item → bool, toggle: async item}` each row has a star button, and ctrl+s stars the row under the
// cursor; neither picks.
// `onMove(item)` runs as the cursor lands on another item, to preview it.
// `key: item => id` tells items apart when `search` or `items` makes new objects for the same thing; else it is the item.
// `items` may be a Promise: the picker opens at once, says Loading… and fills in (typing filters,
// an Enter pressed meanwhile picks once the list is there).
export function pick(o) {
  return new Promise(resolve => {
    const label = o.label || (x => String(x));
    let loading = !!(o.items && typeof o.items.then === 'function'), status = '', enterLater = false, ticked = false;
    let items = loading ? [] : o.items || [], shown = [], sel = 0, q = o.query || '';
    const id = o.key || (it => it), at = it => (it == null ? -1 : items.findIndex(x => id(x) === id(it)));
    const chosen = new Map((o.selected || []).map(it => [id(it), it])), flip = it => { if (!chosen.delete(id(it))) chosen.set(id(it), it); ticked = true; };
    if (!o.query) sel = Math.max(0, at(o.current));
    const input = h('input.pick-input', { type: 'text', value: q, placeholder: o.placeholder || T('Filter…'), autofocus: true, spellcheck: false, autocomplete: 'off' });
    const list = h('div.pick-list', { role: 'listbox', onmousedown: e => e.preventDefault() }); // typing goes on after a click
    let done = false;
    const finish = v => { if (done) return; done = true; m.close(); resolve(v); };
    const render = () => {
      const rows = [];
      for (const it of items) {
        const m = q ? fuzzy(q, label(it) + (o.detail ? ' ' + o.detail(it) : '')) : { score: 0, idx: [] };
        if (m) rows.push({ it, s: m.score, m });
      }
      if (q) rows.sort((a, b) => b.s - a.s);
      const top = q && o.first && o.first(q);
      if (top) { const i = rows.findIndex(r => r.it === top || label(r.it) === label(top)); if (i >= 0) rows.splice(i, 1); rows.unshift({ it: top, s: 0, m: { score: 0, idx: [] } }); }
      shown = rows.map(r => r.it);
      if (sel >= shown.length) sel = Math.max(0, shown.length - 1);
      clear(list);
      const frag = document.createDocumentFragment();
      rows.slice(0, 200).forEach((r, i) => {
        const row = h('div.pick-row' + (i === sel ? '.sel' : ''), { role: 'option', dataset: { i }, onmousemove: e => { if (pointerMoved(e) && sel !== i) { sel = i; mark(); } }, onclick: e => (o.multi && o.enterPicks && !e.target.closest('.check') ? finish([r.it]) : choose(i)) },
          o.multi && h('span.check', icon(chosen.has(id(r.it)) ? 'square-check' : 'square')),
          o.render ? o.render(r.it, r.m) : h('span.pick-label', label(r.it)),
          o.detail && !o.render && h('span.pick-detail', o.detail(r.it)),
          o.star && h('button.pick-star' + (o.star.on(r.it) ? '.on' : ''), { type: 'button', tabindex: -1, title: o.star.on(r.it) ? T('Unstar') : T('Star'), 'aria-label': o.star.on(r.it) ? T('Unstar') : T('Star'),
            onclick: e => { e.stopPropagation(); star(r.it); } }, icon('star', o.star.on(r.it))));
        frag.append(row);
      });
      if (!rows.length) list.append(h('div.pick-empty', loading ? T('Loading…') : status || (o.create && q ? T('Enter creates “%s”', q) : (o.empty || T('No matches')))));
      list.append(frag);
      scrollSel();
    };
    const mark = () => { list.querySelectorAll('.pick-row').forEach((r, i) => r.classList.toggle('sel', i === sel)); scrollSel(); tell(); };
    let told; // the item onMove was last told of
    const tell = () => { const it = shown[sel]; if (it === undefined || told !== undefined && id(it) === id(told)) return; told = it; if (o.onMove) o.onMove(it); };
    const scrollSel = () => { const r = list.children[sel]; if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }); };
    async function star(it) { if (it !== undefined) { await o.star.toggle(it); render(); } }
    function choose(i) {
      const it = shown[i];
      if (it === undefined) { if (o.create && q) return finish(o.multi ? [...chosen.values(), o.create(q)] : o.create(q)); return; }
      if (o.multi) { flip(it); render(); return; }
      finish(it);
    }
    input.addEventListener('input', () => { q = input.value; sel = 0; render(); tell(); if (o.search) remote(q); });
    let rt = 0;
    const remote = q => { clearTimeout(rt); rt = setTimeout(async () => { try { const r = await o.search(q); if (input.value === q) { items = r; render(); } } catch (e) { /* keep list */ } }, 180); };
    const foot = o.multi && h('div.pick-foot.row', h('span', o.enterPicks ? T('space / tab / box ticks · click picks · enter applies') : T('space / tab / click ticks · enter applies')), h('span.spacer'), h('button.btn.primary.sm', { type: 'button', onclick: () => { ticked = true; enter(); } }, T('Apply'), host.keyHint('Enter')));
    const m = modal(h('div.pick', o.title && h('div.pick-title', o.title), input, list, foot), { className: 'pick-modal', onClose: () => finish(null) });
    const move = d => { if (!shown.length) return; sel = (sel + d + Math.min(shown.length, 200)) % Math.min(shown.length, 200); mark(); };
    // Tab on typed text without a match ticks it as a new item (create) instead of finishing.
    const tick = () => {
      let it = shown[sel];
      if (it === undefined) { if (!o.create || !q) return; it = o.create(q); if (at(it) < 0) items = [...items, it]; }
      flip(it);
      if (q) input.value = q = '';
      render(); sel = Math.max(0, shown.findIndex(x => id(x) === id(it))); mark();
    };
    if (o.multi) m.scope.bind('Tab', tick, '', { input: true, hidden: true });
    m.scope.bind(o.multi ? ['ArrowDown', 'ctrl+n'] : ['ArrowDown', 'ctrl+n', 'Tab'], () => move(1), '', { input: true, hidden: true });
    m.scope.bind(['ArrowUp', 'ctrl+p', 'shift+Tab'], () => move(-1), '', { input: true, hidden: true });
    const enter = () => { if (loading) { enterLater = true; return; } if (o.multi && o.enterPicks && !ticked) { if (shown[sel] !== undefined) finish([shown[sel]]); else if (o.create && q) finish([o.create(q)]); } else if (o.multi) finish(o.create && q && !shown.length ? [...chosen.values(), o.create(q)] : [...chosen.values()]); else choose(sel); };
    m.scope.bind('Enter', enter, '', { input: true, hidden: true });
    if (o.star) m.scope.bind('mod+s', () => star(shown[sel]), '', { input: true, hidden: true });
    if (o.multi) m.scope.bind('ctrl+Space', () => choose(sel), '', { input: true, hidden: true });
    if (o.multi) input.addEventListener('keydown', e => { if (e.key === ' ' && !q) { e.preventDefault(); choose(sel); } });
    render(); told = shown[sel];
    if (q) input.setSelectionRange(q.length, q.length);
    if (o.search) remote(q);
    if (loading) o.items.then(r => { items = r || []; if (o.current != null && !q) sel = Math.max(0, at(o.current)); }, e => { status = e && e.message ? e.message : String(e); })
      .finally(() => { loading = false; if (done) return; render(); if (enterLater && (shown.length || o.create && q)) enter(); });
  });
}

// prompt({title, value, placeholder, multiline}) → Promise<string|null>
export function prompt({ title, value = '', placeholder = '', multiline = false, ok = T('OK') } = {}) {
  return new Promise(resolve => {
    const f = multiline ? h('textarea.input', { rows: 6, value, placeholder, autofocus: true }) : h('input.input', { type: 'text', value, placeholder, autofocus: true });
    let v = null;
    const m = modal(h('form.prompt', { onsubmit: e => { e.preventDefault(); v = f.value; m.close(); } }, f,
      h('div.row.end', h('button.btn', { type: 'button', onclick: () => m.close() }, T('Cancel'), host.keyHint('Escape')), h('button.btn.primary', { type: 'submit' }, ok, host.keyHint(multiline ? 'mod+Enter' : 'Enter')))), { title, onClose: () => resolve(v) });
    m.scope.bind('mod+Enter', () => { v = f.value; m.close(); }, '', { input: true, hidden: true });
    f.select && f.select();
  });
}
export function confirm({ title, text = '', ok = T('OK'), danger = false } = {}) {
  return new Promise(resolve => {
    let v = false;
    const b = h('button.btn.' + (danger ? 'danger' : 'primary'), { autofocus: true, onclick: () => { v = true; m.close(); } }, ok, host.keyHint('y'));
    const m = modal(h('div', h('p', text), h('div.row.end', h('button.btn', { onclick: () => m.close() }, T('Cancel'), host.keyHint('n')), b)), { title, onClose: () => resolve(v) });
    m.scope.bind('y', () => { v = true; m.close(); }, '', { hidden: true });
    m.scope.bind('n', () => m.close(), '', { hidden: true });
  });
}

export const chip = (text, cls = '') => h('span.chip' + (cls ? '.' + cls : ''), text);
