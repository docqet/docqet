---
docqet: feature
id: reservations
name: Reservations
description: Taking bookings and handling changes to them, before the guest arrives.
within: area:guest-stays
solves:
  - problem: problem:room-given-to-two-guests
    how: Clerks see every night of a stay at once before they book a room.
    through: [capability:room-booking]
  - problem: problem:late-cancellations-leave-rooms-empty
    how: >-
      A late cancellation is charged what the policy allows, and its room can
      be booked again at once.
    through: [capability:cancellations, capability:room-booking]
  - problem: problem:groups-hard-to-keep-together
    how: A group's rooms are booked, and changed, together under one name.
    through: [capability:group-bookings, capability:room-booking]
  - problem: problem:full-nights-turn-guests-away
    how: >-
      Clerks waitlist a guest when every room is taken, and book them the
      first room that frees up.
    through: [capability:waitlist, capability:room-booking]
---
