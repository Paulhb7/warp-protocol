// Open Portal Protocol · reference helpers (v0.0.2). No dependencies. See SPEC.md.
export const WARP_VERSION = "0.0.2";
/** Versions a world accepts: this one and the drafts that came before it. */
export const ACCEPTED_VERSIONS = ["0.0.2", "0.0.1", "0.1", "0.2"];
/** Immersive modes a traveller can travel in (SPEC.md §7). */
export const XR_MODES = ["immersive-vr", "immersive-ar"];
const HEX = /^[0-9a-f]{6}$/i;

/** A `from` URL the traveller may be sent back to: https, or http on localhost during development. */
export function safeReturnUrl(value) {
  try {
    const url = new URL(value);
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    return (url.protocol === "https:" || local) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

const clean = (text, max) => (typeof text === "string" ? text.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max) : "");

/**
 * Reads an arrival from the page address. Everything comes from another site: checked, trimmed,
 * never HTML. Also reads the 2025 Vibe Jam names (portal, ref, username).
 * @returns {{ arrived: boolean, from: URL | null, fromHost: string, name: string, color: string, speed: number, xr: string }}
 */
export function arrival(search = globalThis.location?.search ?? "") {
  const q = new URLSearchParams(search);
  const arrived = q.has("warp") || q.get("portal") === "true";
  const from = safeReturnUrl(q.get("from") ?? q.get("ref") ?? "");
  const color = (q.get("color") ?? "").replace(/^#/, "");
  const speed = Number(q.get("speed"));
  return {
    arrived,
    from,
    fromHost: from ? from.host : "",
    name: clean(q.get("name") ?? q.get("username") ?? "", 24),
    color: HEX.test(color) ? `#${color.toLowerCase()}` : "",
    speed: Number.isFinite(speed) ? Math.min(1, Math.max(0, speed)) : 0,
    xr: XR_MODES.includes(q.get("xr")) ? q.get("xr") : "",
  };
}

/**
 * The link a portal follows: the destination's entry with the traveller's parameters.
 * `from` defaults to this page without its own warp parameters.
 * @param {string} entry
 * @param {{ name?: string, color?: string, speed?: number, xr?: string, from?: string }} [options]
 */
export function departUrl(entry, { name = "", color = "", speed = 0, xr = "", from } = {}) {
  const url = new URL(entry);
  const here = new URL(from ?? globalThis.location.href);
  here.username = here.password = "";
  if (from === undefined) here.search = here.hash = "";
  for (const key of ["warp", "from", "name", "color", "speed", "xr", "portal", "ref", "username"]) if (here.searchParams.has(key)) here.searchParams.delete(key);
  url.searchParams.set("warp", WARP_VERSION);
  url.searchParams.set("from", here.href);
  if (clean(name, 24)) url.searchParams.set("name", clean(name, 24));
  const hex = String(color).replace(/^#/, "");
  if (HEX.test(hex)) url.searchParams.set("color", hex.toLowerCase());
  if (speed) url.searchParams.set("speed", String(Math.min(1, Math.max(0, Number(speed) || 0))));
  if (XR_MODES.includes(xr)) url.searchParams.set("xr", xr);
  return url.href;
}

/** Checks a manifest against SPEC.md section 2. Returns the list of problems (empty when valid). */
/** "Claude Code · Claude Opus 4.5", or a tool's name: how a madeWith entry is shown. */
export function madeWithLabel(x) { return typeof x === "string" ? x : [x?.agent, x?.model].filter(Boolean).join(" · "); }

export function checkManifest(m, manifestUrl) {
  const short = (x) => typeof x === "string" && x.length > 0 && x.length <= 40;
  if (m && m.madeWith !== undefined && !(Array.isArray(m.madeWith) && m.madeWith.length <= 6 && m.madeWith.every((x) => short(x) || (x && typeof x === "object" && short(x.agent) && (x.model === undefined || short(x.model))))))
    return ["madeWith must be up to 6 entries: a tool name, or { agent, model }"];
  const problems = [];
  if (!record(m)) return ["not a JSON object"];
  if (!ACCEPTED_VERSIONS.includes(m.warp)) problems.push(`warp must be one of ${ACCEPTED_VERSIONS.join(", ")}`);
  if (typeof m.name !== "string" || !m.name.trim() || m.name.length > 60) problems.push("name: 1 to 60 characters");
  let entry = null;
  try { entry = new URL(m.entry); } catch { problems.push("entry must be an absolute URL"); }
  if (entry && !safeReturnUrl(entry.href)) problems.push("entry must be https");
  if (entry && manifestUrl && safeReturnUrl(manifestUrl)?.origin !== entry.origin) problems.push("entry must share the manifest's origin");
  if (!["everyone", "teen", "mature"].includes(m.rating)) problems.push("rating: everyone, teen or mature");
  if (typeof m.arrival?.returnPortal !== "boolean") problems.push("arrival.returnPortal must be true or false");
  if (m.description !== undefined && (typeof m.description !== "string" || m.description.length > 280)) problems.push("description: at most 280 characters");
  if (m.color !== undefined && !/^#[0-9a-f]{6}$/i.test(m.color)) problems.push("color: #rrggbb");
  if (m.tags !== undefined && (!Array.isArray(m.tags) || m.tags.length > 8 || !m.tags.every(x => typeof x === "string" && x.length && x.length <= 60))) problems.push("tags: up to 8");
  const a = m.arrival ?? {};
  if (a.avatar !== undefined && !["traveller", "own"].includes(a.avatar)) problems.push('arrival.avatar: "traveller" or "own"');
  if (a.copresence !== undefined && typeof a.copresence !== "boolean") problems.push("arrival.copresence must be true or false");
  if (a.relay !== undefined) {
    let relay = null; try { relay = new URL(a.relay); } catch {}
    const local = relay && relay.protocol === "ws:" && ["localhost", "127.0.0.1"].includes(relay.hostname);
    if (!relay || !(relay.protocol === "wss:" || local)) problems.push("arrival.relay must be a wss:// URL");
  }
  if (a.copresence === true && a.relay === undefined && ["0.0.2"].includes(m.warp)) problems.push("arrival.copresence needs arrival.relay, the world's own relay");
  if (a.xr !== undefined && !(Array.isArray(a.xr) && a.xr.length <= 2 && new Set(a.xr).size === a.xr.length && a.xr.every((x) => XR_MODES.includes(x)))) problems.push('arrival.xr: ["immersive-vr"] and/or ["immersive-ar"]');
  if (a.carry !== undefined && !(Array.isArray(a.carry) && a.carry.length <= CARRY.length && new Set(a.carry).size === a.carry.length && a.carry.every(x => CARRY.includes(x))))
    problems.push("arrival.carry: unique capabilities from " + CARRY.join(", "));
  if (m.portal !== undefined) {
    if (a.returnPortal !== true) problems.push("portal: a return gate is required");
    problems.push(...checkPortal(m.portal));
  }
  return problems;
}

// Open Portal Protocol, optional scene-1 profile. Plain 0.0.2 links remain
// readable. A renderer receives data only, never scripts, URLs or shaders.
export const PORTAL_PROFILE = "scene-1";
export const CARRY = Object.freeze(["avatar", "blade", "gate", "rift"]);
export const MAX_MANIFEST_BYTES = 65536;
const formKinds = ["box", "sphere", "cylinder", "cone", "ring", "crystal"];
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const within = (value, min, max) => Number.isFinite(value) && min <= value && value <= max;
const rgb = value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const triple = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const unknown = (o, keys) => Object.keys(o).filter(k => !keys.includes(k));
const formFields = ["kind","at","size","color","yaw","pitch","glow","motion"];

export function checkPortal(scene) {
  if (!record(scene) || scene.profile !== PORTAL_PROFILE) return ["portal.profile: expected scene-1"];
  const issues = [];
  if (unknown(scene, ["profile","floor","horizon","zenith","forms"]).length)
    issues.push("portal: unknown property, only colours and forms are supported");
  for (const key of ["floor","horizon","zenith"])
    if (!rgb(scene[key])) issues.push("portal." + key + ": #rrggbb");
  if (!Array.isArray(scene.forms) || scene.forms.length < 1 || scene.forms.length > 192)
    return [...issues, "portal.forms: 1 to 192 shapes"];
  for (const [i, f] of scene.forms.entries()) {
    const fail = why => issues.push("portal.forms[" + i + "]: " + why);
    if (!record(f) || unknown(f, formFields).length) { fail("object with known properties only"); continue; }
    if (!formKinds.includes(f.kind)) fail("kind must be " + formKinds.join(", "));
    if (!rgb(f.color)) fail("color: #rrggbb");
    if (f.glow !== undefined && !within(f.glow, 0, 1)) fail("glow: 0 to 1");
    if (f.motion !== undefined && !["float","spin","breathe"].includes(f.motion)) fail("unsupported motion");
    if (["pitch","yaw"].some(k => f[k] !== undefined && !within(f[k], -360, 360))) {
      fail("pitch and yaw: degrees from -360 to 360"); continue;
    }
    if (!triple(f.size) || f.size.some(n => !within(n, .08, 60))) {
      fail("size: three lengths between 0.08 and 60 metres"); continue;
    }
    if (!triple(f.at) || !within(f.at[0], -240, 240) || !within(f.at[1], 0, 80) || !within(f.at[2], -240, 240)) {
      fail("at: [x,y,z] with x,z in ±240 and y in 0 to 80 metres"); continue;
    }
    const a = (f.pitch ?? 0) * Math.PI / 180;
    const [x,,z] = f.at, [w,h,d] = f.size;
    const radius = Math.hypot(w, Math.abs(Math.sin(a)) * h + Math.abs(Math.cos(a)) * d) / 2;
    if (Math.hypot(x, z) < radius + 1.6 || Math.hypot(x, z - 3.45) < radius + 2.25)
      fail("leave the arrival at [0,0,0] and the return gate at [0,0,3.45] clear");
    if (issues.length > 20) break;
  }
  return issues;
}

// A hosted scene gets these capabilities from the host. A linked page may
// declare them but only a successful device test can establish its behaviour.
export function inspectWorld(m, manifestUrl) {
  const issues = checkManifest(m, manifestUrl);
  const hosted = !issues.length && m.portal?.profile === PORTAL_PROFILE;
  const xr = !issues.length && Array.isArray(m.arrival.xr) ? m.arrival.xr.slice() : [];
  return {issues, hosted, xr, carry: issues.length ? [] : hosted ? [...CARRY] : (m.arrival.carry ?? []).slice()};
}
