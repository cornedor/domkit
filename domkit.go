// Package domkit is a small web interface kit: ES modules and stylesheets with
// no build step and no dependencies. Dialogs, a fuzzy picker, a context menu,
// messages, a key bar, icons, themes and the DOM helpers under them.
//
// Serve FS under one path, so its relative imports hold:
//
//	mux.Handle("/ui/", http.StripPrefix("/ui/", http.FileServerFS(domkit.FS)))
//
// js/host.js takes what only the page knows.
package domkit

import "embed"

// FS holds js/, css/ and third_party/.
//
//go:embed js css third_party
var FS embed.FS
