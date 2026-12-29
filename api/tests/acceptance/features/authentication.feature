Feature: Authentication

  # docqet:verifies rule:a-tool-does-only-what-was-allowed
  Rule: A tool does only what its person allowed

    Background:
      Given a piece of feedback that's open

    Scenario: A tool allowed only to look can't close feedback
      Given Ada has let a tool look
      When the tool closes the feedback
      Then the tool is refused
      And the feedback is still open

    Scenario: A tool allowed to change feedback closes it, but can't send a state
      Given Ada has let a tool look and change feedback and updates
      When the tool closes the feedback
      Then the feedback is closed
      When the tool sends a project's state
      Then the tool is refused

  # docqet:verifies rule:a-tool-goes-when-its-person-does
  Rule: A tool loses its way in when its person does

    Background:
      Given Ada has let a tool look

    Scenario: A tool stops getting in within an hour of its person being removed
      When Ada is removed at the identity provider
      And 1 hour passes
      And the tool looks
      Then the tool is refused

    Scenario: A tool keeps working while the identity provider is out of reach, for four hours
      When the identity provider can't be reached
      And 3 hours pass
      And the tool looks
      Then the tool is let in
      When 1 hour passes
      And the tool looks
      Then the tool is refused
