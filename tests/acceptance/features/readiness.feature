Feature: Readiness and maturity

  # docqet:verifies rule:drafts-claim-nothing
  Rule: A draft claims nothing

    Scenario: A draft capability doesn't count toward what a persona uses
      Given a persona "guest" who uses "book-a-room" at Alpha and "split-a-bill" at Draft
      When someone looks at what "guest" uses
      Then its readiness and maturity count "book-a-room" only
