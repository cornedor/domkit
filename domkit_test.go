package domkit

import (
	"io/fs"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

// TestJS runs jstest/*.test.mjs with node, when it is installed.
func TestJS(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		if os.Getenv("CI") != "" {
			t.Fatal("no node")
		}
		t.Skip("node is not installed")
	}
	files, _ := filepath.Glob("jstest/*.test.mjs")
	if len(files) == 0 {
		t.Fatal("no jstest files")
	}
	if out, err := exec.Command(node, append([]string{"--test"}, files...)...).CombinedOutput(); err != nil {
		t.Fatalf("%v\n%s", err, out)
	}
}

// TestImports: every module's imports are relative and in FS, so it loads
// from wherever FS is served.
func TestImports(t *testing.T) {
	imports := regexp.MustCompile(`(?m)^(?:import|export)\b[^'"\n]*(?:\n[^'"\n]*)*?from\s+['"]([^'"]+)['"]`)
	found := 0
	err := fs.WalkDir(FS, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || path.Ext(p) != ".js" {
			return err
		}
		src, err := fs.ReadFile(FS, p)
		for _, m := range imports.FindAllStringSubmatch(string(src), -1) {
			found++
			if !strings.HasPrefix(m[1], ".") {
				t.Errorf("%s imports %q, not a relative path", p, m[1])
			} else if _, err := fs.Stat(FS, path.Join(path.Dir(p), m[1])); err != nil {
				t.Errorf("%s imports %q: %v", p, m[1], err)
			}
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	if found < 10 {
		t.Errorf("found %d imports: has the pattern stopped matching?", found)
	}
}

// TestInModule: Go leaves folders named vendor out of a module it downloads,
// so an embedded one builds here and nowhere else.
func TestInModule(t *testing.T) {
	err := fs.WalkDir(FS, ".", func(p string, d fs.DirEntry, err error) error {
		if err == nil && d.IsDir() && d.Name() == "vendor" {
			t.Errorf("%s would be missing from the module", p)
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
}

// TestIcons: every icon the modules name is in js/icons.js.
func TestIcons(t *testing.T) {
	src, err := fs.ReadFile(FS, "js/icons.js")
	if err != nil {
		t.Fatal(err)
	}
	have := map[string]bool{}
	for _, m := range regexp.MustCompile(`(?m)^  '([a-z0-9-]+)': '<`).FindAllStringSubmatch(string(src), -1) {
		have[m[1]] = true
	}
	used := 0
	for _, f := range []string{"js/ui.js", "js/ctxmenu.js"} {
		b, err := fs.ReadFile(FS, f)
		if err != nil {
			t.Fatal(err)
		}
		for _, call := range regexp.MustCompile(`\bicon\([^\n]*`).FindAllString(string(b), -1) {
			name := regexp.MustCompile(`'([a-z0-9-]+)'`).FindStringSubmatch(call)
			if name == nil {
				continue
			}
			used++
			if !have[name[1]] {
				t.Errorf("%s: icon %q is not in icons.js", f, name[1])
			}
		}
	}
	if used < 3 {
		t.Errorf("found %d icons: has the pattern stopped matching?", used)
	}
}

// TestThemes: every preset has its colours.
func TestThemes(t *testing.T) {
	js, _ := fs.ReadFile(FS, "js/theme.js")
	css, _ := fs.ReadFile(FS, "css/themes.css")
	n := 0
	for _, m := range regexp.MustCompile(`(?m)^  preset\('([a-z-]+)'`).FindAllStringSubmatch(string(js), -1) {
		n++
		if m[1] != "auto" && !strings.Contains(string(css), `[data-theme="`+m[1]+`"]`) {
			t.Errorf("theme %q is not in themes.css", m[1])
		}
	}
	if n < 20 {
		t.Errorf("found %d presets: has the pattern stopped matching?", n)
	}
}
