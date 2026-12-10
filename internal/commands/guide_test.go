package commands

import (
	"bytes"
	"context"
	"strings"
	"testing"
)

// runGuide runs docqet guide with args, and returns what it printed.
func runGuide(t *testing.T, args ...string) string {
	t.Helper()
	var out bytes.Buffer
	root := Root("docqet", "dev")
	root.Writer = &out
	if err := root.Run(context.Background(), append([]string{"docqet", "guide"}, args...)); err != nil {
		t.Fatalf("docqet guide %s: %v", strings.Join(args, " "), err)
	}
	return out.String()
}

// docqet:verifies capability:decide-what-to-write
func TestGuideShowsOnlyThePartsAskedFor(t *testing.T) {
	out := runGuide(t, "gap", "--choosing", "--named-by")
	for _, want := range []string{"── Choosing · is it a gap?", "Yes → it's a tradeoff (docqet guide tradeoff)", "Every no: it's a gap."} {
		if !strings.Contains(out, want) {
			t.Errorf("gap --choosing doesn't say %q:\n%s", want, out)
		}
	}
	for _, unwanted := range []string{"── Writing", "── Fields", "── Revisiting", "We mean to close it"} {
		if strings.Contains(out, unwanted) {
			t.Errorf("gap --choosing says %q, which it didn't ask for:\n%s", unwanted, out)
		}
	}

	out = runGuide(t, "rule", "--named-by")
	if !strings.Contains(out, "add it to that capability's follows") || strings.Contains(out, "── Body") {
		t.Errorf("rule --named-by isn't only which docs name a rule:\n%s", out)
	}

	out = runGuide(t, "gap", "impact", "--choosing")
	if !strings.Contains(out, "Yes → blocking (Blocking)") || strings.Contains(out, "── Revisiting") {
		t.Errorf("gap impact --choosing isn't only choosing an impact:\n%s", out)
	}
}

// With nothing named, --choosing is where choosing starts and nothing more,
// so an agent deciding whether to write anything needn't read every term.
// docqet:verifies capability:decide-what-to-write
func TestGuideShowsWhereChoosingStartsAlone(t *testing.T) {
	out := runGuide(t, "--choosing")
	if !strings.Contains(out, "── Where choosing starts") || strings.Contains(out, "── The problem space") {
		t.Errorf("--choosing isn't only where choosing starts:\n%s", out)
	}
	out = runGuide(t, "--term")
	if strings.Contains(out, "── Where choosing starts") || !strings.Contains(out, "── The problem space") {
		t.Errorf("--term isn't only the terms:\n%s", out)
	}
	if out := runGuide(t, "gap", "--named-by"); !strings.Contains(out, "No other doc names it.") {
		t.Errorf("gap --named-by doesn't say nothing names a gap:\n%s", out)
	}
}

// An annotation isn't a doc, so it's chosen by which verbs, if any, and has
// no fields.
// docqet:verifies capability:decide-what-to-write
func TestGuideSaysWhichAnnotationIfAny(t *testing.T) {
	out := runGuide(t, "annotation", "--choosing", "--revisiting")
	for _, want := range []string{"── Choosing · which, if any", "Add docqet:verifies", "Otherwise: write nothing.", "Every no: it still stands.\n"} {
		if !strings.Contains(out, want) {
			t.Errorf("annotation --choosing --revisiting doesn't say %q:\n%s", want, out)
		}
	}
	if strings.Contains(out, "Then revisit its fields") {
		t.Errorf("an annotation's revisiting goes on to fields it hasn't got:\n%s", out)
	}
}

// Piped, as agents read it, the guide is plain text; asked for, it's styled.
func TestGuideIsPlainUnlessColorIsOn(t *testing.T) {
	if out := runGuide(t, "gap", "--choosing"); strings.ContainsAny(out, "\x1b\x01\x02\x03") {
		t.Errorf("piped, the guide has control characters:\n%q", out)
	}
	out := runGuide(t, "gap", "--choosing", "--color=always")
	if !strings.Contains(out, "\x1b[1;32mYes →\x1b[0m") {
		t.Errorf("with --color=always, a yes isn't styled:\n%q", out)
	}
	if strings.ContainsAny(out, "\x01\x02\x03") {
		t.Errorf("with --color=always, the guide has marks left in it:\n%q", out)
	}
}

// A style that runs onto the next line is closed at the end of one and
// opened again on the next, so a pager never carries it into the indent.
func TestWrapCarriesAStyleOntoTheNextLine(t *testing.T) {
	lines := wrap(style(styleDim, "one two three four"), 12, 2)
	if len(lines) != 2 {
		t.Fatalf("lines = %q, want two", lines)
	}
	if got := render(lines[0], true); got != "\x1b[2mone two\x1b[0m" {
		t.Errorf("first line = %q, want it closed", got)
	}
	if got := render(lines[1], true); got != "  \x1b[2mthree four\x1b[0m" {
		t.Errorf("second line = %q, want it opened again past the indent", got)
	}
}
