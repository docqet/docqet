Feature: Assistants

  # docqet:verifies rule:a-tool-does-only-what-was-allowed
  Rule: An assistant does only what its person allowed

    Scenario: An assistant allowed only to look reads docs, but can't change feedback
      Given a piece of feedback that's open
      And Ada has connected an assistant that can look
      When the assistant looks for a doc
      Then the assistant is answered
      When the assistant closes the feedback
      Then the assistant is refused
      And the feedback is still open

    Scenario: An assistant allowed to change things publishes an update
      Given a draft update
      And Ada has connected an assistant that can look and change things
      Then the app's users don't see the update
      When the assistant publishes the update
      Then the assistant is answered
      And the app's users see the update

  # docqet:verifies rule:a-tool-goes-when-its-person-does
  Rule: An assistant loses its way in when its person does

    Scenario: An assistant stops getting in within an hour of its person being removed
      Given Ada has connected an assistant that can look
      When Ada is removed at the identity provider
      And 1 hour passes
      And the assistant looks for a doc
      Then the assistant is refused

  # docqet:verifies capability:connect-an-assistant
  Rule: Only an assistant Docqet knows can be connected

    Scenario: An assistant Docqet knows asks Ada to connect it
      When "ChatGPT" from "chatgpt.com" asks Ada to connect it
      Then Ada is asked whether to connect "ChatGPT"

    Scenario: An assistant Docqet doesn't know can't be connected
      When "ChatGPT" from "assistant.example.com" asks Ada to connect it
      Then Ada is told Docqet doesn't know it
