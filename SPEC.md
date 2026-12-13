# The Agentic Open Warp Protocol · v0.0.1

An open protocol to link the worlds people build in the browser with their AIs. A traveller steps
through a **portal** in one world and arrives in another, carrying their **identity**, and meets the
people already there (**copresence**). There is no central server: every world stays on its own host,
a world joins by publishing one small file, and travel is an ordinary link.

Version 0.0.1 defines three things: **the portal**, **the propagation of the traveller's identity** and
**copresence**. The key words MUST, SHOULD and MAY are used as in RFC 2119.

## 1. Terms

- **World**: a web page someone can enter in a browser: a game, a 3D scene, a map, an art piece.
- **Portal**: anything in a world that sends the traveller to another world: a ring, a door, a key.
- **Traveller**: the person moving between worlds.
- **Hub**: a world whose portals lead to many worlds (for example the Oasis of The Warp).
- **Relay**: a realtime channel through which travellers in the same world see each other.

## 2. The manifest: a world says who it is

A world publishes a manifest at `/.well-known/warp.json` on its origin (or `<world URL>/warp.json` for a
world served from a sub-path), served as `application/json`, and SHOULD allow cross-origin reads.

```json
{
  "warp": "0.0.1",
  "name": "Neon Garden",
  "entry": "https://example.org/neon-garden/",
  "description": "A glowing garden that grows as you walk.",
  "author": { "name": "Ada", "url": "https://example.org" },
  "preview": { "image": "https://example.org/neon-garden/preview.jpg" },
  "color": "#22d3ee",
  "rating": "everyone",
  "madeWith": [{ "agent": "Claude Code", "model": "Claude Opus 4.5" }, "Blender", "three.js"],
  "arrival": { "returnPortal": true, "hotkey": "KeyP", "copresence": true }
}
```

| Field | Required | Meaning |
|---|---|---|
| `warp` | yes | Protocol version, `"0.0.1"`. |
| `name` | yes | Display name, at most 60 characters. |
| `entry` | yes | Absolute HTTPS URL where travellers arrive, on the manifest's origin. |
| `description` | no | At most 280 characters. |
| `author` | no | `name` and an optional `url`. |
| `preview` | no | `image`, 16:9, at most 500 KB; optional `video`, muted, at most 5 s. |
| `color` | no | The world's colour, `#rrggbb`. |
| `rating` | yes | `everyone`, `teen` or `mature`. Hubs decide what they list. |
| `madeWith` | no | What the world was built with, at most 6 entries: an AI agent with its exact model, `{ "agent": "Codex", "model": "GPT-6.3" }`, or a tool, `"Blender"` (strings of at most 40 characters). Hubs show them on the world's card, as declared by the world. |
| `arrival.returnPortal` | yes | The world shows a way back to `from` (§3.3). |
| `arrival.hotkey` | no | The `KeyboardEvent.code` that opens a portal to a hub (§3.2). |
| `arrival.copresence` | no | The world shows the other travellers (§5). |

## 3. Feature one: the portal

### 3.1 The link
A portal sends the traveller to the destination's `entry` with the identity of §4 in the query string,
as a top-level navigation in the same tab. A world MUST NOT embed another world in an iframe that
carries the traveller's data. Unknown parameters MUST be ignored; none are required.

### 3.2 A portal home
A world SHOULD let a traveller open a portal to a hub at any time: a key (`P` by default, never while
typing in a field) or a visible control on touch screens. The portal SHOULD open with a short
animation and MAY play a sound; the navigation happens once it is crossed.

### 3.3 Arrival
A world declaring `arrival.returnPortal` MUST show, when `from` is present and valid, a way back to it
labelled with its host. After reading the traveller's fields, a world SHOULD remove them from its
address (`history.replaceState`), keeping its own parameters.

## 4. Feature two: the traveller's identity travels

| Parameter | Meaning |
|---|---|
| `warp` | Protocol version. Its presence means "arriving through a portal". |
| `from` | Where the traveller left, to come back to: absolute HTTPS (or `http://localhost` in development). |
| `name` | Display name: letters, digits, spaces and `._-`, at most 24 characters. |
| `color` | The traveller's ring colour, 6 hex digits without `#`. |
| `speed` | Speed at the portal, 0 to 1, so the arrival can match it. |

```
https://example.org/neon-garden/?warp=0.0.1&from=https%3A%2F%2Fatlas.example%2F&name=Paul&color=38bdf8&speed=0.6
```

- A world SHOULD show the traveller with this name and colour, and SHOULD pass them on in its own
  portals, replacing `from` with its own address.
- A world MAY remember the identity on its own origin (for example `localStorage`), and MUST NOT send it
  anywhere else.
- `from` MAY carry the departing world's own state (where the portal was) and MUST NOT carry secrets,
  tokens or tracking identifiers. Before sending, a world SHOULD remove any arrival fields from it.
- Identity in 0.0.1 is **declared, not proven**: anyone can type any name. Verified identity is on the
  roadmap.

## 5. Feature three: copresence

Travellers in the same world MAY see each other through **the world's own relay**: each world that offers
copresence hosts it (or pays for it), and declares it in its manifest as `arrival.relay: "wss://..."`.
A world without a relay is still a world: its travellers are alone there. A hub hosts only its own spaces.
The reference relay (`relay/` in this repository) deploys in one command on a Cloudflare account.

- **Join**: `GET <relay>/v1/room?world=<origin><path>` as a WebSocket; the traveller says
  `{ t: "hello", name, color, v }`. The relay answers `{ t: "welcome", id, room }`: it chooses the id (for
  this visit only) and the room.
- **Rooms**: a room holds at most 20 travellers; the relay puts a newcomer in the first room with space.
  Travellers see the people in their room: `{ t: "peers", list }`, then `{ t: "join" }` and `{ t: "leave" }`.
- **State**: `{ t: "state", p: [x, y, z], y: <yaw in radians> }` in the world's own units, at most 4 a
  second and only when something changed. The relay sends each traveller one batched
  `{ t: "tick", s: [[id, x, y, z, yaw], ...] }` at most 4 times a second, with the states that changed.
- **Leave**: closing the page ends the presence.
- **Alone**: a traveller MAY travel alone at any time: they stop sharing and stop seeing others. The
  choice is remembered with their identity.
- **Counting**: `GET <relay>/v1/count?world=<origin><path>` answers `{ travellers: n }` (no names), so a
  hub can show which worlds are busy.
- **Limits**: a relay MUST check every message (size, types, finite numbers, colours `#rrggbb`), MUST
  limit how often each traveller sends, and MAY cap travellers per world and accept only its own origins.

Receivers MUST validate every message (three finite numbers, clamped; names cleaned; colours
`#rrggbb`), MUST NOT render names as HTML, and SHOULD draw at most a few dozen travellers (the nearest)
while saying how many are there. Names and positions are relayed live, never stored. A world MUST NOT
attach anything else to these messages.

## 6. Safety and privacy

- Every parameter and message comes from someone else: check types and lengths, never insert as HTML,
  never evaluate.
- Only follow `from` addresses with `https:` (or `http://localhost` in development), and show their host.
- No cookies, tokens, analytics or device identifiers in portal links or relay messages.
- A hub MUST only list worlds whose manifest it fetched and validated, MUST respect `rating`, and SHOULD
  have a person review every world before it is listed, and a way to report one.
- A hub SHOULD check that each world answers before showing its portal (and periodically), and SHOULD
  not offer a portal to a world that is offline.

## 7. Compatibility

Worlds of the 2025 Vibe Jam portals use `portal=true`, `ref`, `username`, `color` and `speed`. A world
SHOULD read them too (`ref` as `from`, `username` as `name`) so the networks connect. Implementations of
0.0.1 accept manifests marked with the earlier drafts `0.1` and `0.2`.

## 8. Versioning

Additions that older worlds can ignore keep the version's meaning; changing the meaning of a field
needs a new version. Proposals go through issues and pull requests on this repository.
