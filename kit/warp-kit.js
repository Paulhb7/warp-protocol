// The Agentic Open Warp Protocol · reference kit v0.0.1: drop into any browser world (SPEC.md, AGENT.md).
// Portal, identity and copresence in one import.
// One import gives the world: a hotkey that opens a ring and leaves for the Nexus, the arrival
// (who came, from where, a way back) and, if enabled, copresence: other travellers in the same world.
// No dependencies; copresence loads the Supabase client on demand.

const VERSION = "0.0.1";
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
  };
}

/** The link that leaves for `entry` carrying the traveller (SPEC.md §3). */
export function departUrl(entry, { name, color, speed = 0, from = location.href } = {}) {
  const url = new URL(entry);
  const here = new URL(from);
  for (const k of ["warp", "from", "name", "color", "speed", "portal", "ref", "username"]) here.searchParams.delete(k);
  url.searchParams.set("warp", VERSION);
  url.searchParams.set("from", here.href);
  if (clean(name, 24)) url.searchParams.set("name", clean(name, 24));
  if (HEX.test(color ?? "")) url.searchParams.set("color", color.replace(/^#/, "").toLowerCase());
  if (speed) url.searchParams.set("speed", String(Math.min(1, Math.max(0, speed))));
  return url.href;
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
 * @param {string} [options.nexus] where the hotkey leads (The Warp's Nexus)
 * @param {string} [options.hotkey] KeyboardEvent.code of the hotkey, "KeyP" by default
 * @param {boolean} [options.keepUrl] leave the arrival fields in the address (default: tidied once read)
 * @param {boolean} [options.sound] the ring's sound when leaving (default true; needs warp-sound.js next to the kit)
 * @param {boolean | { pill?: boolean, toast?: boolean, labels?: boolean }} [options.ui] what the kit draws (default: all).
 *   A world that already shows its own arrival message passes { toast: false }.
 * @param {{ url: string, key: string } | false} [options.copresence] the relay; false to stay alone
 * @param {() => ({ position: number[], yaw?: number } | null)} [options.getState] where the traveller is, in the world's own units
 * @param {(vec3: number[]) => ({ x: number, y: number } | null)} [options.project] world position → screen pixels, for peer labels
 */
export function init(options = {}) {
  const nexus = options.nexus ?? "https://the-warp.example/warp/";
  const hotkey = options.hotkey ?? "KeyP";
  const parts = options.ui === false ? { pill: false, toast: false, labels: false } : { pill: true, toast: true, labels: true, ...(typeof options.ui === "object" ? options.ui : {}) };
  const ui = parts.pill || parts.toast || parts.labels;
  const arrival = readArrival();
  // tidy the address once the traveller is read (pass keepUrl: true to leave it as it came)
  if (!options.keepUrl) {
    const u = new URL(location.href); let changed = false;
    for (const k of ["warp", "from", "name", "color", "speed", "portal", "ref", "username"]) if (u.searchParams.has(k)) { u.searchParams.delete(k); changed = true; }
    if (changed) history.replaceState(history.state, "", u.pathname + (u.searchParams.toString() ? "?" + u.searchParams : "") + u.hash);
  }
  const stored = (() => { try { return JSON.parse(localStorage.getItem("warp.traveller")) ?? {}; } catch { return {}; } })();
  const me = { name: arrival.name || clean(stored.name ?? "", 24) || "Traveller", color: arrival.color || (HEX.test(stored.color ?? "") ? stored.color : "#9fd3ff"), solo: stored.solo === true };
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
    pill = document.createElement("div"); pill.className = "warpkit-pill"; pill.title = "Open a ring to The Warp";
    pill.innerHTML = `<span>⟁ The Warp</span><kbd></kbd><span class="n"></span><span class="v" role="button" tabindex="0"></span>`;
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
    await openRing(me.color, Math.max(1100, crossing));
    if (crossing) await new Promise((r) => setTimeout(r, 450)); // let the crossing ring out
    location.href = departUrl(entry, { ...me, speed: 0.6 });
  }
  /** Opens the ring and leaves for the Nexus (or `entry`). */
  const openPortal = (entry = nexus) => leave(entry);
  const onKey = (e) => {
    const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable=true]");
    if (!typing && e.code === hotkey && !e.repeat) { e.preventDefault(); openPortal(); }
  };
  addEventListener("keydown", onKey);

  // ---------------------------------------------------------------- copresence (SPEC.md §5)
  let room = null, timer = null, lobby = null;
  const labels = new Map();
  const visit = crypto.randomUUID(); // this visit only, never stored
  const roomName = `world:${location.origin}${location.pathname}`.slice(0, 200);
  async function connect(config) {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.49.1");
    const db = createClient(config.url, config.key, { auth: { persistSession: false } });
    room = db.channel(roomName, { config: { presence: { key: visit }, broadcast: { self: false } } });
    lobby = db.channel("warp:lobby", { config: { presence: { key: crypto.randomUUID() } } }); // a number per world, nothing else
    lobby.subscribe((status) => { if (status === "SUBSCRIBED") lobby.track({ w: location.host.toLowerCase() }); });
    room.on("presence", { event: "sync" }, () => {
      if (me.solo) return;
      const state = room.presenceState();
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
    room.on("broadcast", { event: "state" }, ({ payload }) => {
      const p = !me.solo && peers.get(payload?.k);
      const pos = payload?.p;
      if (!p || !Array.isArray(pos) || pos.length !== 3 || !pos.every(Number.isFinite)) return;
      p.state = { position: pos.map((v) => Math.max(-1e6, Math.min(1e6, v))), yaw: Number.isFinite(payload.y) ? payload.y : 0 };
      p.at = performance.now();
      emit("state", { key: payload.k, ...p });
    });
    room.subscribe((status) => { if (status === "SUBSCRIBED" && !me.solo) room.track({ name: me.name, color: me.color, v: VERSION }); });
    let last = "";
    timer = setInterval(() => { // at most 10 updates a second, and only when something moved
      if (me.solo) return;
      const s = options.getState?.();
      if (!s?.position || s.position.length !== 3 || !s.position.every(Number.isFinite)) return;
      const payload = { k: visit, p: s.position.map((v) => +v.toFixed(3)), y: +(s.yaw ?? 0).toFixed(3) };
      const sig = JSON.stringify(payload);
      if (sig !== last) { last = sig; room.send({ type: "broadcast", event: "state", payload }); }
    }, 100);
  }
  if (options.copresence) connect(options.copresence).catch(() => {});
  /** Travel alone (nobody sees you, you see nobody) or be visible again; remembered for every world. */
  async function setSolo(solo) {
    me.solo = Boolean(solo); save(); pill?.showSolo?.();
    if (me.solo) {
      for (const [key, p] of [...peers]) { peers.delete(key); labels.get(key)?.remove(); labels.delete(key); emit("leave", { key, ...p }); }
      emit("count", 1); if (pill) pill.querySelector(".n").textContent = "";
      await room?.untrack();
    } else await room?.track({ name: me.name, color: me.color, v: VERSION });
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
    arrival,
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
      room?.unsubscribe(); lobby?.unsubscribe(); pill?.remove(); labels.forEach((el) => el.remove());
    },
  };
}
