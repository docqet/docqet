//go:build acceptance

// Package acceptance runs the Gherkin in features/, each Rule marked with the
// rule doc it verifies, against Docqet's own code: docs indexed from a
// project in memory, combined into a product, and its figures worked out, and
// a server's configuration, with who it lets send feedback, and what a tool
// or assistant acting for someone can do on it.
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
			(&tool{}).steps(sc, t)
		},
		Options: &godog.Options{Format: "pretty", Paths: []string{"features"}, Strict: true, TestingT: t},
	}
	if suite.Run() != 0 {
		t.Fatal("an acceptance test failed")
	}
}
