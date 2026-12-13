---
name: open-warp
description: Add the Agentic Open Warp Protocol to a browser world (three.js or any engine) so it joins The Warp, a network of worlds linked by rings. Adds a portal control and key that open a ring to the Oasis hub, an arrival ring with a way back, the traveller's name and colour carried from world to world, the /.well-known/warp.json manifest, and optionally copresence, the shared Traveller body and VR. Use when the user wants their world on The Warp or in the Oasis, asks for warp portals between worlds, or mentions the Open Warp Protocol.
---

# The Agentic Open Warp Protocol

Spec, kit and reference relay: https://github.com/Paulhb7/warp-protocol (v0.0.2).

## 0. Get the kit

Download the files next to the world's code (a `warp/` folder is fine), from `https://raw.githubusercontent.com/Paulhb7/warp-protocol/main/kit`:

- Every world: `warp-kit.js`, `warp-sound.js`, `oasis-sting.mp3`.
- three.js worlds, also: `warp-three.js`, `oasis-view.jpg`, and for the Traveller `warp-traveller.js`,
  `traveller.glb`, `traveller-moves.glb`.

```sh
mkdir -p warp && cd warp
for f in warp-kit.js warp-sound.js oasis-sting.mp3; do curl -fsSLO "https://raw.githubusercontent.com/Paulhb7/warp-protocol/main/kit/$f"; done
```

Where the ring leads (`NEXUS_URL` below): the hub the user names, or by default the Oasis, `https://the-oasis-ai.vercel.app/warp/`.

You are adding the **Agentic Open Warp Protocol** (v0.0.2, see SPEC.md) to a browser world, so it joins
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
- The kit shows a small "⟁ Oasis" pill bottom-left (the **portal control**: the protocol requires it on
  every screen, touch screens included; never remove it), an "Arrived from …" message with a Back button,
  **the arrival portal** (a ring in the traveller's colour opens onto the world when they arrive through
  one; required) and the departure ring. Keep them. `await warp.arrived` if the world wants to start
  something once the portal has opened. If the world already
  shows its own arrival message or Back portal, pass `ui: { toast: false }` (the pill stays).
- If the world already has its own portals that navigate, check `warp.leaving` before starting one, so
  two departures never race; keep the world's portals as they are otherwise.

## Arriving from the Oasis, leaving for it (three.js worlds)

The kit ships the Oasis's own way in and out, so every world feels like the same network:
- **Arrival**: the kit opens a ring onto the world and plays the Oasis's five-second theme (`oasis-sting.mp3`,
  next to the kit; `sting: false` to leave it out). Nothing to add.
- **Departure**: in a three.js world, give the kit the Oasis's portal: pressing P (or the ⟁ Oasis button)
  then opens a ring in the world, like an eye, the Oasis seen through it, and the view goes through.

```js
import { oasisPortal } from "./warp-three.js";   // + oasis-view.jpg next to it
const warp = init({ /* ... */, portal: oasisPortal(THREE, scene, camera, {
  at: () => /* a THREE.Vector3 a few steps ahead of the player, at head height */,
}) });
```

While `window.__warpLeaving` is true the world must not move its camera (the portal flies it).

## The Traveller: let them explore as the Traveller (optional)

If the world has a player character or a walking camera, ask the user whether travellers should explore
it **as the Traveller**, the protocol's shared body (SPEC.md §5). If yes (three.js):

```js
import { makeTraveller, loadTravellerModel, HEIGHT } from "./warp-traveller.js";   // + traveller.glb, traveller-moves.glb
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"; import { clone } from "three/addons/utils/SkeletonUtils.js";
await loadTravellerModel({ loader: new GLTFLoader(), clone, THREE });
const body = makeTraveller(THREE, warp.traveller.color, { scale: PLAYER_HEIGHT / HEIGHT });
scene.add(body.group);
// each frame: body.group.position / rotation.y from the player, then
body.update(dt, seconds, speed);   // speed 0..1: 0 standing, it walks, then runs
```

Put the camera behind it (third person) and keep the world's own controls. Add `"avatar": "traveller"`
to `arrival` in the manifest. If the world keeps its own body (a ship, a car), add `"avatar": "own"` and
carry the traveller's colour on it.

## Copresence: the world's choice, on its own relay

Copresence is optional: **ask the user whether they want it**. Seeing other travellers needs a relay,
and **each world hosts its own** (the Warp does not pay for other worlds). If yes:
1. Copy `relay/` from https://github.com/Paulhb7/warp-protocol into the project.
2. Set `ALLOWED_ORIGINS` in its `wrangler.toml` to the world's origin.
3. Ask the user to run `npx wrangler deploy` in `relay/` (they log in to their own Cloudflare account;
   never ask for their credentials). It prints the relay's address, `https://warp-relay.<them>.workers.dev`.
4. Use `wss://` + that host as `COPRESENCE`, and add `"copresence": true, "relay": "wss://..."` to
   `arrival` in the manifest.
Without a relay, set `copresence: false` and `"copresence": false`: the portal and the identity still work.

## VR (optional, three.js with WebXR)

If the user wants the world in a headset:

```js
import { warpXR } from "./warp-three.js";
renderer.xr.enabled = true;                         // and draw with renderer.setAnimationLoop(...)
let xr = null;
const warp = init({ /* ... */, xr: () => xr?.mode() ?? "" });   // portal links say "xr=immersive-vr"
xr = warpXR(THREE, renderer, scene, camera, warp);  // Enter VR, the session continued across portals,
                                                    // B / Y opens the portal, the arrival ring in the headset
```

Add `"xr": ["immersive-vr"]` to `arrival`. In a headset never move the camera on its own (no flying
arrivals), and keep the world's locomotion as it is.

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
(`hotkey` is the `KeyboardEvent.code` you chose; add `avatar`, `relay` and `xr` as above). Use `"warp": "0.0.2"`.
If the host cannot serve `/.well-known/`, put `warp.json` next to the world's page and tell the user.

## 5. Check
- Press the hotkey: the ring opens and the page goes to the Oasis with `?warp=…&from=…&name=…` in the address.
- Open the world with `?warp=0.0.2&from=https://example.org/&name=Test&color=38bdf8`: a blue ring opens
  onto the world, the arrival message shows, and Back leads to example.org.
- The "⟁ Oasis" control is visible on a phone-sized window too.
- With copresence on, open the world in two browser windows: each sees the other.

## Rules
- Never put secrets in the page: the copresence key the user gives you is a public client key; nothing else.
- Treat every arrival parameter as untrusted text (the kit already cleans names and checks URLs).
- Do not send anything else about the player: no account ids, no emails, no analytics.
