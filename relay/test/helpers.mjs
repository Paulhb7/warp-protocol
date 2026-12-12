// Test helpers: start `wrangler dev` on free ports and talk to it with real WebSocket clients.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const WRANGLER = join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");

export const freePort = () =>
  new Promise((resolve, reject) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on("error", reject);
  });

/** Starts a local relay with the given vars; resolves to { http, ws, stop }. */
export async function startRelay(vars = {}) {
  const [port, inspector] = [await freePort(), await freePort()];
  const persist = mkdtempSync(join(tmpdir(), "warp-relay-"));
  const args = [WRANGLER, "dev", "--ip", "127.0.0.1", "--port", String(port), "--inspector-port", String(inspector),
    "--persist-to", persist, "--show-interactive-dev-session=false", "--log-level", "warn"];
  for (const [k, v] of Object.entries(vars)) args.push("--var", `${k}:${v}`);
  // own process group, so stop() also ends workerd
  const child = spawn(process.execPath, args, { cwd: ROOT, detached: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const http = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`wrangler dev exited:\n${log}`);
    if (Date.now() > deadline) throw new Error(`wrangler dev did not start:\n${log}`);
    try {
      if ((await fetch(http + "/")).ok) break;
    } catch {}
    await sleep(200);
  }
  return {
    http,
    ws: `ws://127.0.0.1:${port}`,
    log: () => log,
    stop: async () => {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {}
      await new Promise((r) => (child.exitCode !== null ? r() : child.once("exit", r)));
      rmSync(persist, { recursive: true, force: true });
    },
  };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let worldCounter = 0;
/** A fresh world id per test, so tests never share rooms or cached counts. */
export const newWorld = (tag = "w") => `https://test.example/${tag}-${process.pid}-${Date.now().toString(36)}-${worldCounter++}`;

/**
 * A WebSocket client that records every message. `next(type)` waits for the next unread message of that type.
 * `closed` resolves to { code, reason }.
 */
export function connect(base, world, { origin, hello } = {}) {
  const url = `${base}/v1/room?world=${encodeURIComponent(world)}`;
  const ws = new WebSocket(url, origin ? { origin } : {});
  const c = { ws, messages: [], waiters: [] };
  c.opened = new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("unexpected-response", (_req, res) => reject(Object.assign(new Error(`HTTP ${res.statusCode}`), { status: res.statusCode })));
    ws.once("error", reject);
  });
  c.opened.catch(() => {});
  c.closed = new Promise((resolve) => ws.once("close", (code, reason) => resolve({ code, reason: String(reason) })));
  ws.on("message", (data) => {
    const m = JSON.parse(String(data));
    m.at = performance.now();
    c.messages.push(m);
    for (const w of [...c.waiters]) w();
  });
  c.send = (m) => ws.send(typeof m === "string" ? m : JSON.stringify(m));
  /** Resolves with the oldest unconsumed message matching `type`. */
  c.next = (type, timeout = 3000) =>
    new Promise((resolve, reject) => {
      const check = () => {
        for (const m of c.messages) {
          if (m.used || (type && m.t !== type)) continue;
          m.used = true;
          c.waiters = c.waiters.filter((w) => w !== check);
          clearTimeout(timer);
          resolve(m);
          return;
        }
      };
      const timer = setTimeout(() => {
        c.waiters = c.waiters.filter((w) => w !== check);
        reject(new Error(`timed out waiting for ${type ?? "a message"}; got ${JSON.stringify(c.messages.filter((m) => !m.used))}`));
      }, timeout);
      c.waiters.push(check);
      check();
    });
  /** All messages of a type received so far. */
  c.all = (type) => c.messages.filter((m) => m.t === type);
  c.close = () => ws.close();
  if (hello) {
    c.ready = c.opened.then(async () => {
      c.send({ t: "hello", v: "0.0.1", ...hello });
      c.welcome = await c.next("welcome");
      c.peers = await c.next("peers");
      return c;
    });
  }
  return c;
}

/** Opens a traveller that has said hello and received welcome + peers. */
export const traveller = (base, world, name = "Tester", color = "#112233", opts = {}) =>
  connect(base, world, { ...opts, hello: { name, color } }).ready;
