// The Agentic Open Warp Protocol · reference helpers (v0.0.1). No dependencies. See SPEC.md.
export const WARP_VERSION = "0.0.1";
/** Versions a world accepts: this one and the drafts that came before it. */
export const ACCEPTED_VERSIONS = ["0.0.1", "0.1", "0.2"];
const HEX = /^[0-9a-f]{6}$/i;

/** A `from` URL the traveller may be sent back to: https, or http on localhost during development. */
export function safeReturnUrl(value) {
  try {
    const url = new URL(value);
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    return url.protocol === "https:" || local ? url : null;
  } catch {
    return null;
  }
}

const clean = (text, max) => (typeof text === "string" ? text.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max) : "");

/**
 * Reads an arrival from the page address. Everything comes from another site: checked, trimmed,
 * never HTML. Also reads the 2025 Vibe Jam names (portal, ref, username).
 * @returns {{ arrived: boolean, from: URL | null, fromHost: string, name: string, color: string, speed: number }}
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
  };
}

/**
 * The link a portal follows: the destination's entry with the traveller's parameters.
 * `from` defaults to this page without its own warp parameters.
 * @param {string} entry
 * @param {{ name?: string, color?: string, speed?: number, from?: string }} [options]
 */
export function departUrl(entry, { name = "", color = "", speed = 0, from } = {}) {
  const url = new URL(entry);
  const here = new URL(from ?? globalThis.location.href);
  for (const key of ["warp", "from", "name", "color", "speed", "portal", "ref", "username"]) if (!from) here.searchParams.delete(key);
  url.searchParams.set("warp", WARP_VERSION);
  url.searchParams.set("from", here.href);
  if (clean(name, 24)) url.searchParams.set("name", clean(name, 24));
  const hex = String(color).replace(/^#/, "");
  if (HEX.test(hex)) url.searchParams.set("color", hex.toLowerCase());
  if (speed) url.searchParams.set("speed", String(Math.min(1, Math.max(0, Number(speed) || 0))));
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
  if (!m || typeof m !== "object") return ["not a JSON object"];
  if (!ACCEPTED_VERSIONS.includes(m.warp)) problems.push(`warp must be one of ${ACCEPTED_VERSIONS.join(", ")}`);
  if (typeof m.name !== "string" || !m.name.trim() || m.name.length > 60) problems.push("name: 1 to 60 characters");
  let entry = null;
  try { entry = new URL(m.entry); } catch { problems.push("entry must be an absolute URL"); }
  if (entry && !safeReturnUrl(entry.href)) problems.push("entry must be https");
  if (entry && manifestUrl && new URL(manifestUrl).origin !== entry.origin) problems.push("entry must share the manifest's origin");
  if (!["everyone", "teen", "mature"].includes(m.rating)) problems.push("rating: everyone, teen or mature");
  if (typeof m.arrival?.returnPortal !== "boolean") problems.push("arrival.returnPortal must be true or false");
  if (m.description !== undefined && (typeof m.description !== "string" || m.description.length > 280)) problems.push("description: at most 280 characters");
  if (m.color !== undefined && !/^#[0-9a-f]{6}$/i.test(m.color)) problems.push("color: #rrggbb");
  if (m.tags !== undefined && (!Array.isArray(m.tags) || m.tags.length > 8)) problems.push("tags: up to 8");
  return problems;
}
