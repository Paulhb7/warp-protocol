# Roadmap

Version 0.0.2 is the smallest thing that makes a network of worlds: a portal always at hand that opens
on departure and on arrival, an identity that travels, a body to travel in, seeing each other when a
world chooses it, and VR. What comes next, roughly in order; every item is open to discussion.

## Propagating assets between worlds
A traveller should be able to carry something from one world to the next: a hat, a lantern, a pet, a
vehicle, a badge earned somewhere.
- An **asset manifest**: a glTF file (Draco or meshopt, KTX2), its kind (`wearable`, `companion`,
  `vehicle`, `badge`), its size in metres, its licence, its author, the world it comes from.
- Worlds declare what they **accept** (`"accepts": ["wearable", "badge"]`) and how big; a world that
  accepts nothing is still a valid world.
- The traveller carries a short list of asset URLs with their identity; worlds fetch, check (size,
  polygon budget, licence) and show them, or ignore them.
- Signed by the world that granted them, so a badge can't be forged (see verified identity).

## Verified identity
Today a name is declared. Next: a traveller MAY sign in with an account that holds their name, and
worlds MAY check a short-lived signed token (no e-mail, no tracking) to show a verified mark.

## Voice nearby
Opt-in, push-to-talk, only with travellers close to you, with mute, block and report; through a relay
that hides addresses.

## Federation
Several hubs and registries that know about each other, with shared signals about worlds (ratings,
reports) so curation scales.

## Events across worlds
A time and a place: a concert in one world, a race across three, announced in every hub.

## Accessibility
Keyboard, touch and screen-reader conventions for portals and arrivals; reduced-motion transitions.
