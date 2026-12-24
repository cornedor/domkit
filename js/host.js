// What only the page knows. Everything has a default, so the modules work without a call to configure; make one before
// the first dialog, and before theme.start().
//
//   configure({
//     T(msg, ...args) → the text in the reader's language; msg is English, %s and %d take args in order
//     storage         → what the names in localStorage start with ('ui:')
//     scope(name, {modal, el}) → the keys of a dialog while it is open, when the page has shortcuts of its own:
//                       {bind(spec | specs, fn, label, {input, hidden}), dispose()}. input: also while typing in a field;
//                       fn gets the event; el is the element the dialog is in. The default is keys.js's
//     kbd(spec)       → a shortcut as it is written on this platform ('⌃K')
//     keyHint(spec)   → the element that shows it in a button, or null for none
//   })
import { h } from './dom.js';
import { kbd, scope } from './keys.js';

const fill = (f, args) => { let i = 0; return f.replace(/%[sd%]/g, m => (m === '%%' ? '%' : String(args[i++]))); };

export const host = {
  T: (msg, ...args) => (args.length ? fill(msg, args) : msg),
  storage: 'ui:',
  scope,
  kbd,
  keyHint: spec => h('kbd.btn-key', { 'aria-hidden': 'true' }, host.kbd(spec)),
};

export function configure(o) { for (const k in o) if (o[k] != null) host[k] = o[k]; }

export const T = (msg, ...args) => host.T(msg, ...args);
