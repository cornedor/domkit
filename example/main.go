// Command example serves a page with every part of domkit on it, on -addr.
package main

import (
	_ "embed"
	"flag"
	"log"
	"net/http"

	"github.com/cornedor/domkit"
)

//go:embed index.html
var page []byte

func main() {
	addr := flag.String("addr", "127.0.0.1:8099", "address to listen on")
	flag.Parse()
	http.Handle("/ui/", http.StripPrefix("/ui/", http.FileServerFS(domkit.FS)))
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(page)
	})
	log.Println("http://" + *addr)
	log.Fatal(http.ListenAndServe(*addr, nil))
}
