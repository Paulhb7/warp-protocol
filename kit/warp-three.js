// The Warp kit · three.js helper: draws the other travellers of a world (copresence) in a scene.
//   import * as THREE from "three"; import { showPeers } from "./warp-three.js";
//   showPeers(THREE, scene, warp);
// Each traveller is the Traveller (warp-traveller.js): a silhouette carrying a ring of light in their
// colour, with their name above, eased toward the last position they shared.
import { makeTraveller, loadTravellerModel, hasTravellerModel, HEIGHT } from "./warp-traveller.js";

function nameSprite(THREE, text, color) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 96;
  const g = c.getContext("2d");
  g.font = "500 40px ui-monospace, Menlo, monospace"; g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,.9)"; g.shadowBlur = 12; g.fillStyle = "#e8f1ff";
  g.fillText(text.toUpperCase().split("").join(" "), 256, 48);
  g.fillStyle = color; g.fillRect(236, 84, 40, 4);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sprite.scale.set(2.4, 0.45, 1);
  return sprite;
}

export function showPeers(THREE, scene, warp, { height = 1.7, scale = 1, loader = null, clone = null } = {}) {
  // with a GLTFLoader and SkeletonUtils.clone, peers are the 3D Traveller with its moves (kit/traveller.glb)
  if (loader && clone) loadTravellerModel({ loader, clone, THREE });
  const avatars = new Map();
  const add = ({ key, name, color }) => {
    if (avatars.has(key)) return;
    const w = makeTraveller(THREE, color, { scale: (height / (hasTravellerModel() ? HEIGHT : 1.6)) * scale });
    const label = nameSprite(THREE, name, color); label.position.y = 2.1; w.group.add(label);
    w.group.visible = false; scene.add(w.group);
    avatars.set(key, { g: w.group, w, label, target: null });
  };
  const remove = ({ key }) => {
    const a = avatars.get(key); if (!a) return;
    a.label.material.map.dispose(); a.label.material.dispose(); a.w.dispose();
    avatars.delete(key);
  };
  const offJoin = warp.on("join", add), offLeave = warp.on("leave", remove);
  const offState = warp.on("state", ({ key, state }) => { const a = avatars.get(key); if (a) a.target = state; });
  for (const [key, p] of warp.peers) add({ key, ...p });
  let raf = 0, last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000), k = 1 - Math.exp(-dt * 10); last = now;
    for (const a of avatars.values()) {
      if (!a.target) continue;
      const [x, y, z] = a.target.position;
      if (!a.g.visible) { a.g.position.set(x, y, z); a.g.visible = true; }
      const moving = Math.min(1, Math.hypot(x - a.g.position.x, z - a.g.position.z) * 3);
      a.g.position.x += (x - a.g.position.x) * k; a.g.position.y += (y - a.g.position.y) * k; a.g.position.z += (z - a.g.position.z) * k;
      a.g.rotation.y += ((a.target.yaw ?? 0) - a.g.rotation.y) * k;
      a.w.update(dt, now / 1000, moving);
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); offJoin(); offLeave(); offState(); for (const key of [...avatars.keys()]) remove({ key }); };
}

/**
 * VR (SPEC.md §7): an "Enter VR" button when the browser has a headset, the immersive session continued
 * across a portal when the browser grants it (`sessiongranted`, Meta Quest Browser), a portal opened with
 * a controller (B or Y, or a long squeeze) and an arrival ring in the headset, where the page's overlay
 * cannot be seen. Needs `renderer.xr.enabled = true` and the frame loop on `renderer.setAnimationLoop`.
 *   const xr = warpXR(THREE, renderer, scene, camera, warp);   // then init({ ..., xr: xr.mode })
 * @returns {{ mode: () => string, supported: Promise<boolean>, dispose: () => void }}
 */
export function warpXR(THREE, renderer, scene, camera, warp, { button = true } = {}) {
  const MODE = "immersive-vr", options = { optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking"] };
  const xr = navigator.xr;
  let session = null, el = null;
  const start = async () => {
    if (session || !xr) return;
    try { session = await xr.requestSession(MODE, options); } catch { return; }
    session.addEventListener("end", () => { session = null; if (el) el.textContent = "ENTER VR"; });
    await renderer.xr.setSession(session);
    if (el) el.textContent = "EXIT VR";
    if (warp.arrival.arrived) ring3d(warp.traveller.color);
  };
  // the previous world's session continues here without a click, where the browser allows it
  const granted = () => start();
  xr?.addEventListener?.("sessiongranted", granted);
  const supported = xr?.isSessionSupported ? xr.isSessionSupported(MODE).catch(() => false) : Promise.resolve(false);
  supported.then((yes) => {
    if (!yes || !button) return;
    el = document.createElement("button");
    el.textContent = "ENTER VR";
    el.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483000;padding:9px 15px;border-radius:999px;background:rgba(1,4,12,.6);border:1px solid rgba(159,211,255,.45);color:#e8f1ff;font:500 10px ui-monospace,Menlo,monospace;letter-spacing:.25em;cursor:pointer;backdrop-filter:blur(6px)";
    el.onclick = () => (session ? session.end() : start());
    document.body.appendChild(el);
    // arriving from a headset (xr=immersive-vr) where the session could not continue: one tap to go back in
    if (warp.arrival.xr === MODE) { el.textContent = "CONTINUE IN VR"; el.style.borderColor = warp.traveller.color; }
  });
  // in the headset the page's portal button cannot be pressed: B or Y, or a squeeze held for a second
  let held = 0, rafPoll = 0, lastPoll = performance.now();
  const poll = (now) => {
    const dt = (now - lastPoll) / 1000; lastPoll = now;
    if (session) {
      let squeeze = false, press = false;
      for (const src of session.inputSources) {
        const b = src.gamepad?.buttons ?? [];
        if (b[5]?.pressed || b[4]?.pressed && src.handedness === "left") press = true;   // B (right) or Y (left)
        if (b[1]?.pressed) squeeze = true;
      }
      held = squeeze ? held + dt : 0;
      if ((press || held > 1) && !warp.leaving) { ring3d(warp.traveller.color, true); warp.openPortal(); }
    }
    rafPoll = requestAnimationFrame(poll);
  };
  rafPoll = requestAnimationFrame(poll);
  // a ring of light a few steps ahead: opening onto the world on arrival, or swallowing the view on departure
  function ring3d(color, leaving = false) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 12, 96), mat);
    const view = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;
    const ahead = new THREE.Vector3(0, 0, -2.2).applyQuaternion(view.getWorldQuaternion(new THREE.Quaternion()));
    ring.position.copy(view.getWorldPosition(new THREE.Vector3())).add(ahead);
    ring.lookAt(view.getWorldPosition(new THREE.Vector3()));
    scene.add(ring);
    const t0 = performance.now(), ms = leaving ? 1100 : 1600;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      ring.scale.setScalar(leaving ? 0.2 + 1.6 * e : 0.05 + 4 * e);
      if (!leaving) ring.position.lerp(view.getWorldPosition(new THREE.Vector3()), 0.02);   // it passes over you
      mat.opacity = leaving ? 1 : 1 - k;
      if (k < 1) requestAnimationFrame(step); else { scene.remove(ring); ring.geometry.dispose(); mat.dispose(); }
    };
    requestAnimationFrame(step);
  }
  return {
    mode: () => (renderer.xr.isPresenting ? MODE : ""),
    supported,
    dispose() { cancelAnimationFrame(rafPoll); xr?.removeEventListener?.("sessiongranted", granted); el?.remove(); session?.end(); },
  };
}
