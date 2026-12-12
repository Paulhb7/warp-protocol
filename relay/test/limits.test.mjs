// The relay's optional settings: ALLOWED_ORIGINS, MAX_PER_WORLD and ROOM_SIZE.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { connect, newWorld, startRelay, traveller } from "./helpers.mjs";

const OK = "https://ok.example";
let relay;
before(async () => (relay = await startRelay({ ALLOWED_ORIGINS: `${OK}, https://also.example`, MAX_PER_WORLD: 3, ROOM_SIZE: 2 })));
after(async () => relay?.stop());

test("ALLOWED_ORIGINS: other origins and missing Origin get 403", async () => {
  const world = newWorld("origins");
  for (const origin of ["https://evil.example", "https://ok.example.evil.example", undefined]) {
    const c = connect(relay.ws, world, { origin });
    await assert.rejects(c.opened, (e) => e.status === 403, String(origin));
  }
  const good = connect(relay.ws, world, { origin: "https://also.example" });
  await good.opened;
  good.close();
});

test("ROOM_SIZE: rooms of 2", async () => {
  const world = newWorld("size");
  const cs = [];
  for (let i = 0; i < 3; i++) cs.push(await traveller(relay.ws, world, `S${i}`, "#123456", { origin: OK }));
  assert.deepEqual(cs.map((c) => c.welcome.room), [1, 1, 2]);
  cs.forEach((c) => c.close());
});

test("MAX_PER_WORLD: beyond it a newcomer gets {t:'full'} and is closed", async () => {
  const world = newWorld("full");
  const cs = [];
  for (let i = 0; i < 3; i++) cs.push(await traveller(relay.ws, world, `F${i}`, "#123456", { origin: OK }));
  const extra = connect(relay.ws, world, { origin: OK });
  assert.equal((await extra.next("full")).t, "full");
  assert.equal((await extra.closed).code, 1013);

  // a seat frees up: the next one gets in
  cs[0].close();
  await cs[1].next("leave");
  const again = await traveller(relay.ws, world, "Again", "#123456", { origin: OK });
  assert.ok(again.welcome.id);
  [...cs, again].forEach((c) => c.close());
});
