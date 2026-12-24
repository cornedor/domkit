// The picks of theme.js before the first paint, so a page does not flash in another theme. A plain script, in <head>:
//   <script src="/ui/js/boot.js" data-storage="ui:"></script>
// data-storage is host.storage.
(function () {
  try {
    var s = document.currentScript, p = (s && s.dataset.storage) || 'ui:', root = document.documentElement;
    var get = function (k) { return localStorage.getItem(p + k); };
    var t = get('theme') || get('theme-default'), a = get('accent') || get('accent-default'), f = parseInt(get('fs'), 10), d = get('density');
    if (t && t !== 'auto') root.dataset.theme = t;
    if (a) root.style.setProperty('--accent', a);
    if (f > 0) root.style.setProperty('--fs', f + 'px');
    if (d) root.dataset.density = d;
    var c = JSON.parse(get('custom') || '{}');
    for (var k in c) if (/^--[\w-]+$/.test(k) && typeof c[k] === 'string') root.style.setProperty(k, c[k]);
    if (get('motion') === 'reduce') root.dataset.motion = 'reduce';
  } catch (e) { /* no storage: the default */ }
})();
