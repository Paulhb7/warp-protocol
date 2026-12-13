// The agent kit: what a world gets when its coding agent adds The Warp (site/kit/).
import assert from "node:assert/strict";
import test from "node:test";
import { readArrival, departUrl } from "../kit/warp-kit.js";
import { renderWarp, STYLES, STYLE, IMPACT } from "../kit/warp-sound.js";

test("an arrival is read safely: names cleaned, colours checked, only http(s) return addresses", () => {
  const a = readArrival("?warp=0.2&from=https%3A%2F%2Fatlas.example%2F&name=%3Cimg%20src%3Dx%3EPaul&color=E879F9");
  assert.equal(a.arrived, true);
  assert.equal(a.from.host, "atlas.example");
  assert.equal(a.name, "img srcxPaul");
  assert.equal(a.color, "#e879f9");
  assert.equal(readArrival("?warp=0.2&from=javascript:alert(1)").from, null);
  assert.equal(readArrival("?warp=0.2&from=http://evil.example/").from, null, "plain http only for localhost");
  assert.ok(readArrival("?warp=0.2&from=http://localhost:4802/").from);
  assert.equal(readArrival("?warp=0.2&color=red").color, "");
  assert.equal(readArrival("?warp=0.2&name=" + "a".repeat(80)).name.length, 24);
  assert.equal(readArrival("").arrived, false);
});

test("the 2025 Vibe Jam names are understood", () => {
  const a = readArrival("?portal=true&ref=https://jam.example/game&username=ada");
  assert.equal(a.arrived, true);
  assert.equal(a.from.host, "jam.example");
  assert.equal(a.name, "ada");
});

test("a departure carries the traveller and a return address without old arrival fields", () => {
  const url = new URL(departUrl("https://the-warp.example/warp/", { name: "Paul", color: "#E879F9", speed: 3, from: "https://world.example/play?level=2&warp=0.1&name=Old&from=https://x.example/" }));
  assert.equal(url.searchParams.get("warp"), "0.0.2");
  assert.equal(url.searchParams.get("name"), "Paul");
  assert.equal(url.searchParams.get("color"), "e879f9");
  assert.equal(url.searchParams.get("speed"), "1", "speed is clamped to 0..1");
  const back = new URL(url.searchParams.get("from"));
  assert.equal(back.searchParams.get("level"), "2", "the world's own parameters stay");
  for (const k of ["warp", "name", "from"]) assert.equal(back.searchParams.has(k), false, `${k} is removed from the return address`);
  assert.equal(new URL(departUrl("https://w.example/", { color: "not-a-colour", from: "https://a.example/" })).searchParams.has("color"), false);
});

// A Web Audio stand-in: every node connects, starts and stops; every parameter accepts automation.
function fakeAudio() {
  const param = () => { const p = { value: 0 }; for (const m of ["setValueAtTime", "linearRampToValueAtTime", "exponentialRampToValueAtTime", "setTargetAtTime", "cancelScheduledValues"]) p[m] = (v, t) => { if (!Number.isFinite(v) || !Number.isFinite(t)) throw new Error(`${m}(${v}, ${t})`); if (m === "exponentialRampToValueAtTime" && v <= 0) throw new Error("exponential ramp to 0"); return p; }; return p; };
  const node = () => new Proxy({}, { get(t, k) { if (k === "connect") return (n) => n; if (["start", "stop", "disconnect"].includes(k)) return () => {}; if (!(k in t)) t[k] = param(); return t[k]; }, set(t, k, v) { t[k] = v; return true; } });
  const ctx = { sampleRate: 48000, currentTime: 0, destination: node(), createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
  return new Proxy(ctx, { get(t, k) { if (k in t) return t[k]; if (String(k).startsWith("create")) return () => node(); return undefined; } });
}

test("every ring sound renders without errors, and its crossing lands at IMPACT", () => {
  assert.ok(STYLES.includes(STYLE), "the default style exists");
  for (const style of STYLES) assert.equal(renderWarp(fakeAudio(), 1, 0.8, style), 1 + IMPACT, style);
});
test("v0.0.2: the kit opens a portal on arrival and carries the headset mode", async () => {
  const src = await (await import("node:fs/promises")).readFile(new URL("../kit/warp-kit.js", import.meta.url), "utf8");
  assert.match(src, /export function arriveRing\(/);
  assert.match(src, /options\.arrive !== false \? arriveRing\(me\.color\)/, "the arrival portal opens by default");
  const three = await (await import("node:fs/promises")).readFile(new URL("../kit/warp-three.js", import.meta.url), "utf8");
  assert.match(three, /export function warpXR\(/);
  assert.match(three, /sessiongranted/);
});
