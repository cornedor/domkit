# domkit

A small web interface kit: ES modules and stylesheets, with no build step and
no dependencies. It comes as a Go module that embeds the files; without Go,
copy `js/`, `css/`, `third_party/` and `LICENSE`.

| Module | |
| --- | --- |
| `js/dom.js` | `h('div.card#x', {onclick}, child, …)` makes an element; `$`, `clear`, `debounce`, `frame`, `onLeave`, … |
| `js/ui.js` | `modal`, `prompt`, `confirm`, `toast`, and `pick`: a list you filter by typing, for one or several items, also fed by a server |
| `js/ctxmenu.js` | `ctxMenu(items, x, y)`: a menu at the pointer, with submenus |
| `js/keybar.js` | `keyBar(…)`: a line with the keys that work now |
| `js/theme.js` | 28 themes, an accent colour, density, font size, reduced motion, colours of your own; kept in the browser, or in a store of yours |
| `js/metrics.js` | sizes in pixels, and word when they change |
| `js/icons.js` | `icon('star')`: some 145 [Lucide](https://lucide.dev) icons; `addIcons` for more |
| `js/fuzzy.js` | the matching of `pick` |
| `js/host.js` | `configure`: translations, your own shortcuts, the name of what is stored |

## Use

```go
mux.Handle("/ui/", http.StripPrefix("/ui/", http.FileServerFS(domkit.FS)))
```

```html
<script src="/ui/js/boot.js"></script> <!-- the theme before the first paint -->
<link rel="stylesheet" href="/ui/css/themes.css">
<link rel="stylesheet" href="/ui/css/widgets.css">
<style>html { font-size: var(--fs); } body { background: var(--bg); color: var(--fg); }</style>
<script type="module">
  import { pick, toast } from '/ui/js/ui.js';
  import { theme } from '/ui/js/theme.js';

  theme.start();
  const fruit = await pick({ title: 'Fruit', items: ['Apple', 'Pear'] });
  if (fruit) toast('You took ' + fruit);
</script>
```

`go run ./example` shows it all on http://127.0.0.1:8099 (`-addr` for another). The comment at the
top of each module, or above each function, says what it takes.

Text is put in the page as text. Only `icon` and `addIcons` write markup, from
their own table.

A page with shortcuts of its own gives `configure` a `scope`, so a dialog
takes the keys the page's way; see `js/host.js`. Without one, the page gets no
`keydown` while a dialog is open. Dialogs show their texts
through `T`, for a translation.

## Themes

`css/themes.css` is a block of variables for each theme (`--bg`, `--fg`,
`--accent`, `--border`, …). Use those in your own styles and they follow. A
theme of your own is another `[data-theme="name"]` block and an entry in
`theme.presets`.

## Tests

`go test ./...` runs the modules in node and in a headless Chrome. It takes
Chrome from the PATH or `$CHROME`, and skips what is not installed, except in
CI.

## Licence

MIT, see [LICENSE](LICENSE). The icons are Lucide's, ISC
([licence](third_party/lucide/LICENSE)).
