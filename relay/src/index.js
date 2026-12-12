// The Warp · reference copresence relay (SPEC.md §5): a Cloudflare Worker and one Durable Object per world.
// Travellers in the same world see each other: name, ring colour, position, yaw. Nothing is stored:
// sockets, rooms and the latest positions live in memory (and in socket attachments, so they survive
// hibernation) and vanish with the last traveller.
//
//   GET /v1/room?world=<origin+path>   WebSocket upgrade → the world's Durable Object
//   GET /v1/count?world=<origin+path>  { world, travellers } for hubs that show which worlds are busy
//   GET /                              one line saying what this is

import { DurableObject } from "cloudflare:workers";

const TICK_MS = 250;              // 4 Hz: SPEC.md §5 asks travellers for at most 4 states a second
const IDLE_TICKS = 8;             // stop ticking after 2 s with nothing to send, so the object can hibernate
const MAX_FRAME = 512;            // bytes; a hello or a state is well under 200
const FLOOD_FRAMES = 20;          // more than this many frames ...
const FLOOD_MS = 1000;            // ... within this window closes the socket (1008)
const LIMIT = 1e6;                // positions are clamped to ±LIMIT world units
const DEFAULT_COLOR = "#9fd3ff";
const HEX = /^#[0-9a-fA-F]{6}$/;

const intVar = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return n > 0 ? n : fallback;
};
const round3 = (v) => Math.round(v * 1000) / 1000;

/** Letters (any script), digits, space and ._- only; at most 24 characters; never empty. */
export const cleanName = (text) =>
  (typeof text === "string"
    ? Array.from(text.replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/ +/g, " ").trim()).slice(0, 24).join("").trim()
    : "") || "Traveller";

export const cleanColor = (c) => (typeof c === "string" && HEX.test(c) ? c.toLowerCase() : DEFAULT_COLOR);

/** A world id is the page's origin + path, exactly as `location.origin + location.pathname` gives it. */
export function worldId(value) {
  if (typeof value !== "string" || !value || value.length > 200) return null;
  try {
    const u = new URL(value);
    return (u.protocol === "https:" || u.protocol === "http:") && u.origin + u.pathname === value ? value : null;
  } catch {
    return null;
  }
}

/** [x, y, z, yaw] from an untrusted state frame, or null. Rounded so nobody ships 17-digit floats. */
export function cleanState(p, yaw) {
  if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite)) return null;
  const xyz = p.map((v) => round3(Math.max(-LIMIT, Math.min(LIMIT, v))));
  let y = Number.isFinite(yaw) ? yaw : 0;
  y = (((y + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  // rounding can step a hair past ±π; clamp after it
  return [...xyz, Math.max(-Math.PI, Math.min(Math.PI, round3(y)))];
}

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/") {
      return new Response(
        "The Warp copresence relay (SPEC.md §5): WebSocket /v1/room?world=<origin+path>, GET /v1/count?world=<origin+path>. Nothing is stored.\n",
        { headers: { "content-type": "text/plain; charset=utf-8" } },
      );
    }
    if (url.pathname !== "/v1/room" && url.pathname !== "/v1/count") return json({ error: "not found" }, 404);

    const world = worldId(url.searchParams.get("world"));
    if (!world) return json({ error: "world must be the page's origin + path (http or https, at most 200 characters)" }, 400, { "access-control-allow-origin": "*" });
    const stub = env.WORLDS.get(env.WORLDS.idFromName(world));

    if (url.pathname === "/v1/count") return count(url, world, stub, ctx);

    if (request.method !== "GET" || request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return json({ error: "expected a WebSocket upgrade" }, 426);
    }
    // Browsers always send Origin; a relay that serves only its own world lists it here.
    const allowed = String(env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    if (allowed.length && !allowed.includes(request.headers.get("Origin") ?? "")) return json({ error: "origin not allowed" }, 403);

    return stub.fetch(request);
  },
};

/** Travellers in a world. Cached 15 s at the edge so a busy hub page does not wake every world. */
async function count(url, world, stub, ctx) {
  const key = new Request(`${url.origin}/v1/count?world=${encodeURIComponent(world)}`);
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = json({ world, travellers: await stub.travellers() }, 200, {
    "access-control-allow-origin": "*",
    "cache-control": "public, max-age=15",
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

/**
 * One world: all its sockets, split server-side into rooms of ROOM_SIZE. Clients never choose their room or id.
 * Uses the WebSocket Hibernation API: when nobody moves for a while the object is evicted from memory
 * (and stops costing duration) while the sockets stay open; the constructor rebuilds the rooms from
 * each socket's attachment.
 */
export class World extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.roomSize = intVar(env.ROOM_SIZE, 20);
    this.maxSockets = intVar(env.MAX_PER_WORLD, 2000);
    this.seats = new Map();     // socket → { id, room, name, color, s: [x,y,z,yaw] | null, next } (said hello)
    this.rooms = new Map();      // room number → Set of sockets
    this.ids = new Set();
    this.dirty = new Set();      // sockets with a new state since the last tick
    this.frames = new Map();     // socket → times of its last FLOOD_FRAMES frames (memory only: a flood never hibernates)
    this.timer = null;
    this.idle = 0;
    for (const ws of ctx.getWebSockets()) {
      const t = ws.deserializeAttachment();
      if (t?.id) this.seat(ws, t);
    }
  }

  /** RPC for /v1/count: travellers who said hello. */
  travellers() {
    return this.seats.size;
  }

  async fetch(request) {
    const [client, server] = Object.values(new WebSocketPair());
    if (this.ctx.getWebSockets().length >= this.maxSockets) {
      // Say why, then close. Not hibernatable: this socket lives for one message.
      server.accept();
      server.send(JSON.stringify({ t: "full" }));
      server.close(1013, "world full");
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (this.flooding(ws)) return this.drop(ws, 1008, "too many messages");
    const size = typeof message === "string"
      ? (message.length * 3 <= MAX_FRAME ? message.length : new TextEncoder().encode(message).length)
      : message.byteLength;
    if (size > MAX_FRAME) return this.drop(ws, 1009, "message too big");
    if (typeof message !== "string") return;
    let m;
    try {
      m = JSON.parse(message);
    } catch {
      return; // not JSON: ignore
    }
    if (!m || typeof m !== "object") return;
    const t = this.seats.get(ws);
    if (m.t === "hello" && !t) this.hello(ws, m);
    else if (m.t === "state" && t) this.state(ws, t, m);
    // anything else (a second hello, a state before hello, unknown types) is ignored
  }

  async webSocketClose(ws, code) {
    this.leave(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, "bye"); // complete the closing handshake
    } catch {}
  }

  async webSocketError(ws) {
    this.leave(ws);
  }

  // ---------------------------------------------------------------- travellers

  hello(ws, m) {
    let room = 1; // the lowest-numbered room with space
    while ((this.rooms.get(room)?.size ?? 0) >= this.roomSize) room++;
    const t = { id: this.newId(), room, name: cleanName(m.name), color: cleanColor(m.color), s: null, next: null };
    const others = [...(this.rooms.get(room) ?? [])];
    this.seat(ws, t);
    this.save(ws, t);

    this.send(ws, { t: "welcome", id: t.id, room });
    this.send(ws, { t: "peers", list: others.map((o) => this.public(o)) });
    // where everyone already is, so people standing still are not invisible to the newcomer
    const known = others.map((o) => this.seats.get(o)).filter((o) => o.s).map((o) => [o.id, ...o.s]);
    if (known.length) this.send(ws, { t: "tick", s: known });
    const join = JSON.stringify({ t: "join", ...this.public(ws) });
    for (const o of others) this.send(o, join);
  }

  state(ws, t, m) {
    const s = cleanState(m.p, m.y);
    if (!s) return;
    t.next = s; // only the latest state per tick is kept: sending faster gains nothing
    this.dirty.add(ws);
    if (!this.timer) {
      this.idle = 0;
      this.timer = setInterval(() => this.tick(), TICK_MS);
    }
  }

  /** One batched message per traveller per tick, with the states that changed in their room (never their own). */
  tick() {
    const byRoom = new Map(); // room → [[socket, entry]]
    for (const ws of this.dirty) {
      const t = this.seats.get(ws);
      if (!t?.next) continue;
      t.s = t.next;
      t.next = null;
      this.save(ws, t); // the last position survives hibernation, for newcomers
      if (!byRoom.has(t.room)) byRoom.set(t.room, []);
      byRoom.get(t.room).push([ws, [t.id, ...t.s]]);
    }
    this.dirty.clear();

    for (const [room, changed] of byRoom) {
      const movers = new Set(changed.map(([ws]) => ws));
      const all = JSON.stringify({ t: "tick", s: changed.map(([, e]) => e) }); // for everyone who did not move
      for (const ws of this.rooms.get(room) ?? []) {
        if (!movers.has(ws)) {
          this.send(ws, all);
          continue;
        }
        const s = changed.filter(([o]) => o !== ws).map(([, e]) => e);
        if (s.length) this.send(ws, { t: "tick", s });
      }
    }

    if (byRoom.size) this.idle = 0;
    else if (++this.idle >= IDLE_TICKS || !this.seats.size) this.stopTicking();
  }

  stopTicking() {
    clearInterval(this.timer);
    this.timer = null;
  }

  leave(ws) {
    this.frames.delete(ws);
    this.dirty.delete(ws);
    const t = this.seats.get(ws);
    if (!t) return;
    this.seats.delete(ws);
    this.ids.delete(t.id);
    const room = this.rooms.get(t.room);
    room?.delete(ws);
    if (room && !room.size) this.rooms.delete(t.room);
    const msg = JSON.stringify({ t: "leave", id: t.id });
    for (const o of room ?? []) this.send(o, msg);
    if (!this.seats.size) this.stopTicking();
  }

  // ---------------------------------------------------------------- helpers

  seat(ws, t) {
    this.seats.set(ws, t);
    this.ids.add(t.id);
    if (!this.rooms.has(t.room)) this.rooms.set(t.room, new Set());
    this.rooms.get(t.room).add(ws);
  }

  save(ws, t) {
    ws.serializeAttachment({ id: t.id, room: t.room, name: t.name, color: t.color, s: t.s });
  }

  public(ws) {
    const t = this.seats.get(ws);
    return { id: t.id, name: t.name, color: t.color };
  }

  newId() {
    let id;
    do id = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => "0123456789abcdefghijklmnopqrstuvwxyz"[b % 36]).join("");
    while (this.ids.has(id));
    return id;
  }

  flooding(ws) {
    const now = Date.now();
    let times = this.frames.get(ws);
    if (!times) this.frames.set(ws, (times = []));
    times.push(now);
    // the 21st frame arriving less than 1 s after the 1st: more than 20 in one second
    return times.length > FLOOD_FRAMES && now - times.shift() < FLOOD_MS;
  }

  drop(ws, code, reason) {
    this.leave(ws);
    try {
      ws.close(code, reason);
    } catch {}
  }

  send(ws, msg) {
    try {
      ws.send(typeof msg === "string" ? msg : JSON.stringify(msg));
    } catch {} // the socket is already closing
  }
}
