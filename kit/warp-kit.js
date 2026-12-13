// The Agentic Open Warp Protocol · reference kit v0.0.2: drop into any browser world (SPEC.md, AGENT.md).
// Portal, identity and copresence in one import.
// One import gives the world: a hotkey that opens a ring and leaves for the Oasis, the arrival
// (who came, from where, a way back) and, if enabled, copresence: other travellers in the same world.
// No dependencies; copresence goes through the world's own relay, a WebSocket (a Supabase project from earlier drafts still works).

const VERSION = "0.0.2";
const XR_MODES = ["immersive-vr", "immersive-ar"];
const HEX = /^#?[0-9a-f]{6}$/i;
const clean = (text, max) => (typeof text === "string" ? text.replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
const safeUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) ? url : null;
  } catch {
    return null;
  }
};

/** Reads the arrival from the address (also the 2025 Vibe Jam names). Everything is untrusted. */
export function readArrival(search = location.search) {
  const q = new URLSearchParams(search);
  const color = (q.get("color") ?? "").replace(/^#/, "");
  return {
    arrived: q.has("warp") || q.get("portal") === "true",
    from: safeUrl(q.get("from") ?? q.get("ref") ?? ""),
    name: clean(q.get("name") ?? q.get("username") ?? "", 24),
    color: HEX.test(color) ? `#${color.toLowerCase()}` : "",
    xr: XR_MODES.includes(q.get("xr")) ? q.get("xr") : "",   // the traveller left in a headset (SPEC.md §7)
  };
}

/** The link that leaves for `entry` carrying the traveller (SPEC.md §3). */
export function departUrl(entry, { name, color, speed = 0, xr = "", from = location.href } = {}) {
  const url = new URL(entry);
  const here = new URL(from);
  for (const k of ["warp", "from", "name", "color", "speed", "xr", "portal", "ref", "username"]) here.searchParams.delete(k);
  url.searchParams.set("warp", VERSION);
  url.searchParams.set("from", here.href);
  if (clean(name, 24)) url.searchParams.set("name", clean(name, 24));
  if (HEX.test(color ?? "")) url.searchParams.set("color", color.replace(/^#/, "").toLowerCase());
  if (speed) url.searchParams.set("speed", String(Math.min(1, Math.max(0, speed))));
  if (XR_MODES.includes(xr)) url.searchParams.set("xr", xr);
  return url.href;
}

/**
 * The arrival (SPEC.md §3.4): the traveller comes out of a portal that opens onto this world. A ring of
 * their colour opens from the centre of the screen; inside it the world is already there, outside it the
 * Warp's night, until the ring passes the edges. Works over any page (2D, 3D, canvas or DOM); resolves
 * when done. Shorter for people who ask for less motion.
 */
export function arriveRing(color = "#9fd3ff", ms = 2200) {
  if (matchMedia?.("(prefers-reduced-motion: reduce)").matches) ms = 500;
  return new Promise((done) => {
    const c = document.createElement("canvas");
    c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483001;pointer-events:none";
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    document.body.appendChild(c);
    const g = c.getContext("2d"), w = c.width, h = c.height, cx = w / 2, cy = h / 2, R = Math.hypot(w, h) / 2;
    const sparks = Array.from({ length: 70 }, () => ({ a: Math.random() * Math.PI * 2, v: 0.4 + Math.random() * 0.9, l: 0.02 + Math.random() * 0.06 }));
    const t0 = performance.now(), ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);   // slow to open, then wide
    const frame = (now) => {
      const k = Math.min(1, (now - t0) / ms), e = ease(k), r = R * (0.015 + 1.2 * e);
      g.clearRect(0, 0, w, h);
      // the Warp's night outside the ring, the world inside it (a feathered hole)
      g.globalCompositeOperation = "source-over";
      g.fillStyle = `rgba(4,8,30,${1 - Math.max(0, (k - 0.7) / 0.3)})`; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "destination-out";
      const hole = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      hole.addColorStop(0, "rgba(0,0,0,1)"); hole.addColorStop(0.9, "rgba(0,0,0,1)"); hole.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = hole; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "lighter";
      // light still pouring through as it opens
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      glow.addColorStop(0, `rgba(232,241,255,${0.8 * (1 - e)})`); glow.addColorStop(1, "rgba(232,241,255,0)");
      g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      // the ring: the traveller's colour, a glacier line inside, turning segments outside
      const fade = 1 - Math.max(0, (k - 0.8) / 0.2);
      g.globalAlpha = fade; g.shadowColor = color; g.shadowBlur = 36 * dpr;
      g.strokeStyle = color; g.lineWidth = Math.max(3 * dpr, r * 0.022); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "#e8f1ff"; g.lineWidth = Math.max(1, r * 0.006); g.beginPath(); g.arc(cx, cy, r * 0.97, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = color; g.lineWidth = Math.max(2 * dpr, r * 0.01);
      for (let s = 0; s < 6; s++) { const a = now / 500 + (s / 6) * Math.PI * 2; g.beginPath(); g.arc(cx, cy, r * 1.07, a, a + 0.45); g.stroke(); }
      g.shadowBlur = 0;
      for (const p of sparks) {   // sparks thrown off the rim
        const d = r * (1 + p.v * 0.25 * e), x = cx + Math.cos(p.a) * d, y = cy + Math.sin(p.a) * d;
        g.strokeStyle = `rgba(232,241,255,${0.7 * (1 - e)})`; g.lineWidth = dpr * 1.5;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(p.a) * R * p.l, y + Math.sin(p.a) * R * p.l); g.stroke();
      }
      g.globalAlpha = 1;
      if (k < 1) requestAnimationFrame(frame); else { c.remove(); done(); }
    };
    requestAnimationFrame(frame);
  });
}

const CSS = `
.warpkit-pill{position:fixed;left:16px;bottom:16px;z-index:2147483000;display:flex;gap:8px;align-items:center;padding:7px 13px;border-radius:999px;box-shadow:inset 0 1px 0 rgba(255,255,255,.18);background:rgba(1,4,12,.6);border:1px solid rgba(159,211,255,.35);color:#e8f1ff;font:500 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.25em;text-transform:uppercase;cursor:pointer;backdrop-filter:blur(6px)}
.warpkit-pill kbd{font:inherit;padding:2px 6px;border:1px solid rgba(159,211,255,.5);border-radius:6px;letter-spacing:0}
.warpkit-pill .n{color:#9fd3ff}
.warpkit-pill .v{color:rgba(232,241,255,.65);border-left:1px solid rgba(159,211,255,.3);padding-left:8px;letter-spacing:.15em}
.warpkit-toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483000;padding:9px 16px;border-radius:999px;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 8px 24px rgba(0,0,0,.3);background:rgba(1,4,12,.7);border:1px solid rgba(159,211,255,.4);color:#e8f1ff;font:11px ui-monospace,Menlo,monospace;letter-spacing:.12em;display:flex;gap:12px;align-items:center;backdrop-filter:blur(6px)}
.warpkit-toast button{all:unset;cursor:pointer;color:#01040c;background:#e8f1ff;padding:4px 10px;border-radius:999px;letter-spacing:.2em;font-size:10px}
.warpkit-ring{position:fixed;inset:0;z-index:2147483001;pointer-events:none}
.warpkit-peer{position:fixed;transform:translate(-50%,-100%);z-index:2147482999;pointer-events:none;font:500 10px ui-monospace,Menlo,monospace;letter-spacing:.2em;text-transform:uppercase;color:#e8f1ff;text-shadow:0 2px 8px #000;white-space:nowrap}`;

/** Plays the opening ring over the page, then resolves (DESIGN.md: a ring of glacier light). */
function openRing(color = "#9fd3ff", ms = 1100) {
  return new Promise((done) => {
    const c = document.createElement("canvas");
    c.className = "warpkit-ring"; c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
    document.body.appendChild(c);
    const g = c.getContext("2d"), t0 = performance.now(), w = c.width, h = c.height, R = Math.hypot(w, h) / 2;
    const frame = (now) => {
      const k = Math.min(1, (now - t0) / ms), e = k * k * (3 - 2 * k);
      const r = R * (0.08 + 1.1 * e);
      g.clearRect(0, 0, w, h);
      g.fillStyle = `rgba(1,4,12,${0.55 * e})`; g.fillRect(0, 0, w, h);
      const inner = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
      inner.addColorStop(0, `rgba(232,241,255,${0.15 + 0.85 * e * e})`); inner.addColorStop(0.85, `rgba(90,184,255,${0.35 * e})`); inner.addColorStop(1, "rgba(90,184,255,0)");
      g.fillStyle = inner; g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.fill();
      g.lineWidth = Math.max(3, r * 0.03); g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 40;
      g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.stroke();
      for (let s = 0; s < 6; s++) { // turning segments
        const a = now / 400 + (s / 6) * Math.PI * 2;
        g.beginPath(); g.arc(w / 2, h / 2, r * 1.12, a, a + 0.5); g.stroke();
      }
      if (k < 1) requestAnimationFrame(frame); else done();
    };
    requestAnimationFrame(frame);
  });
}

/**
 * Starts the kit.
 * @param {object} [options]
 * @param {string} [options.nexus] where the hotkey leads (The Warp's Oasis)
 * @param {string} [options.hotkey] KeyboardEvent.code of the hotkey, "KeyP" by default
 * @param {boolean} [options.keepUrl] leave the arrival fields in the address (default: tidied once read)
 * @param {boolean} [options.sound] the ring's sound when leaving (default true; needs warp-sound.js next to the kit)
 * @param {boolean} [options.arrive] on arrival, open a portal onto the world (SPEC.md §3.4; default true)
 * @param {(color: string) => Promise<void>} [options.portal] a portal drawn in the world for leaving (warp-three.js oasisPortal);
 *   without it the kit draws a flat ring over the page
 * @param {boolean} [options.sting] the Oasis's five-second theme on arrival (oasis-sting.mp3 next to the kit; default true)
 * @param {() => string} [options.xr] the immersive mode the traveller is in ("immersive-vr", or "" outside a headset)
 * @param {boolean | { pill?: boolean, toast?: boolean, labels?: boolean }} [options.ui] what the kit draws (default: all).
 *   A world that already shows its own arrival message passes { toast: false }.
 * @param {string | { url: string, key: string } | false} [options.copresence] the world's relay, "wss://...";
 *   false to stay alone ({ url, key } of a Supabase project still works, from earlier drafts)
 * @param {() => ({ position: number[], yaw?: number } | null)} [options.getState] where the traveller is, in the world's own units
 * @param {(vec3: number[]) => ({ x: number, y: number } | null)} [options.project] world position → screen pixels, for peer labels
 */
/** Copresence rooms (SPEC.md §6): at most ROOM_MAX travellers each; the rest open `~2`, `~3`, ... */
export const ROOM_MAX = 20, ROOM_LIMIT = 50, STATE_EVERY_MS = 250;
export const roomChannel = (base, n) => (n <= 1 ? base : `${base}~${n}`);
/** Everyone orders a room the same way (time joined, then key): true when `key` is beyond the first `max`. */
export function overflows(state, key, max = ROOM_MAX) {
  const order = Object.entries(state ?? {}).map(([k, metas]) => [Number(metas?.[0]?.t) || 0, k]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  return order.findIndex(([, k]) => k === key) >= max;
}

export function init(options = {}) {
  const nexus = options.nexus ?? "https://the-warp.example/warp/";
  const hotkey = options.hotkey ?? "KeyP";
  const parts = options.ui === false ? { pill: false, toast: false, labels: false } : { pill: true, toast: true, labels: true, ...(typeof options.ui === "object" ? options.ui : {}) };
  const ui = parts.pill || parts.toast || parts.labels;
  const arrival = readArrival();
  // tidy the address once the traveller is read (pass keepUrl: true to leave it as it came)
  if (!options.keepUrl) {
    const u = new URL(location.href); let changed = false;
    for (const k of ["warp", "from", "name", "color", "speed", "xr", "portal", "ref", "username"]) if (u.searchParams.has(k)) { u.searchParams.delete(k); changed = true; }
    if (changed) history.replaceState(history.state, "", u.pathname + (u.searchParams.toString() ? "?" + u.searchParams : "") + u.hash);
  }
  const stored = (() => { try { return JSON.parse(localStorage.getItem("warp.traveller")) ?? {}; } catch { return {}; } })();
  const me = { name: arrival.name || clean(stored.name ?? "", 24) || "Traveller", color: arrival.color || (HEX.test(stored.color ?? "") ? stored.color : "#9fd3ff"), solo: stored.solo === true };
  // the traveller comes out of a portal that opens onto this world (SPEC.md §3.4)
  const arrived = arrival.arrived && options.arrive !== false ? arriveRing(me.color) : Promise.resolve();
  // ...with the Oasis's theme, five seconds (browsers may hold back sound until a first gesture: then it is skipped)
  if (arrival.arrived && options.sting !== false && options.sound !== false) {
    const sting = new Audio(new URL("./oasis-sting.mp3", import.meta.url).href); sting.volume = 0.55;
    sting.play().catch(() => {});
  }
  const save = () => { try { localStorage.setItem("warp.traveller", JSON.stringify(me)); } catch {} };
  save();
  const listeners = { join: new Set(), leave: new Set(), state: new Set(), count: new Set() };
  const emit = (event, value) => listeners[event]?.forEach((fn) => { try { fn(value); } catch {} });
  const peers = new Map(); // key → { name, color, state, at }
  let leaving = false;

  if (ui && !document.getElementById("warpkit-style")) {
    const style = document.createElement("style"); style.id = "warpkit-style"; style.textContent = CSS; document.head.appendChild(style);
  }
  let pill = null;
  if (parts.pill) {
    pill = document.createElement("div"); pill.className = "warpkit-pill"; pill.title = "Open a portal to the Oasis";
    pill.innerHTML = `<span>⟁ Oasis</span><kbd></kbd><span class="n"></span><span class="v" role="button" tabindex="0"></span>`;
    pill.querySelector("kbd").textContent = hotkey.replace(/^Key|^Digit/, "");
    if (matchMedia("(pointer: coarse)").matches) pill.querySelector("kbd").remove();   // a touch screen has no key: tap the pill
    pill.addEventListener("click", (e) => { if (!e.target.closest(".v")) openPortal(); });
    const v = pill.querySelector(".v");
    const showSolo = () => { v.textContent = me.solo ? "○ alone" : "◉ visible"; v.title = me.solo ? "Nobody sees you, and you see nobody. Click to be visible." : "Other travellers here see you. Click to travel alone."; };
    v.addEventListener("click", () => setSolo(!me.solo)); showSolo();
    pill.showSolo = showSolo;
    document.body.appendChild(pill);
  }
  if (parts.toast) {
    if (arrival.arrived) {
      const toast = document.createElement("div"); toast.className = "warpkit-toast";
      toast.append(Object.assign(document.createElement("span"), { textContent: `Arrived${arrival.from ? ` from ${arrival.from.host}` : ""} · ${me.name}` }));
      if (arrival.from) {
        const back = document.createElement("button"); back.textContent = "↩ BACK";
        back.addEventListener("click", () => leave(arrival.from.href));
        toast.append(back);
      }
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 9000);
    }
  }

  async function leave(entry) {
    if (leaving || window.__warpLeaving) return; leaving = true; window.__warpLeaving = true; // one departure at a time, whoever starts it
    // the ring's sound (warp-sound.js, next to this file; silent if it is missing or sound is off)
    const sound = options.sound === false ? null : await import(new URL("./warp-sound.js", import.meta.url).href).catch(() => null);
    dispatchEvent(new Event("warp:ring")); // a world's music may step back for the ring
    const crossing = sound?.warpSound.play() ? sound.IMPACT * 1000 : 0;
    if (options.portal) await Promise.race([options.portal(me.color), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});   // the world's own ring
    else await openRing(me.color, Math.max(1100, crossing));
    if (crossing) await new Promise((r) => setTimeout(r, 450)); // let the crossing ring out
    location.href = departUrl(entry, { ...me, speed: 0.6, xr: options.xr?.() ?? "" });
  }
  /** Opens the ring and leaves for the Oasis (or `entry`). */
  const openPortal = (entry = nexus) => leave(entry);
  const onKey = (e) => {
    const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable=true]");
    if (!typing && e.code === hotkey && !e.repeat) { e.preventDefault(); openPortal(); }
  };
  addEventListener("keydown", onKey);

  // ---------------------------------------------------------------- copresence (SPEC.md §6)
  let room = null, timer = null, lobby = null;
  const labels = new Map();
  const visit = crypto.randomUUID(); // this visit only, never stored
  const roomName = `world:${location.origin}${location.pathname}`.slice(0, 200);
  let roomIndex = 1, db = null, since = Date.now();   // since: when this traveller joined the room (keeps their place)
  const presence = () => ({ name: me.name, color: me.color, v: VERSION, t: since });
  const dropPeers = () => { for (const [key, p] of [...peers]) { peers.delete(key); labels.get(key)?.remove(); labels.delete(key); emit("leave", { key, ...p }); } };
  async function connect(config) {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.49.1");
    db = createClient(config.url, config.key, { auth: { persistSession: false } });
    lobby = db.channel("warp:lobby", { config: { presence: { key: crypto.randomUUID() } } }); // a number per world, nothing else
    lobby.subscribe((status) => { if (status === "SUBSCRIBED") lobby.track({ w: location.host.toLowerCase() }); });
    joinRoom(1);
    let last = "";
    timer = setInterval(() => { // at most 4 updates a second, and only when something moved
      if (me.solo || !room) return;
      const s = options.getState?.();
      if (!s?.position || s.position.length !== 3 || !s.position.every(Number.isFinite)) return;
      const payload = { k: visit, p: s.position.map((v) => +v.toFixed(3)), y: +(s.yaw ?? 0).toFixed(3) };
      const sig = JSON.stringify(payload);
      if (sig !== last) { last = sig; room.send({ type: "broadcast", event: "state", payload }); }
    }, STATE_EVERY_MS);
  }
  function joinRoom(n) {
    roomIndex = n; since = Date.now();
    const r = (room = db.channel(roomChannel(roomName, n), { config: { presence: { key: visit }, broadcast: { self: false } } }));
    r.on("presence", { event: "sync" }, () => {
      if (me.solo || r !== room) return;
      const state = r.presenceState();
      if (state[visit] && n < ROOM_LIMIT && overflows(state, visit)) {   // the room is full: on to the next one
        room = null; dropPeers(); r.untrack().finally(() => db.removeChannel(r)); joinRoom(n + 1); return;
      }
      for (const [key, metas] of Object.entries(state)) {
        if (key === visit || peers.has(key)) continue;
        const m = metas[0] ?? {};
        const peer = { name: clean(String(m.name ?? ""), 24) || "Traveller", color: HEX.test(m.color ?? "") ? m.color : "#9fd3ff", state: null, at: performance.now() };
        peers.set(key, peer); emit("join", { key, ...peer });
      }
      for (const key of [...peers.keys()]) if (!state[key]) { const p = peers.get(key); peers.delete(key); labels.get(key)?.remove(); labels.delete(key); emit("leave", { key, ...p }); }
      emit("count", peers.size + 1);
      if (pill) pill.querySelector(".n").textContent = peers.size ? `${peers.size + 1} here` : "";
    });
    r.on("broadcast", { event: "state" }, ({ payload }) => {
      const p = !me.solo && r === room && peers.get(payload?.k);
      const pos = payload?.p;
      if (!p || !Array.isArray(pos) || pos.length !== 3 || !pos.every(Number.isFinite)) return;
      p.state = { position: pos.map((v) => Math.max(-1e6, Math.min(1e6, v))), yaw: Number.isFinite(payload.y) ? payload.y : 0 };
      p.at = performance.now();
      emit("state", { key: payload.k, ...p });
    });
    r.subscribe((status) => { if (status === "SUBSCRIBED" && !me.solo && r === room) r.track(presence()); });
  }
  // ---------------------------------------------------------------- copresence through a Warp relay
  // `copresence: "wss://relay.example"`: the world's own relay (relay/ in the protocol repository). The
  // relay assigns rooms of 20 and ids, batches states at 4 Hz and checks everything; nothing is stored.
  let relay = null, relayUrl = null, relayRetry = 1000, relayIds = new Map(), relayTimer = null;
  function connectRelay(url) {
    relayUrl = url;
    if (me.solo || relay) return;
    const world = `${location.origin}${location.pathname}`.slice(0, 200);
    const ws = (relay = new WebSocket(`${url.replace(/\/+$/, "")}/v1/room?world=${encodeURIComponent(world)}`));
    ws.onopen = () => { relayRetry = 1000; ws.send(JSON.stringify({ t: "hello", name: me.name, color: me.color, v: VERSION })); };
    const addPeer = (m) => {
      if (typeof m?.id !== "string" || peers.has(m.id)) return;
      const peer = { name: clean(String(m.name ?? ""), 24) || "Traveller", color: HEX.test(m.color ?? "") ? m.color : "#9fd3ff", state: null, at: performance.now() };
      peers.set(m.id, peer); emit("join", { key: m.id, ...peer });
    };
    const countNow = () => { emit("count", peers.size + 1); if (pill) pill.querySelector(".n").textContent = peers.size ? `${peers.size + 1} here` : ""; };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === "welcome") { roomIndex = Number(m.room) || 1; }
      else if (m.t === "peers" && Array.isArray(m.list)) { m.list.forEach(addPeer); countNow(); }
      else if (m.t === "join") { addPeer(m); countNow(); }
      else if (m.t === "leave") { const p = peers.get(m.id); if (p) { peers.delete(m.id); labels.get(m.id)?.remove(); labels.delete(m.id); emit("leave", { key: m.id, ...p }); countNow(); } }
      else if (m.t === "tick" && Array.isArray(m.s)) for (const row of m.s) {
        const [id, x, y, z, yaw] = Array.isArray(row) ? row : [];
        const p = peers.get(id); if (!p || ![x, y, z].every(Number.isFinite)) continue;
        p.state = { position: [x, y, z].map((v) => Math.max(-1e6, Math.min(1e6, v))), yaw: Number.isFinite(yaw) ? yaw : 0 }; p.at = performance.now();
        emit("state", { key: id, ...p });
      }
      else if (m.t === "full") relayUrl = null;   // the world is full: travel alone, do not retry
    };
    ws.onclose = () => { if (relay === ws) relay = null; dropPeers(); countNow(); if (relayUrl && !me.solo) setTimeout(() => connectRelay(relayUrl), (relayRetry = Math.min(relayRetry * 2, 30000))); };
    let last = "";
    clearInterval(relayTimer);
    relayTimer = setInterval(() => {   // at most 4 states a second, only when something moved
      if (me.solo || relay !== ws || ws.readyState !== 1) return;
      const st = options.getState?.();
      if (!st?.position || st.position.length !== 3 || !st.position.every(Number.isFinite)) return;
      const msg = JSON.stringify({ t: "state", p: st.position.map((v) => +v.toFixed(3)), y: +(st.yaw ?? 0).toFixed(3) });
      if (msg !== last) { last = msg; ws.send(msg); }
    }, STATE_EVERY_MS);
  }
  if (typeof options.copresence === "string" && /^wss?:\/\//.test(options.copresence)) connectRelay(options.copresence);
  else if (options.copresence) connect(options.copresence).catch(() => {});   // a Supabase project: { url, key } (earlier drafts)
  /** Travel alone (nobody sees you, you see nobody) or be visible again; remembered for every world. */
  async function setSolo(solo) {
    me.solo = Boolean(solo); save(); pill?.showSolo?.();
    if (me.solo) {
      dropPeers();
      emit("count", 1); if (pill) pill.querySelector(".n").textContent = "";
      await room?.untrack();
      const ws = relay; relay = null; ws?.close(1000);
    } else { await room?.track(presence()); if (relayUrl) connectRelay(relayUrl); }
  }

  // Peer labels for worlds that only give a projection (worlds that draw avatars can skip this).
  let raf = 0;
  if (parts.labels && options.project) {
    const loop = () => {
      for (const [key, p] of peers) {
        let el = labels.get(key);
        if (!el) { el = document.createElement("div"); el.className = "warpkit-peer"; el.textContent = p.name; document.body.appendChild(el); labels.set(key, el); }
        const at = p.state ? options.project(p.state.position) : null;
        el.style.display = at ? "block" : "none";
        if (at) { el.style.left = `${at.x}px`; el.style.top = `${at.y}px`; }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  return {
    version: VERSION,
    /** Which copresence room this traveller is in (1, 2, ...: SPEC.md §6). */
    get room() { return roomIndex; },
    arrival,
    /** Resolves when the arrival portal has opened (at once when the traveller did not come through one). */
    arrived,
    traveller: me,
    openPortal,
    setSolo,
    get solo() { return me.solo; },
    /** True once a departure has started (worlds with their own portals can check it before leaving). */
    get leaving() { return leaving || Boolean(window.__warpLeaving); },
    peers,
    on: (event, fn) => { listeners[event]?.add(fn); return () => listeners[event]?.delete(fn); },
    destroy() {
      removeEventListener("keydown", onKey); clearInterval(timer); cancelAnimationFrame(raf);
      relayUrl = null; clearInterval(relayTimer); relay?.close(1000);
      room?.unsubscribe(); lobby?.unsubscribe(); pill?.remove(); labels.forEach((el) => el.remove());
    },
  };
}
