// Load test: N travellers in one world, each moving at 4 Hz for DURATION seconds.
//   npm run load                       → starts a local `wrangler dev` and opens 1000 clients
//   N=200 DURATION=10 npm run load     → smaller run
//   RELAY=wss://warp-relay.example.workers.dev npm run load   → against a deployed relay (costs requests!)
// Reports connect success, messages received per client per second, tick interval median/p95 and errors.
import WebSocket from "ws";
import { sleep, startRelay } from "./helpers.mjs";

const N = Number(process.env.N ?? 1000);
const DURATION = Number(process.env.DURATION ?? 30) * 1000;
const BATCH = Number(process.env.BATCH ?? 50); // connections opened in parallel
const world = process.env.WORLD ?? `https://load.example/run-${Date.now().toString(36)}`;

const local = process.env.RELAY ? null : await startRelay({ MAX_PER_WORLD: Math.max(2000, N) });
const base = (process.env.RELAY ?? local.ws).replace(/^http/, "ws").replace(/\/$/, "");
const url = `${base}/v1/room?world=${encodeURIComponent(world)}`;
console.log(`relay ${base} · world ${world} · ${N} clients · ${DURATION / 1000} s at 4 Hz`);

const errors = new Map(); // message → count
const err = (what) => errors.set(what, (errors.get(what) ?? 0) + 1);
const clients = [];
let measuring = false;

function open(i) {
  return new Promise((resolve) => {
    const c = { ws: new WebSocket(url, { origin: "https://load.example" }), welcomed: false, room: 0, msgs: 0, ticks: 0, entries: 0, lastTick: 0, gaps: [], timer: null, closed: false };
    const t0 = performance.now();
    const giveUp = setTimeout(() => { err("no welcome within 15 s"); resolve(c); }, 15_000);
    c.ws.on("open", () => c.ws.send(JSON.stringify({ t: "hello", name: `Load ${i}`, color: "#88ccff", v: "0.0.1" })));
    c.ws.on("message", (data) => {
      const m = JSON.parse(String(data));
      if (m.t === "welcome") { c.welcomed = true; c.room = m.room; c.connectMs = performance.now() - t0; clearTimeout(giveUp); resolve(c); }
      else if (m.t === "full") err("full");
      if (!measuring) return;
      c.msgs++;
      if (m.t === "tick") {
        const now = performance.now();
        if (c.lastTick) c.gaps.push(now - c.lastTick);
        c.lastTick = now; c.ticks++; c.entries += m.s.length;
      }
    });
    c.ws.on("error", (e) => { err(`socket error: ${e.message}`); clearTimeout(giveUp); resolve(c); });
    c.ws.on("close", (code) => { c.closed = true; if (measuring) err(`closed during run (${code})`); clearInterval(c.timer); });
    clients.push(c);
  });
}

// connect in batches
const tc = performance.now();
for (let i = 0; i < N; i += BATCH) await Promise.all(Array.from({ length: Math.min(BATCH, N - i) }, (_, k) => open(i + k)));
const connectS = (performance.now() - tc) / 1000;
const ok = clients.filter((c) => c.welcomed && !c.closed);
const rooms = new Set(ok.map((c) => c.room)).size;
console.log(`connected ${ok.length}/${N} in ${connectS.toFixed(1)} s (${rooms} rooms)`);

// every client walks in a circle at 4 Hz, starting at a random phase within the tick
for (const [i, c] of ok.entries()) {
  setTimeout(() => {
    let step = 0;
    c.timer = setInterval(() => {
      step++;
      if (c.ws.readyState === WebSocket.OPEN) c.ws.send(JSON.stringify({ t: "state", p: [Math.cos(step / 10) * 10 + i, 0, Math.sin(step / 10) * 10], y: step / 10 }));
    }, 250);
  }, Math.random() * 250);
}
await sleep(1000); // let every client start before measuring
measuring = true;
const tm = performance.now();
await sleep(DURATION);
measuring = false;
const seconds = (performance.now() - tm) / 1000;
for (const c of clients) { clearInterval(c.timer); try { c.ws.close(); } catch {} }

const q = (xs, p) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const perClient = ok.map((c) => c.msgs / seconds);
const gaps = ok.flatMap((c) => c.gaps);
const avgEntries = ok.reduce((a, c) => a + c.entries, 0) / Math.max(1, ok.reduce((a, c) => a + c.ticks, 0));
console.log(`connect time per client: median ${q(ok.map((c) => c.connectMs), 0.5).toFixed(0)} ms, p95 ${q(ok.map((c) => c.connectMs), 0.95).toFixed(0)} ms`);
console.log(`messages received per client per second: median ${q(perClient, 0.5).toFixed(2)}, min ${Math.min(...perClient).toFixed(2)}, max ${Math.max(...perClient).toFixed(2)} (ideal: 4)`);
console.log(`states per tick message: ${avgEntries.toFixed(1)} (ideal: ${Math.min(19, Math.max(0, ok.length - 1))} in full rooms)`);
console.log(`tick interval: median ${q(gaps, 0.5).toFixed(0)} ms, p95 ${q(gaps, 0.95).toFixed(0)} ms, p99 ${q(gaps, 0.99).toFixed(0)} ms (ideal: 250)`);
console.log(`messages in: ${(ok.length * 4).toFixed(0)}/s sent to the relay; out: ${(perClient.reduce((a, b) => a + b, 0)).toFixed(0)}/s received`);
console.log(errors.size ? `errors: ${JSON.stringify(Object.fromEntries(errors))}` : "errors: none");
await sleep(500);
await local?.stop();
process.exit(0);
