//go:build acceptance

// Package acceptance runs the Gherkin in features/, each Rule marked with the
// rule doc it verifies, against Docqet's own code: docs indexed from a
// project in memory, combined into a product, and its figures worked out, and
// a server's configuration, with who it lets send feedback.
package acceptance

import (
	"testing"

	"github.com/cucumber/godog"
)

func TestAcceptance(t *testing.T) {
	suite := godog.TestSuite{
		ScenarioInitializer: func(sc *godog.ScenarioContext) {
			(&world{}).steps(sc)
			(&server{}).steps(sc, t.TempDir())
		},
		Options: &godog.Options{Format: "pretty", Paths: []string{"features"}, Strict: true, TestingT: t},
	}
	if suite.Run() != 0 {
		t.Fatal("an acceptance test failed")
	}
}
