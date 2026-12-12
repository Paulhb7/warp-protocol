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

// The Traveller in 3D (traveller.glb next to this file: a hooded traveller in a night-blue cloak, rigged,
// with a walk). Load it once; every Traveller made afterwards uses it, its embroidered trim in its own
// colour. Without it (or if it fails to load) Travellers are the light silhouette below.
//   await loadTravellerModel({ loader: new GLTFLoader().setDRACOLoader(draco), clone: SkeletonUtils.clone, THREE });
let model = null;
const ARMS = ["LeftArm", "RightArm", "LeftForeArm", "RightForeArm"];
export const HEIGHT = 2.8;   // the 3D Traveller's height in metres: tall, so they read well beside the rings
export const ARM_OPEN = 0.24;  // radians the arms hang away from the body
// the wrists: the model has no finger bones, so the hands are turned and sized to read as relaxed
export const HAND = { tilt: 0, turn: 1.35, bend: 0.1, size: 0.85 };
// The cloak's cloth: how much lighter, which tint, and a sheen of light on its edges (fresnel), in the
// traveller's colour or in its own. "indigo" is the default; "night" is the model as made; "dusk" a lighter blue.
export const CLOAKS = {
  night: { gain: 1, tint: [1, 1, 1], sheen: 0, own: 0 },
  dusk: { gain: 2.4, tint: [0.92, 1.0, 1.12], sheen: 0.5, own: 0 },
  indigo: { gain: 2.1, tint: [1.2, 0.95, 1.5], sheen: 0.9, own: 1 },
};
// The wind: one for every Traveller in the page, which lifts the cloak (more at the hem than at the
// shoulders) in gusts. setWind({ strength: 0 }) for still air.
const wind = { windTime: { value: 0 }, windDir: { value: null }, windStrength: { value: 1 }, windBase: { value: 0 }, windHeight: { value: 1 } };
export function setWind({ direction, strength } = {}) { if (direction && wind.windDir.value) wind.windDir.value.set(...direction).normalize(); if (Number.isFinite(strength)) wind.windStrength.value = strength; }
let cloakStyle = "indigo";   // the Traveller's cloak: indigo, its edges lit in the traveller's colour
export function setCloakStyle(name) { if (CLOAKS[name]) cloakStyle = name; }
export async function loadTravellerModel({ loader, clone, THREE, url = new URL("./traveller.glb", import.meta.url).href, timeout = 8000 }) {
  try {
    const gltf = await Promise.race([loader.loadAsync(url), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), timeout))]);
    const clip = gltf.animations[0];
    // measure it once, standing, to stand it 1.7 m tall with its feet on the ground
    const probe = clone(gltf.scene), mixer = new THREE.AnimationMixer(probe);
    if (clip) { mixer.clipAction(clip).play(); mixer.update(0); }
    probe.updateMatrixWorld(true);
    const box = new THREE.Box3();
    probe.traverse((o) => {   // a skinned mesh is measured posed by its skeleton
      if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); }
      else if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); }
    });
    const k = HEIGHT / Math.max(0.01, box.max.y - box.min.y);
    // the arms' mean pose over the walk, to swing them wider than the cloak lets them show
    const armMean = {}, armFwd = {}, armStand = {}, armOut = {};
    if (clip) for (const name of ARMS) {
      const bone = probe.getObjectByName(name); if (!bone) continue;
      const sum = new THREE.Vector4(), q = new THREE.Quaternion();
      for (let i = 0; i < 12; i++) { mixer.setTime((i / 12) * clip.duration); q.copy(bone.quaternion); if (i && q.dot(armMean[name] ?? bone.quaternion) < 0) q.set(-q.x, -q.y, -q.z, -q.w); sum.add(new THREE.Vector4(q.x, q.y, q.z, q.w)); armMean[name] ??= q.clone(); }
      sum.normalize(); armMean[name] = new THREE.Quaternion(sum.x, sum.y, sum.z, sum.w);
    }
    // how fast the walk moves over the ground (metres a second at full size), so feet never slide
    let stride = 0;
    if (clip) {
      const lf = probe.getObjectByName("LeftFoot"), rf = probe.getObjectByName("RightFoot"), a = new THREE.Vector3(), b = new THREE.Vector3();
      for (let i = 0; lf && rf && i < 48; i++) { mixer.setTime((i / 48) * clip.duration); probe.updateMatrixWorld(true); lf.getWorldPosition(a); rf.getWorldPosition(b); stride = Math.max(stride, Math.abs(a.z - b.z), Math.abs(a.x - b.x)); }
    }
    const pace = clip && stride ? (2 * stride * k) / clip.duration : 1.3;   // two steps a cycle
    // standing: the moment of the walk where the feet pass each other under the body, arms by the sides
    let standT = 0;
    if (clip) {
      const lf = probe.getObjectByName("LeftFoot"), rf = probe.getObjectByName("RightFoot"), a = new THREE.Vector3(), b = new THREE.Vector3();
      let best = Infinity;
      for (let i = 0; i < 48; i++) {
        const tt = (i / 48) * clip.duration; mixer.setTime(tt); probe.updateMatrixWorld(true);
        if (!lf || !rf) break;
        lf.getWorldPosition(a); rf.getWorldPosition(b); const d = Math.hypot(a.z - b.z, a.y - b.y);
        if (d < best) { best = d; standT = tt; }
      }
      // the rotation that lifts each upper arm outward, sideways from the body, in the arm's own frame
      mixer.setTime(standT); probe.updateMatrixWorld(true);
      for (const name of ["LeftArm", "RightArm"]) {
        const bone = probe.getObjectByName(name); if (!bone) continue;
        const side = Math.sign(bone.getWorldPosition(new THREE.Vector3()).x) || 1;
        const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
        const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * ARM_OPEN);
        armOut[name] = parent.clone().invert().multiply(turn).multiply(parent);
      }
      for (const name of ARMS) {   // the arms at that moment, and a little later, for a gentle sway at rest
        const bone = probe.getObjectByName(name); if (!bone) continue;
        mixer.setTime(standT); armStand[name] = bone.quaternion.clone();
        mixer.setTime(standT + clip.duration * 0.12); armFwd[name] = bone.quaternion.clone();
      }
    }
    wind.windDir.value ??= new THREE.Vector3(0.8, 0, -0.6).normalize();
    wind.windBase.value = box.min.y; wind.windHeight.value = Math.max(0.01, box.max.y - box.min.y);
    model = { scene: gltf.scene, clip, clone, k, armMean, armFwd, armStand, armOut, standT, pace, offset: new THREE.Vector3(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k) };
    return true;
  } catch { return false; }
}
export const hasTravellerModel = () => Boolean(model);

function modelBody(THREE, tint) {
  const fit = new THREE.Group(), figure = model.clone(model.scene);
  fit.scale.setScalar(model.k); fit.position.copy(model.offset); fit.add(figure);
  const holder = new THREE.Group(); holder.rotation.y = Math.PI; holder.add(fit);   // the model faces +z; Travellers face -z
  const trimColor = { value: tint }, c = CLOAKS[cloakStyle];
  const cloak = { gain: { value: c.gain }, cloakTint: { value: new THREE.Vector3(...c.tint) }, sheen: { value: c.sheen }, own: { value: c.own } };
  figure.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    o.frustumCulled = false;   // a skinned walk moves outside its bind bounds: never cull it by mistake
    o.material = o.material.clone();
    o.material.onBeforeCompile = (sh) => {   // the light cyan trim of the cloth, in the traveller's colour
      sh.uniforms.trimColor = trimColor; Object.assign(sh.uniforms, cloak, wind);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float windTime, windStrength, windBase, windHeight; uniform vec3 windDir;")
        .replace("#include <skinning_vertex>", `#include <skinning_vertex>
          {   // the cloak in the wind: the hem moves most, the shoulders hardly; the feet stay put
            float h = clamp((transformed.y - windBase) / windHeight, 0.0, 1.0);
            float reach = pow(1.0 - h, 1.6) * smoothstep(0.02, 0.1, h);
            vec3 dir = normalize(transpose(mat3(modelMatrix)) * windDir);   // rotation and uniform scale: the transpose undoes the turn
            float gust = 0.55 + 0.45 * sin(windTime * 0.7 + transformed.x * 0.0) * sin(windTime * 0.31 + 1.3);
            float flutter = sin(windTime * 3.1 + transformed.y * 9.0 / windHeight + transformed.x * 7.0 / windHeight) * 0.35
                          + sin(windTime * 5.3 + transformed.z * 11.0 / windHeight) * 0.2;
            transformed += dir * windHeight * 0.08 * windStrength * reach * (gust + flutter * 0.5);
            transformed.y += windHeight * 0.012 * windStrength * reach * flutter;
          }`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 trimColor, cloakTint; uniform float gain, sheen, own;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          float trimMask = smoothstep(0.32, 0.55, diffuseColor.b) * smoothstep(0.06, 0.2, diffuseColor.b - diffuseColor.r) * smoothstep(0.3, 0.55, diffuseColor.g);
          vec3 trimmed = trimColor * (0.55 + dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
          diffuseColor.rgb = mix(min(diffuseColor.rgb * gain * cloakTint, vec3(1.0)), trimmed, trimMask);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          float edgeLight = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
          vec3 sheenColor = mix(vec3(0.62, 0.72, 1.0), trimColor, own);
          totalEmissiveRadiance = trimColor * trimMask * 1.4 + diffuseColor.rgb * 0.06 + sheenColor * edgeLight * sheen * (1.0 - trimMask);`);
    };
    o.material.customProgramCacheKey = () => "warp-traveller-cloak-wind";
  });
  const mixer = new THREE.AnimationMixer(figure);
  // standing: the walk held at the moment the feet pass (arms by the sides), blended with the walk
  let walk = null, stand = null;
  if (model.clip) {
    walk = mixer.clipAction(model.clip); walk.play(); walk.time = Math.random() * model.clip.duration; walk.setEffectiveWeight(0);
    stand = mixer.clipAction(model.clip.clone()); stand.play(); stand.timeScale = 0; stand.time = model.standT;
  }
  const arms = Object.entries(model.armMean ?? {}).map(([name, mean]) => ({ bone: figure.getObjectByName(name), mean, fwd: model.armFwd[name], rest: new THREE.Quaternion(), bind: figure.getObjectByName(name)?.quaternion.clone(), fore: /ForeArm/.test(name), still: model.armStand[name], out: model.armOut[name], side: /Left/.test(name) ? 1 : -1 })).filter((a) => a.bone);
  // no finger bones: turn the wrists so the palms face the thighs, fingers falling naturally
  const hands = ["LeftHand", "RightHand"].map((name) => figure.getObjectByName(name)).filter(Boolean)
    .map((bone) => ({ bone, base: bone.quaternion.clone(), animated: Boolean(model.clip?.tracks.some((tr) => tr.name.startsWith(`${bone.name}.quaternion`))), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(HAND.tilt, (/Left/.test(bone.name) ? 1 : -1) * HAND.turn, (/Left/.test(bone.name) ? 1 : -1) * HAND.bend)) }));
  return { holder, fit, mixer, walk, stand, arms, hands, seed: Math.random() * 10 };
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
  const figure = model && look === "ink" ? modelBody(THREE, tint) : null;   // the 3D Traveller, when loaded
  if (figure) body.add(figure.holder);
  // a long cloak flaring to a hem with soft folds
  if (!figure && look !== "first" && look !== "ink") {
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
  if (figure) {}
  else if (look === "first" || look === "ink") {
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
  if (figure) {}
  else if (look === "first" || look === "ink") for (const s of [-1, 1]) {   // its thin arms
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.5, 4, 8), mat); arm.position.set(s * 0.25, 0.95, 0); arm.rotation.z = s * 0.18; body.add(arm); arms.push(arm);
  }
  else for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.24, 1.2, 0); body.add(arm); arms.push(arm);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.085, 0.62, 10), mat); sleeve.position.y = -0.31; sleeve.rotation.z = s * 0.1; arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mat); hand.position.set(s * 0.03, -0.66, 0); arm.add(hand);
  }
  // the ring of light, in the traveller's colour
  const ringMat = new THREE.MeshBasicMaterial({ color: tint.clone().multiplyScalar(2.2), toneMapped: false });
  const ringY = figure ? HEIGHT * 0.59 : 1.0;   // at the waist: higher on the tall 3D Traveller
  const ring = new THREE.Mesh(new THREE.TorusGeometry(figure ? HEIGHT * 0.2 : 0.44, 0.012, 8, 96), ringMat); ring.position.y = ringY; body.add(ring);
  const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(THREE), color: tint, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  light.scale.set(1.6, 1.6, 1); light.position.y = ringY; body.add(light);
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
      if (figure) {   // the walk, blended with standing still
        wind.windTime.value = t;
        if (figure.walk) {   // a full walk as soon as they move, its steps matched to how fast they really go
          const at = group.getWorldPosition(figure.at ??= new THREE.Vector3());
          if (figure.last && dt > 0) { const v = Math.hypot(at.x - figure.last.x, at.z - figure.last.z) / dt; figure.v = (figure.v ?? v) + (v - (figure.v ?? v)) * Math.min(1, dt * 8); }
          figure.last = (figure.last ?? new THREE.Vector3()).copy(at);
          const metres = figure.v ?? 0, size = group.getWorldScale(figure.sc ??= new THREE.Vector3()).x;
          const moving = metres > 0.15 * size || (speed > 0.05 && figure.v === undefined);
          figure.w = (figure.w ?? 0) + ((moving ? 1 : 0) - (figure.w ?? 0)) * Math.min(1, dt * 6);
          figure.walk.setEffectiveWeight(figure.w); figure.stand.setEffectiveWeight(1 - figure.w);
          figure.walk.timeScale = metres > 0.05 ? Math.max(0.5, Math.min(2.4, metres / (model.pace * size))) : 1;
        }
        figure.mixer.update(dt);
        const w = figure.w ?? 0, breath = Math.sin((t + figure.seed) * 1.25);
        for (const a of figure.arms) {
          // at rest: arms down by the sides, swaying a little; walking: the walk's swing, a little wider
          // at rest: the walk's own average arm, swaying a little; walking: the walk itself, a touch wider
          a.rest.copy(a.still ?? a.mean).slerp(a.fwd ?? a.mean, 0.18 * Math.sin((t + figure.seed) * 0.9 + a.side * 0.6));
          const swing = a.mean.clone().slerp(a.bone.quaternion, 1.25);
          a.bone.quaternion.copy(a.rest).slerp(swing, w);
          if (a.out) a.bone.quaternion.premultiply(a.out);   // arms away from the body
        }
        for (const h of figure.hands) { if (!h.animated) h.bone.quaternion.copy(h.base); h.bone.quaternion.multiply(h.turn); h.bone.scale.setScalar(HAND.size); }
        figure.fit.position.y = model.offset.y + breath * 0.004 * (1 - w);   // breathing
        ring.rotation.set(1.2 + Math.sin(t * 0.8) * 0.25, t * 1.4, 0.3);
        return;
      }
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
