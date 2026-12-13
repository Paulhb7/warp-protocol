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
