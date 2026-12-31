Feature: Server configuration

  # docqet:verifies rule:no-start-on-bad-configuration
  Rule: A server never starts on configuration it can't fully use

    Scenario: A server starts on a file it can use whole
      Given a configuration file that lets in "front-desk" and "kiosk"
      When the server starts
      Then it lets in "front-desk" and "kiosk"

    Scenario: An app is let in before its project's first state arrives
      Given a configuration file that lets in "front-desk" for a project nothing has been applied for
      When the server starts
      Then it lets in "front-desk"

    Scenario Outline: A server doesn't start on a mistake, and says where it is
      Given a configuration file where <mistake>
      When the server starts
      Then it refuses, pointing to "<place>"

      Examples:
        | mistake                          | place                          |
        | a setting's name is misspelled   | brust                          |
        | an app has no key                | feedback.apps.front-desk.keys  |
        | an app has no site               | feedback.apps.front-desk.sites |
        | a variable it names isn't set    | FRONT_DESK_KEY                 |
        | two apps have the same ID        | front-desk                     |
        | two apps have the same key       | feedback.apps.kiosk.keys       |
        | a limit isn't a number           | feedback.limits.per-address    |
        | it isn't YAML                    | line                           |

    Scenario: A server doesn't start without the file it was told to read
      Given a configuration file that isn't there
      When the server starts
      Then it refuses, pointing to "config.yaml"

    Scenario: What's wrong is said without saying what a value is
      Given a configuration file where two apps have the same key, "a-real-key"
      When the server starts
      Then it refuses, without saying "a-real-key"

  # docqet:verifies rule:emails-and-errors-need-sign-in
  Rule: Users' emails and errors' details are kept only where the team signs in

    Scenario Outline: A server with no sign-in doesn't start if an app collects them
      Given a configuration file that lets "front-desk" collect <what>
      And the team doesn't sign in
      When the server starts
      Then it refuses, pointing to "feedback.apps.front-desk.collect"

      Examples:
        | what                       |
        | emails                     |
        | errors' details            |
        | emails and errors' details |

    Scenario: A server with sign-in starts with an app that collects them
      Given a configuration file that lets "front-desk" collect emails and errors' details
      And the team signs in
      When the server starts
      Then it lets in "front-desk"

    Scenario: A server with no sign-in starts when no app collects them
      Given a configuration file that lets in "front-desk" and "kiosk"
      And the team doesn't sign in
      When the server starts
      Then it lets in "front-desk" and "kiosk"
