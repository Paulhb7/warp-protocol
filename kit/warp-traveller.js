// The Warp · the Traveller: every traveller as a silhouette carrying a ring of light in their colour
// (the figure of "A moment of convergence"). Works in any three.js scene; nothing to load.
//   const t = makeTraveller(THREE, "#38bdf8"); scene.add(t.group);
//   each frame: t.update(dt, seconds, speed)   // speed 0..1 (0 = standing)
let glowTexture = null;
function glow(THREE) {
  if (glowTexture) return glowTexture;
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(c); return glowTexture;
}

export function makeTraveller(THREE, color = "#9fd3ff", { scale = 1, ink = 0x111a28, backlight = false } = {}) {
  const tint = new THREE.Color(color);
  // night-blue cloth with a rim of light in the traveller's colour: it reads from every side, never a
  // black hole, and works in worlds with or without lights
  const mat = new THREE.MeshStandardMaterial({ color: ink, roughness: 0.6, metalness: 0.15 });
  const rimColor = { value: tint.clone().lerp(new THREE.Color(0x9fd3ff), 0.35) };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = rimColor;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 rimColor;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float rim = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.4);
        totalEmissiveRadiance += rimColor * rim * 1.5 + vec3(0.025, 0.035, 0.06);`);
  };
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  // a long cloak flaring to a hem with soft folds
  const cloakGeo = new THREE.LatheGeometry([[0, 0.02], [0.33, 0.0], [0.31, 0.12], [0.27, 0.45], [0.22, 0.8], [0.19, 1.05], [0.2, 1.18], [0.17, 1.3], [0.1, 1.37], [0, 1.39]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const pos = cloakGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x), fold = Math.max(0, 0.6 - y) / 0.6;
    const k = 1 + (Math.sin(a * 7) * 0.05 + Math.sin(a * 13 + 1) * 0.02) * fold;
    pos.setXYZ(i, x * k, y, z * k * (y < 1.2 ? 0.86 : 1));
  }
  cloakGeo.computeVertexNormals();
  body.add(new THREE.Mesh(cloakGeo, mat));
  // the hood: wraps the head, open at the front on a face in shadow, its tip falling softly down the back
  const hoodMat = mat.clone(); hoodMat.side = THREE.DoubleSide; hoodMat.onBeforeCompile = mat.onBeforeCompile;
  const gap = 1.35;   // the opening, centred on the front (-z)
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 18, Math.PI * 1.5 + gap / 2, Math.PI * 2 - gap, 0, Math.PI * 0.8), hoodMat);
  hood.scale.set(0.96, 1.12, 1.1); hood.position.set(0, 1.52, 0.03); body.add(hood);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x02040a })); face.position.set(0, 1.5, -0.005); body.add(face);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 14, 1, true), hoodMat);
  tip.position.set(0, 1.36, 0.17); tip.rotation.x = 2.95; body.add(tip);   // lying down the back, never up
  // a soft cowl, in one piece from the hood down to the shoulders: no collar, no neck
  const cowl = new THREE.Mesh(new THREE.LatheGeometry([[0.13, 1.47], [0.15, 1.41], [0.19, 1.34], [0.25, 1.26], [0.29, 1.19], [0.3, 1.13]].map(([x, y]) => new THREE.Vector2(x, y)), 40), hoodMat);
  cowl.scale.set(1, 1, 0.82); body.add(cowl);
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.24, 1.2, 0); body.add(arm); arms.push(arm);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.085, 0.62, 10), mat); sleeve.position.y = -0.31; sleeve.rotation.z = s * 0.1; arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mat); hand.position.set(s * 0.03, -0.66, 0); arm.add(hand);
  }
  // the ring of light, in the traveller's colour
  const ringMat = new THREE.MeshBasicMaterial({ color: tint.clone().multiplyScalar(2.2), toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.012, 8, 96), ringMat); ring.position.y = 1.0; body.add(ring);
  const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(THREE), color: tint, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  light.scale.set(1.6, 1.6, 1); light.position.y = 1.0; body.add(light);
  // a soft glow behind, so the silhouette reads against a dark ground
  let back = null;
  if (backlight) {
    back = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(THREE), color: tint.clone().lerp(new THREE.Color(0x9fd3ff), 0.5), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    back.scale.set(2.2, 3.2, 1); back.position.set(0, 0.95, 0.25); back.renderOrder = -1; body.add(back);
  }
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshBasicMaterial({ map: glow(THREE), color: tint, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.02; group.add(pool);
  group.scale.setScalar(scale);
  let phase = Math.random() * 10;
  return {
    group,
    setColor(next) { tint.set(next); rimColor.value.copy(tint).lerp(new THREE.Color(0x9fd3ff), 0.35); ringMat.color.copy(tint).multiplyScalar(2.2); light.material.color.copy(tint); pool.material.color.copy(tint); back?.material.color.copy(tint).lerp(new THREE.Color(0x9fd3ff), 0.5); },
    update(dt, t, speed = 0) {
      phase += dt * (2 + speed * 3.2);
      const m = Math.min(1, speed);
      body.position.y = Math.abs(Math.sin(phase * 2)) * 0.03 * m;
      body.rotation.x = -0.05 * m;
      body.rotation.z = Math.sin(phase) * 0.02 * m;
      arms[0].rotation.x = Math.sin(phase) * 0.32 * m; arms[1].rotation.x = -Math.sin(phase) * 0.32 * m;
      ring.rotation.set(1.2 + Math.sin(t * 0.8) * 0.25, t * 1.4, 0.3);
    },
    dispose() { group.removeFromParent(); group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material.map !== glowTexture) o.material.dispose?.(); }); },
  };
}
