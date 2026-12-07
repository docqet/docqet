Feature: Readiness and maturity

  # docqet:verifies rule:drafts-claim-nothing
  Rule: A draft claims nothing

    Scenario: A draft capability doesn't count toward what a persona is served by
      Given a persona "guest" served by "book-a-room" at Alpha and "split-a-bill" at Draft
      When someone looks at what serves "guest"
      Then its readiness and maturity count "book-a-room" only
