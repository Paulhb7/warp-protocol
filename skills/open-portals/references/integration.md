# Manual integration for a site with its own UI

These instructions cover custom controls, optional copresence and the shared
Traveller on independently hosted pages. Retain the game's own controls and styling.

Use the version of the kit distributed with your project or download the
modules you need from [the Oasis](https://the-oasis-ai.vercel.app/kit/warp-kit.js)
and its sibling module URLs. Keep their relative paths together. Review
third-party code before using it. The optional model and destination image
need their own reuse rights. The portable world does not require either.

### 1. Load the kit
Add the kit as an ES module (copy `warp-kit.js` with `warp-sound.js`, and `warp-three.js` with `warp-traveller.js` if the world
uses three.js, next to the world's code, or import them from the URL the user gives you). Before adding
code, check the names the world already declares so yours don't clash (`warp`, `init`, `showPeers`):

```js
import { init } from "./warp-kit.js";
```

### 2. Start it once the world is running

```js
const warp = init({
  nexus: "https://the-oasis-ai.vercel.app/?expanse",
  hotkey: "KeyP",              // pick a key the world does not already use (check its key handlers)
  copresence: false, // opt into a relay only when needed
  // Where an avatar of the local traveller should STAND, in the world's own units (feet on the
  // ground); called up to 10 times a second, keep it cheap.
  getState: () => ({ position: [player.x, groundY, player.z], yaw: player.yaw }),
});
```

For solo play, omit `getState`. For copresence, use the actual position of
the traveller’s feet and heading in radians. A gallery may use the point
on the ground below the camera. Set `copresence` to the URL of the
world’s own relay if the author opts in.

The control identifies its destination. Keep the destination and an
explicit way back visible on touchscreens too. Use `await warp.arrived`
to wait for the arrival effect and `warp.leaving` to avoid starting
two crossings. The optional sound files are `warp-sound.js` and
`oasis-sting.mp3`. Set `sound: false` for silence.
The lightweight starter omits the optional GLB files, preview image and relay.
Use the hosted script or supply licensed assets for those features.

### Optional three.js departure effect for desktop

`oasisPortal` is the historical name of the desktop effect. To use it,
include `warp-three.js` and `warp-traveller.js`, supply a view of your
destination, and pass the result in your single call to `init`.

```js
import { oasisPortal } from "./warp-three.js";
const portal = oasisPortal(THREE, scene, camera, { image: "./my-destination.jpg" });
const warp = init({ portal, nexus: "https://the-oasis-ai.vercel.app/?expanse" });
```

This desktop effect controls the camera during the crossing. Suspend the
world’s desktop camera controls when `warp.leaving` is true. In immersive
mode the kit draws a separate ring and leaves the tracked camera alone.

### Optional shared avatar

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

### Optional copresence with a dedicated relay

Enable shared presence only when the creator wants it. Each world hosts
its own relay. For a solo world, leave `copresence` false. The portal and
traveller identity work without a relay.

1. Copy the [reference relay](https://github.com/Paulhb7/warp-protocol/tree/main/relay)
   into the project. Set `ALLOWED_ORIGINS` in its `wrangler.toml` to the world's origin.
2. With the creator's permission, deploy from `relay/` using `npx wrangler deploy`
   under their Cloudflare account. Keep credentials out of the conversation.
3. Pass the resulting secure WebSocket URL to `init({copresence: relayUrl})`
   and declare `"copresence": true` and `"relay": "wss://..."` in `arrival`.

### Optional VR in a standalone three.js world

Keep the existing render loop on `renderer.setAnimationLoop`. Add these
options to the same `init` call as the other controls.

```js
import { warpXR } from "./warp-three.js";
renderer.xr.enabled = true;
let xr;
const warp = init({ nexus: "https://the-oasis-ai.vercel.app/?expanse", xr: () => xr?.mode() ?? "" });
xr = warpXR(THREE, renderer, scene, camera, warp);
```

- Test in a secure context on the intended devices. Add `"xr": ["immersive-vr"]`
  to `arrival` when VR works. The helper offers an entry button on a compatible
  browser. A page may need a new session and a new user gesture on arrival.
- B or Y opens the portal on Quest Touch. The same controller can hold its
  grip continuously for one second. Pass `{squeeze: false}` as the last
  argument to reserve the grip for your own controls.
- A custom entry button can use `{button: false}`, `await xr.supported`,
  `await xr.enter()` on click, and `await xr.exit()`. Handle a false result
  from `enter` by keeping the page usable on screen. Run `await xr.dispose()`
  and `warp.destroy()` when removing the world.
- Leave the projection and view matrices to the runtime. Never move a
  player’s tracked head to dramatize a crossing. Test recentering, loss
  of tracking, seated use and the way back. This helper implements VR.
  A site offering mixed reality implements and verifies it separately.

### 3. Show the other travellers (only if copresence is on)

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

### 4. Prepare the manifest

Check the [schema](https://the-oasis-ai.vercel.app/kit/warp.schema.json) and
validate the result in the [studio](https://the-oasis-ai.vercel.app/kit/studio/).
Create `/.well-known/warp.json` at the root of the site (see SPEC.md §2), with the world's real name,
its entry URL, a one-line description, a 16:9 preview image, its colour, its rating (`everyone`, `teen`
or `mature`, honestly) and `"arrival": { "returnPortal": true, "hotkey": "KeyP", "copresence": true|false }`
(`hotkey` is the `KeyboardEvent.code` you chose; add `avatar`, `relay` and `xr` as above). Use `"warp": "0.0.2"`.
The community studio accepts `everyone` and `teen`. If the host cannot serve `/.well-known/`, put `warp.json` next to the world's page and tell the user.

### 5. Check
- Press the hotkey: the ring opens and the page goes to The Expanse with a Warp ticket. The destination reads the ticket and tidies the address.
- Open the world with `?warp=0.0.2&from=https://example.org/&name=Test&color=38bdf8`: a blue ring opens
  onto the world, the arrival message shows, and Back leads to example.org.
- The portal control is visible on a phone-sized window too.
- With copresence on, open the world in two browser windows: each sees the other.

## Rules
- Never put secrets in the page: the copresence key the user gives you is a public client key; nothing else.
- Treat every arrival parameter as untrusted text (the kit already cleans names and checks URLs).
- Do not send anything else about the player: no account ids, no emails, no analytics.
