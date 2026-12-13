# The Agentic Open Warp Protocol · v0.0.2

An open protocol to link the worlds people build in the browser with their AIs. A traveller steps
through a **portal** in one world and arrives in another, carrying their **identity**, and meets the
people already there (**copresence**). There is no central server: every world stays on its own host,
a world joins by publishing one small file, and travel is an ordinary link.

Version 0.0.2 defines **the portal** (always at hand, opening on departure and on arrival), **the
traveller's identity**, which travels with them, **the Traveller**, a body every world can lend them,
**copresence**, which each world chooses, and **VR**. The key words MUST, SHOULD and MAY are used as in
RFC 2119.

## 1. Terms

- **World**: a web page someone can enter in a browser: a game, a 3D scene, a map, an art piece.
- **Portal**: anything in a world that sends the traveller to another world: a ring, a door, a key.
- **Traveller**: the person moving between worlds.
- **Hub**: a world whose portals lead to many worlds (for example the Oasis of The Warp).
- **Relay**: a realtime channel through which travellers in the same world see each other.
- **The Traveller**: the shared, hooded body of the protocol's kit (§5), its trim in the traveller's colour.

## 2. The manifest: a world says who it is

A world publishes a manifest at `/.well-known/warp.json` on its origin (or `<world URL>/warp.json` for a
world served from a sub-path), served as `application/json`, and SHOULD allow cross-origin reads.

```json
{
  "warp": "0.0.2",
  "name": "Neon Garden",
  "entry": "https://example.org/neon-garden/",
  "description": "A glowing garden that grows as you walk.",
  "author": { "name": "Ada", "url": "https://example.org" },
  "preview": { "image": "https://example.org/neon-garden/preview.jpg" },
  "color": "#22d3ee",
  "rating": "everyone",
  "madeWith": [{ "agent": "Claude Code", "model": "Claude Opus 4.5" }, "Blender", "three.js"],
  "arrival": {
    "returnPortal": true,
    "hotkey": "KeyP",
    "avatar": "traveller",
    "copresence": true,
    "relay": "wss://relay.neon-garden.example",
    "xr": ["immersive-vr"]
  }
}
```

| Field | Required | Meaning |
|---|---|---|
| `warp` | yes | Protocol version, `"0.0.2"`. |
| `name` | yes | Display name, at most 60 characters. |
| `entry` | yes | Absolute HTTPS URL where travellers arrive, on the manifest's origin. |
| `description` | no | At most 280 characters. |
| `author` | no | `name` and an optional `url`. |
| `preview` | no | `image`, 16:9, at most 500 KB; optional `video`, muted, at most 5 s. |
| `color` | no | The world's colour, `#rrggbb`. |
| `rating` | yes | `everyone`, `teen` or `mature`. Hubs decide what they list. |
| `madeWith` | no | What the world was built with, at most 6 entries: an AI agent with its exact model, `{ "agent": "Codex", "model": "GPT-6.3" }`, or a tool, `"Blender"` (strings of at most 40 characters). Hubs show them on the world's card, as declared by the world. |
| `arrival.returnPortal` | yes | The world shows a way back to `from` (§3.5). |
| `arrival.hotkey` | no | The `KeyboardEvent.code` that opens a portal to a hub (§3.2). |
| `arrival.avatar` | no | `"traveller"`: travellers explore the world as the Traveller (§5); `"own"`: the world gives them its own body. |
| `arrival.copresence` | no | The world chose copresence (§6). Default `false`. |
| `arrival.relay` | with `copresence` | The world's relay, `wss://...` (§6). |
| `arrival.xr` | no | The immersive modes the world offers: `["immersive-vr"]`, `["immersive-ar"]` (§7). |

## 3. Feature one: the portal

### 3.1 The link
A portal sends the traveller to the destination's `entry` with the identity of §4 in the query string,
as a top-level navigation in the same tab. A world MUST NOT embed another world in an iframe that
carries the traveller's data. Unknown parameters MUST be ignored; none are required.

### 3.2 A portal, always at hand
A world MUST always show a **portal control**: a visible button, labelled with the portal sign ⟁ and
where it leads (for example `⟁ Oasis`, the hub it opens onto), on every screen, touch screens included. A world SHOULD also
open it with a key (`P` by default, never while typing in a field). In a headset, a controller button
opens it (§7). A world MAY hide the control during a cinematic, never for the whole visit.

### 3.3 Departure: the portal opens
Crossing a portal SHOULD look like crossing one: a ring of light in the traveller's colour opens, the
view goes through it, then the navigation happens. The ring MAY play a sound.

### 3.4 Arrival: the traveller comes out of a portal
When `warp` is present, a world MUST greet the traveller with **a portal that opens onto it**: a ring
of light in the traveller's colour opens from the centre of the view, the world already visible inside
it, until it passes the edges (about two seconds; shorter when the traveller asks for reduced motion).
In a 3D world it MAY be a ring in the scene that the traveller steps out of. The kit's `arriveRing`
draws it over any page.

### 3.5 The way back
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
| `xr` | `immersive-vr` or `immersive-ar` when the traveller left in a headset (§7). |

```
https://example.org/neon-garden/?warp=0.0.2&from=https%3A%2F%2Fatlas.example%2F&name=Paul&color=38bdf8&speed=0.6
```

- A world SHOULD show the traveller with this name and colour, and SHOULD pass them on in its own
  portals, replacing `from` with its own address.
- A world MAY remember the identity on its own origin (for example `localStorage`), and MUST NOT send it
  anywhere else.
- `from` MAY carry the departing world's own state (where the portal was) and MUST NOT carry secrets,
  tokens or tracking identifiers. Before sending, a world SHOULD remove any arrival fields from it.
- Identity in 0.0.1 is **declared, not proven**: anyone can type any name. Verified identity is on the
  roadmap.

## 5. The Traveller: one body across worlds

The protocol comes with **the Traveller**: a hooded silhouette in a long cloak, its embroidered trim in the
traveller's colour, rigged and animated (idle, walk, run, jump, wave, look, dance). It lives in the kit:
`kit/traveller.glb`, `kit/traveller-moves.glb` and `kit/warp-traveller.js` (three.js).

- A world MAY let travellers **explore it as the Traveller** (`arrival.avatar: "traveller"`): third person,
  the camera behind them, the trim in their `color`. Then the traveller is the same figure from world to
  world, and the people they meet recognise them.
- The kit also has **the Runner** (`kit/runner-f.glb`, `kit/runner-m.glb`), a second body with the same skeleton
  and moves: a world MAY offer the traveller the choice, and SHOULD remember it on its own origin.
- A world MAY use its own body instead (`"own"`: a ship, a car, a first-person camera). It SHOULD still
  carry the traveller's colour somewhere (a trail, a light, a ring).
- Other travellers (§6) SHOULD be drawn as the Traveller, so everyone is recognisable everywhere; the
  kit's `showPeers` does this in one call.
- The Traveller's size, scale and units are the world's choice; its height is 2.8 kit units, so a world
  scales it to its own (1.7 to 1.8 m for a person).

## 6. Copresence: the world's choice

Copresence is **optional, and each world chooses it**. A world without it is still a world: its
travellers are alone there. A world that chooses it declares `arrival.copresence: true` and its own
relay, `arrival.relay: "wss://..."`, which it hosts (and pays for): no hub carries other worlds' traffic,
and a hub hosts only its own spaces.

The reference relay (`relay/` in this repository) runs on **Cloudflare** (Workers and Durable Objects):
`npx wrangler deploy` from `relay/` puts it on the world creator's own Cloudflare account in one command,
free up to Cloudflare's daily limits. Any server that speaks the messages below is a relay too.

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

## 7. VR: the same worlds in a headset

A world MAY offer an immersive mode with WebXR and declare it in `arrival.xr` (`["immersive-vr"]`).

- **Entering**: the world shows an `Enter VR` control when `navigator.xr` supports the mode. Browsers
  require a gesture to start a session.
- **Travelling in a headset**: a portal crossed during an immersive session adds `xr=immersive-vr` to
  the link. The destination SHOULD continue the session without a click where the browser grants it
  (the `sessiongranted` event of `navigator.xr`), and otherwise SHOULD show `Continue in VR` at once.
- **The portal in a headset**: the page's controls cannot be pressed there, so a world in VR MUST open
  the portal with a controller (the kit uses B or Y, or a squeeze held for one second) and SHOULD draw
  the arrival ring of §3.4 in the scene, a few steps ahead.
- **Copresence in a headset**: the state of §6 is the point on the floor under the head and the head's
  yaw, so headset and screen travellers see each other the same way.
- **Comfort**: no forced camera motion in a headset (the arrival ring comes to the traveller, the view
  does not fly), and nothing flashes.

## 8. Safety and privacy

- Every parameter and message comes from someone else: check types and lengths, never insert as HTML,
  never evaluate.
- Only follow `from` addresses with `https:` (or `http://localhost` in development), and show their host.
- No cookies, tokens, analytics or device identifiers in portal links or relay messages.
- A hub MUST only list worlds whose manifest it fetched and validated, MUST respect `rating`, and SHOULD
  have a person review every world before it is listed, and a way to report one.
- A hub SHOULD check that each world answers before showing its portal (and periodically), and SHOULD
  not offer a portal to a world that is offline.

## 9. Compatibility

Worlds of the 2025 Vibe Jam portals use `portal=true`, `ref`, `username`, `color` and `speed`. A world
SHOULD read them too (`ref` as `from`, `username` as `name`) so the networks connect. Implementations of
0.0.2 accept manifests marked `0.0.1` and the earlier drafts `0.1` and `0.2`; for those, the arrival
portal (§3.4) and the portal control (§3.2) are recommended rather than required.

## 10. Versioning

Additions that older worlds can ignore keep the version's meaning; changing the meaning of a field
needs a new version. Proposals go through issues and pull requests on this repository.
