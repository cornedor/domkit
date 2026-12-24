// The keys of dialogs, for a page without shortcuts of its own (host.js: scope).
// A spec: 'Escape', 'y', 'ctrl+n', 'shift+Tab', 'ctrl+Space'; mod is ⌘ on a mac, else ctrl.
export const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');

const SIGNS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'esc', Enter: '⏎', Space: '␣', ctrl: '⌃', alt: '⌥', meta: '⌘', shift: '⇧' };
const norm = spec => spec.replace(/\bmod\+/, MAC ? 'meta+' : 'ctrl+');
// split: 'ctrl++' is ctrl and +.
const split = spec => { const i = spec.lastIndexOf('+', spec.length - 2); return i < 0 ? [spec] : [...spec.slice(0, i).split('+'), spec.slice(i + 1)]; };
export const kbd = spec => split(norm(spec)).map(k => SIGNS[k] || k).join('');

// The spec of a key event. Shift counts for named keys; on a letter or a sign it already made another one.
export function specOf(e) {
  const k = e.key === ' ' ? 'Space' : e.key;
  return (e.ctrlKey ? 'ctrl+' : '') + (e.altKey ? 'alt+' : '') + (e.metaKey ? 'meta+' : '') + (e.shiftKey && k.length > 1 ? 'shift+' : '') + k;
}
const typing = el => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

const stack = [];
// The scopes there were when a key was pressed: one it opens or uncovers does not get it too.
let pressed = null, then = [];
if (typeof addEventListener === 'function') addEventListener('keydown', e => { pressed = e; then = stack.slice(); }, true);
function handle(e) {
  const spec = specOf(e), field = typing(e.target);
  for (const s of (pressed === e ? then : stack.slice()).reverse()) {
    const b = stack.includes(s) && s.binds.get(spec);
    if (b && (b.input || !field)) { e.preventDefault(); b.fn(e); return; }
    if (s.modal) return;
  }
}
const onKey = e => { if (!e.defaultPrevented && !e.isComposing && stack.length) handle(e); };
// In a dialog: what is in it had the key first, and the page around it does not get it.
const inside = e => { onKey(e); e.stopPropagation(); };

// scope(name, {modal, el}) → {bind, dispose}. The newest scope is asked first; a modal one keeps those under it out, and
// keeps the keys pressed in its element, el, from the page.
export function scope(name, { modal = false, el = null } = {}) {
  const s = { name, modal, binds: new Map() };
  if (!stack.length) document.addEventListener('keydown', onKey);
  if (modal && el) el.addEventListener('keydown', inside);
  stack.push(s);
  return {
    bind(specs, fn, label = '', { input = false } = {}) { for (const spec of [].concat(specs)) s.binds.set(norm(spec), { fn, label, input }); },
    dispose() {
      const i = stack.indexOf(s);
      if (i >= 0) stack.splice(i, 1);
      if (!stack.length) document.removeEventListener('keydown', onKey);
    },
  };
}
