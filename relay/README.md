# Warp relay

The reference copresence relay for The Warp (SPEC.md §5): a Cloudflare Worker with one Durable Object per
world. Travellers in a world see each other (name, ring colour, position, yaw). Nothing is stored: rooms
and positions live in memory and vanish with the last traveller.

Every world can host its own relay on its creator's Cloudflare account; the Warp hub deploys the same code.

## Deploy

```bash
cd relay
npm ci
npx wrangler deploy        # asks you to log in to Cloudflare the first time
```

It runs on the Workers free plan (SQLite-backed Durable Objects; the relay never writes to storage).

## Settings

In `wrangler.toml` under `[vars]`, all optional:

| Variable          | Default | Meaning |
| ----------------- | ------- | ------- |
| `ALLOWED_ORIGINS` | empty   | Comma-separated exact origins (`https://my-world.example`). If set, WebSocket upgrades from any other `Origin`, or none, get 403. |
| `ROOM_SIZE`       | `20`    | Travellers per room. |
| `MAX_PER_WORLD`   | `2000`  | Sockets per world. Beyond it a newcomer gets `{"t":"full"}` and is closed (1013). |

## Endpoints

- `GET /v1/room?world=<id>` with a WebSocket upgrade. `<id>` is the page's `location.origin + location.pathname`
  (http or https, at most 200 characters, no query or hash).
- `GET /v1/count?world=<id>` → `{"world": id, "travellers": n}`, CORS `*`, `Cache-Control: public, max-age=15`.
  `n` counts sockets that said hello. Also cached 15 s with the Cache API (on a custom domain; the
  Cache API does nothing on `workers.dev`).
- `GET /` → one line saying what this is.

## Messages (JSON text frames)

Client → relay:

```json
{"t":"hello","name":"Ada","color":"#ff8800","v":"0.0.1"}
{"t":"state","p":[12.5,0,-3.25],"y":1.57}
```

Relay → client:

```json
{"t":"welcome","id":"k3x9q2","room":1}
{"t":"peers","list":[{"id":"a1b2c3","name":"Bea","color":"#00aa11"}]}
{"t":"tick","s":[["a1b2c3",1,0,2,0.5]]}
{"t":"join","id":"z9y8x7","name":"Cy","color":"#9fd3ff"}
{"t":"leave","id":"a1b2c3"}
{"t":"full"}
```

- The relay assigns the id (6 random characters) and the room: a newcomer joins the lowest-numbered room
  with space. Clients cannot choose either.
- `peers` lists everyone already in the room; right after it, a `tick` gives the last known state of those
  who have one, so people standing still are not invisible.
- Ticks run at 4 Hz: one batched message per client per tick, with only the states that changed in that
  room since the last tick, never the client's own. No change, no tick. Only the latest state per tick is
  kept, so sending faster gains nothing.
- Validation: frames over 512 bytes close the socket (1009); more than 20 frames in any second closes it
  (1008); non-JSON and unknown frames are ignored, as are states before hello and a second hello. Names keep
  letters (any script), digits, space and `._-`, at most 24 characters, default `Traveller`. Colours must
  be `#rrggbb`, else `#9fd3ff`. Positions must be 3 finite numbers, clamped to ±1e6 and rounded to 3
  decimals; yaw is wrapped to [-π, π].

## Cost

Cloudflare prices this per request and per active time, not per message delivered (check the current
Workers and Durable Objects pricing pages):

- Each WebSocket upgrade and each `/v1/count` miss is one request. Incoming WebSocket messages are billed as
  requests at 20:1; outgoing messages are free. A traveller moving non-stop at 4 Hz for an hour is about
  720 requests, so the free plan's 100,000 Durable Object requests a day cover roughly 140 such hours.
- Duration is billed while the world's object is awake (128 MB). The tick timer only runs while someone
  moves and stops after 2 idle seconds; with nobody moving the object hibernates and the sockets stay open
  for free.

## Develop and test

```bash
npm run dev                # wrangler dev on http://localhost:8787
npm test                   # starts wrangler dev on free ports, real WebSocket clients
npm run load               # 1000 clients in one world, 4 Hz, 30 s (N, DURATION, RELAY to change)
```

On an Apple-silicon laptop, `wrangler dev` kept 4 Hz with 1,250 moving clients in one world (5,000 incoming
messages a second) and fell behind at 1,500: one world is one single-threaded object. Measure a deployed
relay before relying on `MAX_PER_WORLD` = 2000 with everyone moving.
