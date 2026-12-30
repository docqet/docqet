package index

import (
	"bytes"
	"regexp"
	"strings"

	"github.com/docqet/docqet/api/internal/state"
)

// The verbs an annotation can have.
const (
	verbVerifies   = "verifies"
	verbImplements = "implements"
	verbGap        = "gap"
	verbTradeoff   = "tradeoff"
)

// AnnotationVerbs is every verb an annotation can have.
func AnnotationVerbs() []string {
	return []string{verbImplements, verbVerifies, verbGap, verbTradeoff}
}

// scopePrefix starts a word in an annotation that says what a rule's evidence
// is for: scope:<reference>.
const scopePrefix = "scope:"

// annotation is one docqet:<verb> comment, with the place it's on. Its scopes
// are what it's evidence for, as references, as written.
type annotation struct {
	verb   string
	refs   []string
	scopes []string
	file   string
	line   int // the annotation's own line
	place  state.Place
}

var annotationPattern = regexp.MustCompile(`docqet:(verifies|implements|gap|tradeoff)[ \t]+(.*)$`)

// parseAnnotation finds an annotation on a line: its verb, the references it
// names and the scopes it gives them. Nothing is parsed around it, so it works
// in any comment syntax: the references are the words after the verb that are
// written as references, or as scopes, up to the first that isn't, such as a
// comment's closing */. What closes a comment or a sentence can be right
// against one, as in "gap:slow*/" or "gap:slow, for now". A quote or a
// backtick can't: what's quoted is about an annotation, and isn't one.
func parseAnnotation(line string) (verb string, refs, scopes []string, ok bool) {
	m := annotationPattern.FindStringSubmatch(line)
	if m == nil {
		return "", nil, nil, false
	}
	for word := range strings.FieldsSeq(m[2]) {
		word = strings.TrimRight(word, "*/->%#})].,;:!?")
		if scope, isScope := strings.CutPrefix(word, scopePrefix); isScope {
			scopes = append(scopes, scope)
			continue
		}
		if _, isRef := state.ParseRef(word); !isRef {
			break
		}
		refs = append(refs, word)
	}
	if len(refs) == 0 && len(scopes) == 0 {
		return "", nil, nil, false
	}
	return m[1], refs, scopes, true
}

// scanAnnotations finds every annotation in a file that isn't a Docqet doc.
// Each is on the first line below it that isn't blank or another annotation,
// and is recorded as the lines of what it's on, that line to the end of its
// block, never their text.
// docqet:implements rule:client-code-stays-with-the-client
func scanAnnotations(file string, data []byte) []annotation {
	if isBinary(data) || !bytes.Contains(data, []byte("docqet:")) {
		return nil
	}
	lines := strings.Split(strings.ReplaceAll(string(data), "\r\n", "\n"), "\n")
	var found []annotation
	for i, line := range lines {
		verb, refs, scopes, ok := parseAnnotation(line)
		if !ok {
			continue
		}
		a := annotation{verb: verb, refs: refs, scopes: scopes, file: file, line: i + 1}
		a.place = state.Place{File: file, Line: i + 1, End: i + 1}
		for j := i + 1; j < len(lines); j++ {
			if strings.TrimSpace(lines[j]) == "" {
				continue
			}
			if _, _, _, isAnnotation := parseAnnotation(lines[j]); isAnnotation {
				continue
			}
			a.place.Line, a.place.End = j+1, blockEnd(lines, j)+1
			break
		}
		found = append(found, a)
	}
	return found
}

// blockEnd returns the index of the last line of the block that starts at
// lines[start], worked out from indentation alone, so it's the same in any
// language: the lines below it that are indented further, and a line back
// at its indentation that only closes it, such as "}" or "end". A closing
// line that opens again, such as "} else {" or ") error {", carries on. So
// do attributes and decorators, such as "@Test", over what they're on, and
// a brace alone on the line below. A line that starts nothing further in,
// such as a statement, is a block of one line.
// docqet:tradeoff tradeoff:block-end-by-indentation
func blockEnd(lines []string, start int) int {
	base := indent(lines[start])
	end := start
	head := isAttribute(lines[start])
	for j := start + 1; j < len(lines); j++ {
		text := strings.TrimSpace(lines[j])
		if text == "" {
			continue
		}
		in := indent(lines[j])
		switch {
		case in > base:
			end, head = j, false
		case in < base:
			return end
		case head || (end == start && text == "{"):
			end, head = j, isAttribute(lines[j])
		case closes(text):
			end = j
			if !opens(text) {
				return end
			}
		default:
			return end
		}
	}
	return end
}

// indent is how far in a line starts, a tab counting as four spaces.
func indent(line string) int {
	n := 0
	for _, r := range line {
		switch r {
		case ' ':
			n++
		case '\t':
			n += 4
		default:
			return n
		}
	}
	return n
}

// isAttribute reports whether a line is an attribute or decorator, such as
// Java's "@Test" or Rust's "#[test]", which stands above what it's on.
func isAttribute(line string) bool {
	text := strings.TrimSpace(line)
	return strings.HasPrefix(text, "@") || strings.HasPrefix(text, "#[")
}

// closes reports whether a line starts by closing a block.
func closes(text string) bool {
	if strings.HasPrefix(text, "</") {
		return true
	}
	switch text[0] {
	case '}', ')', ']':
		return true
	}
	return text == "end" || strings.HasPrefix(text, "end ") || strings.HasPrefix(text, "end;") || strings.HasPrefix(text, "end)")
}

// opens reports whether a line ends by opening a block again.
func opens(text string) bool {
	switch text[len(text)-1] {
	case '{', '(', '[', ':':
		return true
	}
	return false
}

// isBinary reports whether data looks like a binary file rather than text.
func isBinary(data []byte) bool {
	head := data
	if len(head) > 8000 {
		head = head[:8000]
	}
	return bytes.IndexByte(head, 0) >= 0
}
