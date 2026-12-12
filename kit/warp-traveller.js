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

export const LOOKS = ["ink", "hood", "first", "classic", "hood-down", "visor", "scarf", "hat"];   // "ink" is the Traveller's own look
export function makeTraveller(THREE, color = "#9fd3ff", { scale = 1, ink = 0x111a28, backlight = false, look = "ink" } = {}) {
  const tint = new THREE.Color(color);
  // night-blue cloth with a rim of light in the traveller's colour: it reads from every side, never a
  // black hole, and works in worlds with or without lights
  // "ink" is the very first Traveller: a black silhouette, lit only by the glow of its ring
  const mat = look === "ink" ? new THREE.MeshBasicMaterial({ color: 0x020409 }) : new THREE.MeshStandardMaterial({ color: ink, roughness: 0.6, metalness: 0.15 });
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
  if (look !== "first" && look !== "ink") {
  const cloakGeo = new THREE.LatheGeometry([[0, 0.02], [0.33, 0.0], [0.31, 0.12], [0.27, 0.45], [0.22, 0.8], [0.19, 1.05], [0.2, 1.18], [0.17, 1.3], [0.1, 1.37], [0, 1.39]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const pos = cloakGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x), fold = Math.max(0, 0.6 - y) / 0.6;
    const k = 1 + (Math.sin(a * 7) * 0.05 + Math.sin(a * 13 + 1) * 0.02) * fold;
    pos.setXYZ(i, x * k, y, z * k * (y < 1.2 ? 0.86 : 1));
  }
  cloakGeo.computeVertexNormals();
  body.add(new THREE.Mesh(cloakGeo, mat));
  }
  // The head, in one of five looks (`look`): soft hood, hood down, visor helmet, scarf, wanderer's hat.
  const hoodMat = mat.clone(); hoodMat.side = THREE.DoubleSide; hoodMat.onBeforeCompile = mat.onBeforeCompile;
  const glowMat = new THREE.MeshBasicMaterial({ color: tint.clone().multiplyScalar(1.6), toneMapped: false });
  const lathe = (pts, m, seg = 40) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), m);
  const add = (mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); body.add(mesh); return mesh; };
  const shoulders = () => { const c = lathe([[0.12, 1.45], [0.15, 1.39], [0.2, 1.32], [0.26, 1.24], [0.29, 1.17], [0.3, 1.12]], hoodMat); c.scale.set(1, 1, 0.82); return add(c); };
  const head = (r = 0.105) => add(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat), 0, 1.53, 0);
  const shadowFace = () => add(new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 12), new THREE.MeshBasicMaterial({ color: 0x02040a })), 0, 1.52, -0.01);
  const scarfParts = [];
  if (look === "first" || look === "ink") {
    // the very first Traveller, from the vision's prototype: a plain cloak, a round head, a rounded hood
    body.add(lathe([[0, 0], [0.34, 0.02], [0.3, 0.35], [0.23, 0.8], [0.2, 1.12], [0.2, 1.24], [0.12, 1.36], [0, 1.4]], mat, 24));
    head(0.13);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), mat); hood.scale.set(1, 0.9, 1.15); add(hood, 0, 1.55, 0.04);
  } else if (look === "classic") {
    // the first Traveller: shoulders, a small head under a soft hood that falls back; cloth all round
    const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat); mantle.scale.set(1.12, 0.55, 0.8); add(mantle, 0, 1.2, 0);
    head(0.105).position.set(0, 1.5, -0.01);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 14), mat); cap.scale.set(1, 1.02, 1.2); add(cap, 0, 1.52, 0.035);
    const fall = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat); fall.scale.set(0.085, 0.15, 0.045); fall.rotation.x = -0.25; add(fall, 0, 1.39, 0.125);   // the hood's fold, lying on the back
  } else if (look === "hood") {
    // a soft hood, rounded at the back, open at the front on a face in shadow
    const gap = 1.3;
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 20, Math.PI * 1.5 + gap / 2, Math.PI * 2 - gap, 0, Math.PI * 0.82), hoodMat);
    hood.scale.set(0.98, 1.08, 1.08); add(hood, 0, 1.53, 0.02); shadowFace(); shoulders();
  } else if (look === "hood-down") {
    // the hood lies folded on the shoulders; the head is bare
    head(0.108); shoulders();
    const fold = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 12, 40, Math.PI * 1.3), hoodMat); fold.rotation.set(Math.PI / 2, 0, Math.PI * 1.35); fold.scale.set(1, 1.05, 0.8); add(fold, 0, 1.37, 0.03);
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), hoodMat); back.scale.set(1.05, 0.55, 0.7); add(back, 0, 1.33, 0.13);
  } else if (look === "visor") {
    // a sleek helmet; a visor of dark glass across the eyes, its edges drawn in light of the traveller's
    // colour; a thin seam of light down the back of the helmet
    const helm = new THREE.Group(); helm.scale.set(0.92, 1.08, 1.04); add(helm, 0, 1.53, 0);
    helm.add(new THREE.Mesh(new THREE.SphereGeometry(0.125, 32, 20), mat));
    const PHI0 = Math.PI * 1.5 - 0.95, PHIL = 1.9, T0 = Math.PI * 0.37, T1 = Math.PI * 0.56;
    helm.add(new THREE.Mesh(new THREE.SphereGeometry(0.1275, 40, 12, PHI0, PHIL, T0, T1 - T0),
      new THREE.MeshStandardMaterial({ color: 0x04070d, metalness: 0.9, roughness: 0.08, envMapIntensity: 1.6 })));
    const on = (R, phi, theta) => new THREE.Vector3(-R * Math.cos(phi) * Math.sin(theta), R * Math.cos(theta), R * Math.sin(phi) * Math.sin(theta));
    const line = (pts, w) => helm.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, w, 6), glowMat));
    const arc = (theta, R) => Array.from({ length: 25 }, (_, i) => on(R, PHI0 + (PHIL * i) / 24, theta));
    line(arc(T0, 0.1285), 0.0035); line(arc(T1, 0.1285), 0.005);                                  // the visor's edges
    line(Array.from({ length: 17 }, (_, i) => on(0.1265, Math.PI / 2, Math.PI * (0.22 + 0.5 * i / 16))), 0.003);   // the back seam
    const collar = lathe([[0.075, 1.43], [0.1, 1.39], [0.17, 1.33], [0.25, 1.25], [0.29, 1.18], [0.3, 1.13]], mat); collar.scale.set(1, 1, 0.82); add(collar);
    const neckLight = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.005, 6, 40), glowMat); neckLight.rotation.x = Math.PI / 2; add(neckLight, 0, 1.427, 0);
  } else if (look === "scarf") {
    // a long scarf wound round the neck, its end floating behind
    head(0.105);
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.05, 12, 36), glowMat.clone()); wrap.material.color.copy(tint).multiplyScalar(0.9); wrap.rotation.x = Math.PI / 2; wrap.scale.set(1, 0.95, 1.2); add(wrap, 0, 1.41, 0);
    const shape = new THREE.Shape(); shape.moveTo(-0.05, 0); shape.lineTo(0.05, 0); shape.lineTo(0.04, -1); shape.lineTo(-0.04, -1);
    const tail = new THREE.Mesh(new THREE.ShapeGeometry(shape, 1), wrap.material.clone()); tail.material.side = THREE.DoubleSide;
    const tailGeo = new THREE.PlaneGeometry(0.1, 0.85, 1, 16); tail.geometry.dispose(); tail.geometry = tailGeo;
    add(tail, 0.06, 1.0, 0.2); scarfParts.push(tail);
    const collar = lathe([[0.1, 1.39], [0.18, 1.32], [0.26, 1.24], [0.3, 1.16]], mat); collar.scale.set(1, 1, 0.82); add(collar);
  } else {
    // the wanderer: a wide-brimmed hat over a face in shadow
    head(0.1);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.018, 48), hoodMat); add(brim, 0, 1.6, 0);
    const crown = lathe([[0.13, 1.6], [0.12, 1.68], [0.1, 1.74], [0.0, 1.76]], hoodMat); add(crown);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.012, 8, 40), glowMat); band.rotation.x = Math.PI / 2; add(band, 0, 1.625, 0);
    shoulders();
  }
  const arms = [];
  if (look === "first" || look === "ink") for (const s of [-1, 1]) {   // its thin arms
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.5, 4, 8), mat); arm.position.set(s * 0.25, 0.95, 0); arm.rotation.z = s * 0.18; body.add(arm); arms.push(arm);
  }
  else for (const s of [-1, 1]) {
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
      for (const p of scarfParts) p.rotation.set(0.35 + 0.35 * m + Math.sin(t * 3) * 0.08, Math.sin(t * 1.7) * 0.15, Math.sin(t * 2.3) * 0.1);
    },
    dispose() { group.removeFromParent(); group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material.map !== glowTexture) o.material.dispose?.(); }); },
  };
}
