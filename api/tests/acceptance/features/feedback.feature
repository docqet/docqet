Feature: Feedback

  # docqet:verifies rule:feedback-from-the-team-or-its-apps
  Rule: Feedback comes only from the team, or from an app it has let in

    Background:
      Given the app "front-desk" is let in with the key "desk-key", for the project "hotel-bookings", on "https://desk.example.com"

    Scenario: An app that's let in sends feedback
      When feedback about "hotel-bookings" is sent with the key "desk-key" from "https://desk.example.com"
      Then it's taken, as feedback from "front-desk"

    Scenario Outline: Anything else that sends feedback is refused
      When feedback about "<project>" is sent with the key "<key>" from "<site>"
      Then it's refused

      Examples: An app the team hasn't let in
        | project        | key       | site                     |
        | hotel-bookings | other-key | https://desk.example.com |
        | hotel-bookings |           | https://desk.example.com |

      Examples: A site the app doesn't run on
        | project        | key      | site                         |
        | hotel-bookings | desk-key | https://elsewhere.example    |
        | hotel-bookings | desk-key | https://old.desk.example.com |
        | hotel-bookings | desk-key | http://desk.example.com      |
        | hotel-bookings | desk-key |                              |

      Examples: Another app's project
        | project       | key      | site                     |
        | hotel-billing | desk-key | https://desk.example.com |

    Scenario Outline: An app moving to a new key sends feedback with either
      Given the app "front-desk" has the key "new-desk-key" too
      When feedback about "hotel-bookings" is sent with the key "<key>" from "https://desk.example.com"
      Then it's taken, as feedback from "front-desk"

      Examples:
        | key          |
        | desk-key     |
        | new-desk-key |

    Scenario: An app the team has cut off is refused
      Given the app "front-desk" has been cut off
      When feedback about "hotel-bookings" is sent with the key "desk-key" from "https://desk.example.com"
      Then it's refused

  # docqet:verifies rule:emails-stay-in-docqet
  Rule: Only people reading feedback in Docqet itself see a user's email

    Background:
      Given a user gave feedback and said they can be emailed at "guest@example.com"

    Scenario: Someone on the team reads it in Docqet
      When Ada reads the feedback in Docqet
      Then she's told the user can be emailed at "guest@example.com"

    Scenario Outline: Anything else is told only that the user can be emailed
      When <reader> reads the feedback
      Then it's told the user can be emailed, but not the address

      Examples:
        | reader                         |
        | the command line, used by Ada, |
        | an assistant Ada has connected |
        | a tool Ada has let look        |

    Scenario: Another tool told of new feedback isn't given the address
      When another tool is told of the feedback
      Then it isn't given the address

    Scenario: An address in the user's own words is passed on as they wrote it
      Given a user gave feedback saying "Write to me at guest@example.com"
      When an assistant Ada has connected reads the feedback
      Then it's told "Write to me at guest@example.com"
