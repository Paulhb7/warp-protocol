// The relay with its default settings, against `wrangler dev` and real WebSocket clients.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { connect, newWorld, sleep, startRelay, traveller } from "./helpers.mjs";

let relay;
before(async () => (relay = await startRelay()));
after(async () => relay?.stop());

const state = (c, p, y = 0) => c.send({ t: "state", p, y });
const ticksAfter = (c, since) => c.all("tick").filter((m) => m.at > since);
const entries = (ticks) => ticks.flatMap((m) => m.s);

describe("http", () => {
  test("GET / says what this is; unknown paths 404", async () => {
    const res = await fetch(relay.http + "/");
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Warp copresence relay/);
    assert.equal((await fetch(relay.http + "/nope")).status, 404);
  });

  test("world must be an http(s) origin + path of at most 200 characters", async () => {
    for (const world of ["", "nope", "ftp://a.example/x", "https://a.example/x?q=1", "https://a.example/x#h", `https://a.example/${"x".repeat(200)}`]) {
      const res = await fetch(`${relay.http}/v1/count?world=${encodeURIComponent(world)}`);
      assert.equal(res.status, 400, world);
    }
    assert.equal((await fetch(`${relay.http}/v1/count?world=${encodeURIComponent("https://a.example/")}`)).status, 200);
  });

  test("/v1/room without an upgrade is refused", async () => {
    const res = await fetch(`${relay.http}/v1/room?world=${encodeURIComponent(newWorld())}`);
    assert.equal(res.status, 426);
  });

  test("count: travellers who said hello, CORS *, cached 15 s", async () => {
    const world = newWorld("count");
    const a = await traveller(relay.ws, world, "A");
    const b = await traveller(relay.ws, world, "B");
    const silent = connect(relay.ws, world); // connected but never says hello: not counted
    await silent.opened;
    const res = await fetch(`${relay.http}/v1/count?world=${encodeURIComponent(world)}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");
    assert.equal(res.headers.get("cache-control"), "public, max-age=15");
    assert.deepEqual(await res.json(), { world, travellers: 2 });
    for (const c of [a, b, silent]) c.close();
  });
});

describe("protocol", () => {
  test("hello → welcome + peers; join and leave reach the others", async () => {
    const world = newWorld("join");
    const a = await traveller(relay.ws, world, "Ada", "#ff8800");
    assert.equal(a.welcome.room, 1);
    assert.match(a.welcome.id, /^[0-9a-z]{6}$/);
    assert.deepEqual(a.peers.list, []);

    const b = await traveller(relay.ws, world, "Bea", "#00AA11");
    assert.notEqual(b.welcome.id, a.welcome.id);
    assert.deepEqual(b.peers.list, [{ id: a.welcome.id, name: "Ada", color: "#ff8800" }]);
    const join = await a.next("join");
    assert.deepEqual([join.id, join.name, join.color], [b.welcome.id, "Bea", "#00aa11"]);

    b.close();
    const leave = await a.next("leave");
    assert.equal(leave.id, b.welcome.id);
    a.close();
  });

  test("a second hello is ignored: no new id, no rename", async () => {
    const world = newWorld("twice");
    const a = await traveller(relay.ws, world, "Ada");
    const b = await traveller(relay.ws, world, "Bea");
    await a.next("join");
    b.send({ t: "hello", name: "Mallory", color: "#000000", v: "0.0.1" });
    await sleep(400);
    assert.equal(b.all("welcome").length, 1);
    assert.equal(a.all("join").length, 1);
    a.close(); b.close();
  });

  test("ticks: one batched message per tick, latest state only, changed states only, never your own", async () => {
    const world = newWorld("tick");
    const a = await traveller(relay.ws, world, "A");
    const b = await traveller(relay.ws, world, "B");
    const c = await traveller(relay.ws, world, "C");
    const [A, B] = [a.welcome.id, b.welcome.id];

    // A sends three states back to back: the others get only the latest, once
    let t0 = performance.now();
    state(a, [1, 2, 3], 0.1);
    state(a, [4, 5, 6], 0.2);
    state(a, [7, 8, 9], 0.3);
    await b.next("tick");
    await sleep(700);
    for (const peer of [b, c]) {
      const got = entries(ticksAfter(peer, t0));
      assert.deepEqual(got, [[A, 7, 8, 9, 0.3]], "only A's latest state, once");
    }
    assert.equal(ticksAfter(a, t0).length, 0, "A never hears its own state");

    // A and B move: C hears both, A hears only B, B hears only A
    t0 = performance.now();
    state(a, [10, 0, 0]);
    state(b, [20, 0, 0]);
    await sleep(700);
    assert.deepEqual(entries(ticksAfter(c, t0)).sort(), [[A, 10, 0, 0, 0], [B, 20, 0, 0, 0]].sort());
    assert.deepEqual(entries(ticksAfter(a, t0)), [[B, 20, 0, 0, 0]]);
    assert.deepEqual(entries(ticksAfter(b, t0)), [[A, 10, 0, 0, 0]]);
    for (const peer of [a, b, c]) for (const m of ticksAfter(peer, t0)) assert.equal(new Set(m.s.map((e) => e[0])).size, m.s.length, "no id twice in a tick");

    // nobody moves: no ticks at all
    t0 = performance.now();
    await sleep(800);
    for (const peer of [a, b, c]) assert.equal(ticksAfter(peer, t0).length, 0);

    // a newcomer immediately learns where everyone already is
    const d = await traveller(relay.ws, world, "D");
    const first = await d.next("tick", 1000);
    assert.deepEqual(first.s.sort(), [[A, 10, 0, 0, 0], [B, 20, 0, 0, 0]].sort());
    for (const x of [a, b, c, d]) x.close();
  });

  test("rooms of 20: the 21st traveller is in room 2 and sees nothing of room 1", async () => {
    const world = newWorld("rooms");
    const first = [];
    for (let i = 0; i < 20; i++) first.push(await traveller(relay.ws, world, `R${i}`));
    assert.ok(first.every((c) => c.welcome.room === 1));
    assert.equal(first[19].peers.list.length, 19);

    const late = await traveller(relay.ws, world, "Late");
    assert.equal(late.welcome.room, 2);
    assert.deepEqual(late.peers.list, []);
    await sleep(300);
    assert.equal(first[0].all("join").filter((j) => j.id === late.welcome.id).length, 0, "room 1 is not told about room 2");

    const t0 = performance.now();
    state(first[0], [1, 1, 1]);
    state(late, [2, 2, 2]);
    await sleep(700);
    assert.equal(ticksAfter(late, t0).length, 0, "room 2 sees nothing of room 1");
    assert.deepEqual(entries(ticksAfter(first[1], t0)), [[first[0].welcome.id, 1, 1, 1, 0]], "room 1 sees nothing of room 2");

    // a seat frees up in room 1: the next newcomer takes it (lowest room with space)
    first[5].close();
    await first[0].next("leave");
    const next = await traveller(relay.ws, world, "Next");
    assert.equal(next.welcome.room, 1);
    for (const c of [...first, late, next]) c.close();
  });
});

describe("validation", () => {
  test("names, colours, positions and yaw are cleaned", async () => {
    const world = newWorld("clean");
    const a = await traveller(relay.ws, world, "Watcher");
    const bad = await traveller(relay.ws, world, "<b>Zoë 星</b>\n\t a very long name that keeps going", "red");
    const join = await a.next("join");
    assert.equal(join.name, "bZoë 星b a very long name");
    assert.ok([...join.name].length <= 24);
    assert.equal(join.color, "#9fd3ff");

    const anon = connect(relay.ws, world, { hello: { name: { evil: true }, color: ["#123456"] } });
    await anon.ready;
    const j2 = await a.next("join");
    assert.deepEqual([j2.name, j2.color], ["Traveller", "#9fd3ff"]);

    const t0 = performance.now();
    state(bad, [1e9, -1e9, 1.23456789], 7); // clamped, rounded, yaw wrapped
    await sleep(600);
    const [[, x, y, z, yaw]] = entries(ticksAfter(a, t0));
    assert.deepEqual([x, y, z], [1e6, -1e6, 1.235]);
    assert.equal(yaw, Math.round((7 - 2 * Math.PI) * 1000) / 1000);

    // NaN (not JSON), Infinity (1e400), strings, wrong length, missing: all ignored, socket stays open
    const t1 = performance.now();
    bad.send('{"t":"state","p":[NaN,0,0],"y":0}');
    bad.send('{"t":"state","p":[1e400,0,0],"y":0}');
    state(bad, ["1", 0, 0]);
    state(bad, [1, 2]);
    bad.send({ t: "state" });
    bad.send("not json at all");
    await sleep(600);
    assert.equal(ticksAfter(a, t1).length, 0);
    assert.equal(bad.ws.readyState, bad.ws.OPEN);
    for (const c of [a, bad, anon]) c.close();
  });

  test("state before hello is ignored", async () => {
    const world = newWorld("early");
    const a = await traveller(relay.ws, world, "A");
    const early = connect(relay.ws, world);
    await early.opened;
    const t0 = performance.now();
    early.send({ t: "state", p: [1, 2, 3], y: 0 });
    await sleep(600);
    assert.equal(ticksAfter(a, t0).length, 0);
    early.close(); a.close();
  });

  test("a frame over 512 bytes closes the socket", async () => {
    const c = await traveller(relay.ws, newWorld("big"), "Big");
    c.send({ t: "state", p: [1, 2, 3], y: 0, pad: "x".repeat(600) });
    const { code } = await c.closed;
    assert.equal(code, 1009);
  });

  test("20 frames a second is fine; more closes with 1008", async () => {
    const world = newWorld("flood");
    const ok = await traveller(relay.ws, world, "Ok");
    for (let i = 0; i < 19; i++) state(ok, [i, 0, 0]); // hello + 19 = 20 in the first second
    await sleep(1100);
    for (let i = 0; i < 20; i++) state(ok, [i, 1, 0]);
    await sleep(300);
    assert.equal(ok.ws.readyState, ok.ws.OPEN);

    const flood = await traveller(relay.ws, world, "Flood");
    for (let i = 0; i < 30; i++) state(flood, [i, 0, 0]);
    const { code } = await flood.closed;
    assert.equal(code, 1008);
    await ok.next("leave"); // the others are told
    ok.close();
  });
});
