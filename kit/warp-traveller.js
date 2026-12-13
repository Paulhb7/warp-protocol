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
export const HEIGHT = 2.8;   // the 3D Traveller's height in metres: tall, so they read well beside the rings
// how much the arms are drawn toward the body, in radians, standing and moving (0: as animated)
let armTuck = 0.025;   // chosen between "as animated" and 0.05
export function setArmTuck(radians) { if (Number.isFinite(radians)) armTuck = Math.max(0, Math.min(0.3, radians)); }
export const ARM_OPEN = 0;   // radians the arms hang away from the body  // radians the arms hang away from the body
// The cloak's cloth: how much lighter, which tint, and a sheen of light on its edges (fresnel), in the
// traveller's colour or in its own. "indigo" is the default; "night" is the model as made; "dusk" a lighter blue.
export const CLOAKS = {
  night: { gain: 1, tint: [1, 1, 1], sheen: 0, own: 0 },
  dusk: { gain: 2.4, tint: [0.92, 1.0, 1.12], sheen: 0.5, own: 0 },
  indigo: { gain: 2.1, tint: [1.2, 0.95, 1.5], sheen: 0.45, own: 1 },
};
// The wind: one for every Traveller in the page, which lifts the cloak (more at the hem than at the
// shoulders) in gusts. setWind({ strength: 0 }) for still air.
const wind = { windTime: { value: 0 }, windDir: { value: null }, windStrength: { value: 1 }, windBase: { value: 0 }, windHeight: { value: 1 } };
export function setWind({ direction, strength } = {}) { if (direction && wind.windDir.value) wind.windDir.value.set(...direction).normalize(); if (Number.isFinite(strength)) wind.windStrength.value = strength; }
// the hands: shown, or kept inside the sleeves (the model has no fingers; hidden, the walk reads calmer)
let showHands = true;
export function setHands(show) { showHands = Boolean(show); }
// how solid the Traveller is: "veil" by default (see-through, its edges melting into the air), "halo" (a
// blurred shell of light around it), "mist" (its outline shimmers, grain by grain), "none" (as modelled).
// Other travellers drawn as ghosts stay fainter still.
let softStyle = "veil";
export function setSoftness(name) { if (["veil", "halo", "mist"].includes(name)) softStyle = name; else if (name === "none") softStyle = null; }
let cloakStyle = "indigo";   // the Traveller's cloak: indigo, its edges lit in the traveller's colour
export function setCloakStyle(name) { if (CLOAKS[name]) cloakStyle = name; }
// The moves: the walk comes with the model; idle, run, look, wave and dance come from traveller-moves.glb
// (models made on the same skeleton), cleaned to sit on this body.
const MOVES = ["idle_a", "idle_b", "idle_c", "run", "run_3", "run_fast", "walk_quick", "walk_two", "look", "wave", "dance", "jump"];
// three calm ways to stand still; setIdleStyle("a" | "b" | "c") before the model loads
let idleStyle = "a";
export function setIdleStyle(name) { if (/^[abc]$/.test(name)) idleStyle = name; }
// which walk and run: walk "two" (Walking_2), "quick" or "casual" (the model's own); run "2", "3" or "fast"
let walkStyle = "run", runStyle = "3";   // walking plays the run, slowed to the walking pace
export function setMoveStyle({ walk, run } = {}) { if (/^(casual|quick|two|run)$/.test(walk ?? "")) walkStyle = walk; if (/^(2|3|fast)$/.test(run ?? "")) runStyle = run; }
const CALM = { LeftArm: 0.55, RightArm: 0.55, LeftForeArm: 0.7, RightForeArm: 0.7, LeftHand: 0.9, RightHand: 0.9 };   // how much the arms keep still when walking
export async function loadTravellerModel({ loader, clone, THREE, url = new URL("./traveller.glb", import.meta.url).href, moves = new URL("./traveller-moves.glb", import.meta.url).href, timeout = 8000 }) {
  try {
    const timed = (job) => Promise.race([job, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), timeout))]);
    const [gltf, extra] = await Promise.all([timed(loader.loadAsync(url)), moves ? timed(loader.loadAsync(moves)).catch(() => null) : null]);
    const walk = gltf.animations[0];
    // measure it once, standing, to stand it HEIGHT tall with its feet on the ground
    const probe = clone(gltf.scene), mixer = new THREE.AnimationMixer(probe);
    probe.updateMatrixWorld(true);
    // arms away from the body: the rotation that lifts each upper arm outward, around the body's forward axis
    const armOut = {}, armIn = {};
    for (const name of ["LeftArm", "RightArm"]) {
      const bone = probe.getObjectByName(name); if (!bone) continue;
      const side = Math.sign(bone.getWorldPosition(new THREE.Vector3()).x) || 1;
      const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
      armOut[name] = parent.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * ARM_OPEN)).multiply(parent);
      armIn[name] = { parent, side };   // to bring the arm toward the body (setArmTuck)
    }
    if (walk) { mixer.clipAction(walk).play(); mixer.update(0); }
    probe.updateMatrixWorld(true);
    const box = new THREE.Box3();
    probe.traverse((o) => {   // a skinned mesh is measured posed by its skeleton
      if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); }
      else if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); }
    });
    const k = HEIGHT / Math.max(0.01, box.max.y - box.min.y);
    const clips = { walk };
    if (extra) {
      // keep their rotations and the hips' height (rescaled to this body); their bone offsets would bend ours
      const ours = probe.getObjectByName("Hips")?.position.y, theirs = extra.scene.getObjectByName("Hips")?.position.y;
      const ratio = ours && theirs ? ours / theirs : 1;
      for (const c of extra.animations) {
        const name = MOVES.find((m) => c.name.toLowerCase() === m); if (!name) continue;
        const tracks = c.tracks.filter((tr) => tr.name.endsWith(".quaternion") || tr.name === "Hips.position").map((tr) => {
          if (tr.name !== "Hips.position") return tr;
          const t2 = tr.clone(), v0 = [t2.values[0], t2.values[2]];
          for (let i = 0; i < t2.values.length; i += 3) { t2.values[i] = v0[0] * ratio; t2.values[i + 1] *= ratio; t2.values[i + 2] = v0[1] * ratio; }   // in place: height only
          return t2;
        });
        clips[name] = new THREE.AnimationClip(name, c.duration, tracks);
      }
    }
    clips.idle = clips[`idle_${idleStyle}`] ?? clips.idle_a ?? null;
    if (runStyle !== "2" && clips[`run_${runStyle}`]) clips.run = clips[`run_${runStyle}`];
    if (walkStyle === "run" && clips.run) clips.walk = clips.run;
    else if (walkStyle !== "casual" && clips[`walk_${walkStyle}`]) clips.walk = clips[`walk_${walkStyle}`];
    // the arms at rest (from the idle), so they stay along the body when walking instead of flailing
    const calm = {};
    if (clips.idle) { mixer.stopAllAction(); mixer.clipAction(clips.idle).play(); mixer.setTime(0); for (const name of Object.keys(CALM)) { const b = probe.getObjectByName(name); if (b) calm[name] = b.quaternion.clone(); } }
    // how fast a walk or a run moves over the ground (metres a second at full size), so feet never slide
    const paceOf = (clip) => {
      if (!clip) return null;
      mixer.stopAllAction(); mixer.clipAction(clip).play();
      const lf = probe.getObjectByName("LeftFoot"), rf = probe.getObjectByName("RightFoot"), a = new THREE.Vector3(), b = new THREE.Vector3();
      let stride = 0;
      for (let i = 0; lf && rf && i < 48; i++) { mixer.setTime((i / 48) * clip.duration); probe.updateMatrixWorld(true); lf.getWorldPosition(a); rf.getWorldPosition(b); stride = Math.max(stride, Math.abs(a.z - b.z)); }
      return stride ? (2 * stride * k) / clip.duration : null;   // two steps a cycle
    };
    const paces = { walk: paceOf(clips.walk ?? walk) ?? 1.3, run: paceOf(clips.run) };   // the pace of the move actually played
    wind.windDir.value ??= new THREE.Vector3(0.8, 0, -0.6).normalize();
    wind.windBase.value = box.min.y; wind.windHeight.value = Math.max(0.01, box.max.y - box.min.y);
    model = { scene: gltf.scene, clips, clone, k, armOut, armIn, calm, paces, offset: new THREE.Vector3(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k) };
    return true;
  } catch { return false; }
}
export const hasTravellerModel = () => Boolean(model);

function modelBody(THREE, tint, ghost = false) {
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
    if (ghost) { o.material.transparent = true; o.material.opacity = 0.34; o.material.depthWrite = false; }
    const soft = ghost ? null : softStyle;
    if (soft === "veil") o.material.transparent = true;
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
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 trimColor, cloakTint; uniform float gain, sheen, own, windTime;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          float trimMask = smoothstep(0.32, 0.55, diffuseColor.b) * smoothstep(0.06, 0.2, diffuseColor.b - diffuseColor.r) * smoothstep(0.3, 0.55, diffuseColor.g);
          vec3 trimmed = trimColor * (0.55 + dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
          diffuseColor.rgb = mix(min(diffuseColor.rgb * gain * cloakTint, vec3(1.0)), trimmed, trimMask);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          float edgeLight = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
          vec3 sheenColor = mix(vec3(0.62, 0.72, 1.0), trimColor, own);
          totalEmissiveRadiance = trimColor * trimMask * 0.9 + diffuseColor.rgb * 0.06 + sheenColor * edgeLight * sheen * (1.0 - trimMask);
          ${ghost ? "totalEmissiveRadiance = totalEmissiveRadiance * 0.35 + sheenColor * edgeLight * 0.25; diffuseColor.a *= 0.55 + 0.6 * edgeLight;   // a presence, not a lamp" : ""}
          ${soft === "veil" ? "float facing = abs(dot(normal, normalize(vViewPosition))); diffuseColor.a *= 0.9 * smoothstep(0.02, 0.4, facing); totalEmissiveRadiance += sheenColor * edgeLight * 0.15;   // nearly solid: only the outline thins out" : ""}
          ${soft === "mist" ? "float facingM = abs(dot(normal, normalize(vViewPosition))); float edgeM = 1.0 - smoothstep(0.08, 0.95, facingM); if (fract(sin(dot(floor(gl_FragCoord.xy) + floor(windTime * 30.0) * vec2(7.13, 3.71), vec2(12.9898, 78.233))) * 43758.5453) < edgeM * 0.9) discard; totalEmissiveRadiance += sheenColor * edgeM * 0.4;" : ""}`);
    };
    o.material.customProgramCacheKey = () => (ghost ? "warp-traveller-ghost" : `warp-traveller-cloak-wind-${soft ?? "plain"}`);
  });
  if (!ghost && softStyle === "halo") {   // two shells of light just outside the body, fainter further out: a blurred outline
    const bodies = []; figure.traverse((o) => { if (o.isSkinnedMesh) bodies.push(o); });
    for (const [k, a] of [[0.012, 0.22], [0.03, 0.12], [0.06, 0.06]]) for (const b of bodies) {
      const m = new THREE.MeshBasicMaterial({ color: tint.clone().lerp(new THREE.Color(0xbfd8ff), 0.6).multiplyScalar(1.6), transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, toneMapped: false });   // the back faces of a slightly larger body: a rim around the silhouette
      m.onBeforeCompile = (sh) => { sh.uniforms.reach = { value: k * (1 / model.k) * HEIGHT * 0.5 }; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float reach;").replace("#include <skinning_vertex>", "#include <skinning_vertex>\n transformed += normalize(objectNormal) * reach;"); };
      m.customProgramCacheKey = () => "warp-traveller-halo";
      const shell = new THREE.SkinnedMesh(b.geometry, m); shell.bind(b.skeleton, b.bindMatrix); shell.frustumCulled = false; b.parent.add(shell); shell.position.copy(b.position); shell.quaternion.copy(b.quaternion); shell.scale.copy(b.scale);
    }
  }
  const mixer = new THREE.AnimationMixer(figure), actions = {};
  for (const [name, clip] of Object.entries(model.clips)) {
    if (!clip || /^(idle|walk|run)_/.test(name)) continue;
    const act = (actions[name] = mixer.clipAction(clip)); act.play(); act.setEffectiveWeight(0); act.w = 0;
    if (name === "wave" || name === "jump") { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
    else act.time = Math.random() * clip.duration;   // not everyone in step
  }
  const arms = Object.entries(model.armOut).map(([name, out]) => ({ bone: figure.getObjectByName(name), out })).filter((a) => a.bone);
  const tuck = armTuck > 0 ? Object.entries(model.armIn).map(([name, { parent, side }]) => ({ bone: figure.getObjectByName(name),
    q: parent.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -side * armTuck)).multiply(parent) })).filter((a) => a.bone) : [];
  const calm = Object.entries(model.calm).map(([name, q]) => ({ bone: figure.getObjectByName(name), q, k: CALM[name] })).filter((c) => c.bone);
  const hands = ["LeftHand", "RightHand"].map((n) => figure.getObjectByName(n)).filter(Boolean);
  return { holder, fit, mixer, actions, arms, tuck, calm, hands, mood: null, waving: 0, gestureName: null };
}

export const LOOKS = ["ink", "hood", "first", "classic", "hood-down", "visor", "scarf", "hat"];   // "ink" is the Traveller's own look
// ghost: other travellers drawn as presences you guess at, translucent with a glow on their edges.
export function makeTraveller(THREE, color = "#9fd3ff", { scale = 1, ink = 0x111a28, backlight = false, look = "ink", ghost = false } = {}) {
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
  const figure = model && look === "ink" ? modelBody(THREE, tint, ghost) : null;   // the 3D Traveller, when loaded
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
  const ringGain = ghost ? 0.55 : 1.4;   // other travellers' rings glow less than yours
  const ringMat = new THREE.MeshBasicMaterial({ color: tint.clone().multiplyScalar(ringGain), toneMapped: false, transparent: ghost, opacity: ghost ? 0.4 : 1 });
  const ringY = figure ? HEIGHT * 0.59 : 1.0;   // at the waist: higher on the tall 3D Traveller
  const ring = new THREE.Mesh(new THREE.TorusGeometry(figure ? HEIGHT * 0.27 : 0.44, figure ? 0.018 : 0.012, 8, 96), ringMat); ring.position.y = ringY; body.add(ring);
  const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(THREE), color: tint, transparent: true, opacity: ghost ? 0.12 : 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
  light.scale.set(1.6, 1.6, 1); light.position.y = ringY; body.add(light);
  // a soft glow behind, so the silhouette reads against a dark ground
  let back = null;
  if (backlight) {
    back = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(THREE), color: tint.clone().lerp(new THREE.Color(0x9fd3ff), 0.5), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    back.scale.set(2.2, 3.2, 1); back.position.set(0, 0.95, 0.25); back.renderOrder = -1; body.add(back);
  }
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshBasicMaterial({ map: glow(THREE), color: tint, transparent: true, opacity: ghost ? 0.08 : 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.02; group.add(pool);
  group.scale.setScalar(scale);
  let phase = Math.random() * 10;
  return {
    group,
    /** A one-off gesture ("wave"), when the model has it. */
    gesture(name) { const act = figure?.actions[name]; if (!act || figure.waving > 0) return false; act.reset().play(); figure.waving = act.getClip().duration; figure.gestureName = name; return true; },
    /** A jump (when the model has it); returns how long it lasts, in seconds, or 0. */
    jump() { return this.gesture("jump") ? figure.actions.jump.getClip().duration : 0; },
    /** Play one move in place, whatever the Traveller does (a showcase); null to go back. */
    play(name) { if (figure) { figure.forced = name || null; if (name && figure.actions[name]?.loop === THREE.LoopOnce) figure.actions[name].reset().play(); } },
    /** The moves this Traveller has. */
    get moves() { return figure ? Object.keys(figure.actions) : []; },
    /** What they do when standing: "look", "dance" or null (idle). */
    setMood(name) { if (figure) figure.mood = name || null; },
    setColor(next) { tint.set(next); rimColor.value.copy(tint).lerp(new THREE.Color(0x9fd3ff), 0.35); ringMat.color.copy(tint).multiplyScalar(ringGain); light.material.color.copy(tint); pool.material.color.copy(tint); back?.material.color.copy(tint).lerp(new THREE.Color(0x9fd3ff), 0.5); },
    update(dt, t, speed = 0) {
      phase += dt * (2 + speed * 3.2);
      const m = Math.min(1, speed);
      if (figure) {   // real moves: idle, walk, run (from how fast they really go), look, dance, wave
        wind.windTime.value = t;
        const at = group.getWorldPosition(figure.at ??= new THREE.Vector3());
        if (figure.last && dt > 0) { const v = Math.hypot(at.x - figure.last.x, at.z - figure.last.z) / dt; figure.v = (figure.v ?? v) + (v - (figure.v ?? v)) * Math.min(1, dt * 8); }
        figure.last = (figure.last ?? new THREE.Vector3()).copy(at);
        const metres = figure.v ?? 0, size = group.getWorldScale(figure.sc ??= new THREE.Vector3()).x, A = figure.actions;
        const moving = metres > 0.15 * size || (speed > 0.05 && figure.v === undefined);
        const running = moving && A.run && metres > 4.2 * size;   // walking is up to 3 m/s, running about 6
        if (figure.waving > 0) figure.waving -= dt;
        const gesture = figure.waving > 0 ? figure.gestureName : null;   // a wave stops when you move; a jump does not
        const now = figure.forced && A[figure.forced] ? figure.forced : gesture === "jump" && A.jump ? "jump" : moving ? (running ? "run" : "walk") : gesture && A[gesture] ? gesture : figure.mood && A[figure.mood] ? figure.mood : A.idle ? "idle" : "walk";
        for (const [name, act] of Object.entries(A)) { act.w += ((name === now ? 1 : 0) - act.w) * Math.min(1, dt * 6); act.setEffectiveWeight(act.w); }
        if (A.walk) A.walk.timeScale = figure.forced ? 1 : now === "walk" ? Math.max(0.5, Math.min(2.4, metres / (model.paces.walk * size))) : !A.idle && !moving ? 0 : 1;
        if (A.run) A.run.timeScale = figure.forced ? 1 : model.paces.run ? Math.max(0.6, Math.min(2, metres / (model.paces.run * size))) : 1;
        figure.mixer.update(dt);
        const open = (A.idle?.w ?? 0) + (A.look?.w ?? 0);   // standing, a little away from the body
        if (open > 0.01) for (const a of figure.arms) a.bone.quaternion.premultiply(new THREE.Quaternion().slerp(a.out, Math.min(1, open)));
        const free = (A.wave?.w ?? 0) + (A.dance?.w ?? 0);   // a wave or a dance keeps its own arms
        if (figure.tuck.length && free < 0.99) for (const a of figure.tuck) a.bone.quaternion.premultiply(new THREE.Quaternion().slerp(a.q, 1 - Math.min(1, free)));
        if (!showHands) for (const h of figure.hands) h.scale.setScalar(0.001);   // folded away inside the sleeves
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
