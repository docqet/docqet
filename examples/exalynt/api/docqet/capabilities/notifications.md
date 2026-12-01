---
docqet: capability
id: notifications
name: Notifications
description: People choose which notifications they get and where they go.
stability: prototype
within: feature:your-account
solves:
  - problem:requests-go-unheard
  - problem:vendor-bills-hard-to-keep-up-with
  - problem:exceptions-hide-in-routine
  - problem:team-trouble-seen-one-by-one
  - problem:pay-cant-be-checked
  - problem:partner-earnings-opaque
included-in: [initiative:notifications]
follows:
  - rule:each-app-offers-its-own-notifications
  - rule:nobody-hears-of-their-own-actions
  - rule:notifications-respect-what-someone-can-see
  - rule:turned-off-notifications-arent-sent
  - rule:recipients-choose-the-channels
  - rule:choices-are-private
  - rule:one-set-of-choices-across-organizations
  - rule:some-notifications-cant-be-turned-off
  - rule:email-only-to-verified-addresses
  - rule:what-clients-are-told
  - rule:what-engineers-are-told
  - rule:what-team-leads-are-also-told
  - rule:what-admins-are-told
  - rule:payout-release-reminders
  - rule:what-partners-are-told
  - rule:billing-and-member-notifications-follow-role
  - rule:lost-access-stops-notifications
  - rule:removed-channels-fall-back-to-others
  - rule:removed-addresses-stop-email-immediately
---

## Includes

- Clients, engineers, admins and partners set up the channels their
  notifications can go to, such as the verified email addresses on their
  account.
- Clients are notified when a payment fails, an invoice is issued, or an invited
  member joins.
