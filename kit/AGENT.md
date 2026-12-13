# Add the Agentic Open Warp Protocol to this world (instructions for AI coding agents)

You are adding the **Agentic Open Warp Protocol** (v0.0.1, see SPEC.md) to a browser world, so it joins
The Warp, an open network of browser worlds linked by rings: a traveller presses a key, a ring of light opens, and they leave for the Oasis, the network's
welcome world, from which they can come back. Optionally, travellers in the same world see each other
(copresence). Do exactly the steps below; do not change the world's own controls, look or gameplay
beyond them.

## 1. Load the kit
Add the kit as an ES module (copy `warp-kit.js` with `warp-sound.js`, and `warp-three.js` with `warp-traveller.js` if the world
uses three.js, next to the world's code, or import them from the URL the user gives you). Before adding
code, check the names the world already declares so yours don't clash (`warp`, `init`, `showPeers`):

```js
import { init } from "./warp-kit.js";
```

## 2. Start it once the world is running

```js
const warp = init({
  nexus: "NEXUS_URL",          // given by the user; where the ring leads
  hotkey: "KeyP",              // pick a key the world does not already use (check its key handlers)
  copresence: COPRESENCE,      // the world's relay "wss://...", or false (see "Copresence" below)
  // Where an avatar of the local traveller should STAND, in the world's own units (feet on the
  // ground); called up to 10 times a second, keep it cheap.
  getState: () => ({ position: [player.x, groundY, player.z], yaw: player.yaw }),
});
```

- **Copresence config at runtime**: if the user gives you a URL to a config module instead of the values,
  load it before `init` and fall back to `false` if it fails:
  `const c = await import(CONFIG_URL).then((m) => ({ url: m.SUPABASE_URL, key: m.SUPABASE_KEY })).catch(() => false);`

- `getState` must return the player's **current** position as three finite numbers, and the heading in
  radians if there is one. If the world has no player (a map, a gallery, a drifting camera), return the
  point on the ground just in front of the camera (so other travellers see you standing in the scene),
  and the camera's heading.
- If the world already has a key bound to P, choose another free key and tell the user which one.
- The kit shows a small "⟁ The Warp" pill bottom-left, an "Arrived from …" message with a Back button
  when someone came through a ring, and the opening ring animation. Keep them. If the world already
  shows its own arrival message or Back portal, pass `ui: { toast: false }` (the pill stays).
- If the world already has its own portals that navigate, check `warp.leaving` before starting one, so
  two departures never race; keep the world's portals as they are otherwise.

## Copresence: the world hosts its own relay

Seeing other travellers needs a relay, and **each world hosts its own** (the Warp does not pay for other
worlds). Ask the user whether they want copresence; if yes:
1. Copy `relay/` from https://github.com/Paulhb7/warp-protocol into the project.
2. Set `ALLOWED_ORIGINS` in its `wrangler.toml` to the world's origin.
3. Ask the user to run `npx wrangler deploy` in `relay/` (they log in to their own Cloudflare account;
   never ask for their credentials). It prints the relay's address, `https://warp-relay.<them>.workers.dev`.
4. Use `wss://` + that host as `COPRESENCE`, and add `"relay": "wss://..."` to `arrival` in the manifest.
Without a relay, set `copresence: false`: the portal and the identity still work.

## 3. Show the other travellers (only if copresence is on)

**three.js worlds:**

```js
import * as THREE from "three";
import { showPeers } from "./warp-three.js";
showPeers(THREE, scene, warp, { height: 1.7 });   // the world's player height, in its units
// For the 3D Traveller (walking, idle, waving), also pass the loaders the world already has:
//   import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"; import { clone } from "three/addons/utils/SkeletonUtils.js";
//   showPeers(THREE, scene, warp, { height: 1.7, loader: new GLTFLoader(), clone });   // copy traveller.glb and traveller-moves.glb next to the kit
// other travellers appear as silhouettes carrying a ring in their colour, with their name
```

**Other engines:** subscribe and draw them your own way:

```js
warp.on("join",  ({ key, name, color }) => { /* create an avatar with this name and colour */ });
warp.on("state", ({ key, state }) => { /* move it toward state.position, turn to state.yaw */ });
warp.on("leave", ({ key }) => { /* remove it */ });
```

Travellers can choose to be **alone** (nobody sees them, they see nobody) from the kit's pill; keep that
switch reachable. If the world hides the pill, give it its own switch calling `warp.setSolo(true|false)`.

## 4. Publish the manifest
Create `/.well-known/warp.json` at the root of the site (see SPEC.md §2), with the world's real name,
its entry URL, a one-line description, a 16:9 preview image, its colour, its rating (`everyone`, `teen`
or `mature`, honestly) and `"arrival": { "returnPortal": true, "hotkey": "KeyP", "copresence": true|false }`
(`hotkey` is the `KeyboardEvent.code` you chose). Use `"warp": "0.0.1"`.
If the host cannot serve `/.well-known/`, put `warp.json` next to the world's page and tell the user.

## 5. Check
- Press the hotkey: the ring opens and the page goes to the Oasis with `?warp=…&from=…&name=…` in the address.
- Open the world with `?warp=0.2&from=https://example.org/&name=Test`: the arrival message shows, and Back leads to example.org.
- With copresence on, open the world in two browser windows: each sees the other.

## Rules
- Never put secrets in the page: the copresence key the user gives you is a public client key; nothing else.
- Treat every arrival parameter as untrusted text (the kit already cleans names and checks URLs).
- Do not send anything else about the player: no account ids, no emails, no analytics.
