import assert from "node:assert/strict";
import test from "node:test";
import { arrival, departUrl, checkManifest, safeReturnUrl, madeWithLabel } from "../reference/warp.js";

test("arrival parameters are checked, trimmed and never HTML", () => {
  const a = arrival("?warp=0.1&from=https%3A%2F%2Fatlas.example%2F%3Fx%3D1&name=%3Cb%3EPaul%3C%2Fb%3E&color=38BDF8&speed=2");
  assert.equal(a.arrived, true);
  assert.equal(a.fromHost, "atlas.example");
  assert.equal(a.name, "bPaul/b");
  assert.equal(a.color, "#38bdf8");
  assert.equal(a.speed, 1);
  assert.equal(arrival("?warp=0.1&from=javascript:alert(1)").from, null);
  assert.equal(arrival("?warp=0.1&from=http://evil.example/").from, null);
  assert.ok(arrival("?warp=0.1&from=http://localhost:4801/").from);
  assert.equal(arrival("").arrived, false);
});

test("Vibe Jam portal names are understood", () => {
  const a = arrival("?portal=true&ref=https://jam.example/game&username=ada&color=ff0000");
  assert.equal(a.arrived, true);
  assert.equal(a.fromHost, "jam.example");
  assert.equal(a.name, "ada");
});

test("departure links carry the traveller and a clean return address", () => {
  const url = new URL(departUrl("https://garden.example/", { name: "Paul", color: "#38bdf8", speed: 0.5, from: "https://atlas.example/?warp-hub" }));
  assert.equal(url.searchParams.get("warp"), "0.0.2");
  assert.equal(url.searchParams.get("from"), "https://atlas.example/?warp-hub");
  assert.equal(url.searchParams.get("color"), "38bdf8");
  assert.equal(url.searchParams.get("speed"), "0.5");
});

test("manifests are validated", () => {
  const ok = { warp: "0.0.1", name: "Neon Garden", entry: "https://garden.example/", rating: "everyone", arrival: { returnPortal: true } };
  assert.deepEqual(checkManifest(ok, "https://garden.example/.well-known/warp.json"), []);
  assert.ok(checkManifest({ ...ok, entry: "http://garden.example/" }).length);
  assert.ok(checkManifest(ok, "https://other.example/.well-known/warp.json").some((p) => p.includes("origin")));
  assert.ok(checkManifest({ ...ok, rating: "adult" }).length);
  assert.equal(safeReturnUrl("ftp://x"), null);
});

test("the drafts 0.1 and 0.2 are still accepted", () => {
  const m = { name: "G", entry: "https://g.example/", rating: "everyone", arrival: { returnPortal: true } };
  for (const v of ["0.0.2", "0.0.1", "0.1", "0.2"]) assert.deepEqual(checkManifest({ ...m, warp: v }, "https://g.example/.well-known/warp.json"), [], v);
  assert.ok(checkManifest({ ...m, warp: "9" }).length);
});


test("madeWith names the AI and tools a world was built with", () => {
  const m = { warp: "0.0.1", name: "G", entry: "https://g.example/", rating: "everyone", arrival: { returnPortal: true } };
  assert.deepEqual(checkManifest({ ...m, madeWith: ["Claude Code", "Blender"] }, "https://g.example/.well-known/warp.json"), []);
  assert.ok(checkManifest({ ...m, madeWith: "Claude" }, "https://g.example/.well-known/warp.json").length);
  assert.ok(checkManifest({ ...m, madeWith: Array(7).fill("x") }, "https://g.example/.well-known/warp.json").length);
});

test("madeWith can name an agent with its exact model", () => {
  const m = { warp: "0.0.1", name: "G", entry: "https://g.example/", rating: "everyone", arrival: { returnPortal: true } };
  assert.deepEqual(checkManifest({ ...m, madeWith: [{ agent: "Codex", model: "GPT-6.3" }, "Blender"] }, "https://g.example/.well-known/warp.json"), []);
  assert.ok(checkManifest({ ...m, madeWith: [{ model: "no agent" }] }, "https://g.example/.well-known/warp.json").length);
  assert.equal(madeWithLabel({ agent: "Claude Code", model: "Claude Opus 4.5" }), "Claude Code · Claude Opus 4.5");
  assert.equal(madeWithLabel("Blender"), "Blender");
});
test("v0.0.2: a traveller in a headset says so, and the manifest's new fields are checked", async () => {
  const { arrival, departUrl, checkManifest } = await import("../reference/warp.js");
  const url = new URL(departUrl("https://example.org/w/", { name: "Ada", color: "#38bdf8", xr: "immersive-vr", from: "https://atlas.example/" }));
  assert.equal(url.searchParams.get("xr"), "immersive-vr");
  assert.equal(new URL(departUrl("https://example.org/w/", { xr: "flat-screen", from: "https://atlas.example/" })).searchParams.has("xr"), false);
  assert.equal(arrival(url.search).xr, "immersive-vr");
  assert.equal(arrival("?warp=0.0.2&xr=<script>").xr, "");
  const base = { warp: "0.0.2", name: "W", entry: "https://example.org/", rating: "everyone" };
  const ok = { ...base, arrival: { returnPortal: true, avatar: "traveller", copresence: true, relay: "wss://relay.example.org", xr: ["immersive-vr"] } };
  assert.deepEqual(checkManifest(ok, "https://example.org/.well-known/warp.json"), []);
  const problems = (arrival) => checkManifest({ ...base, arrival: { returnPortal: true, ...arrival } }, "https://example.org/.well-known/warp.json");
  assert.equal(problems({ avatar: "robot" }).length, 1);
  assert.equal(problems({ copresence: true }).length, 1, "copresence needs the world's own relay");
  assert.equal(problems({ copresence: true, relay: "http://relay.example.org" }).length, 1);
  assert.equal(problems({ xr: ["immersive-everything"] }).length, 1);
  assert.deepEqual(checkManifest({ ...base, warp: "0.1", arrival: { returnPortal: true, copresence: true } }), [], "earlier drafts keep working");
});
