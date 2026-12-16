import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "nemo-smoke-"));
const db = join(dir, "demo.sqlite");
const socket = createServer().listen(0, "127.0.0.1");
await once(socket, "listening");
const port = socket.address().port;
socket.close();
await once(socket, "close");
const env = {
  ...process.env,
  PORT: String(port),
  DB_PATH: db,
  NODE_ENV: "production",
  DATABASE_URL: "",
  GROQ_API_KEY: "",
  RENDER: "false",
};
const start = () =>
  spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    env,
    stdio: "ignore",
  });
const origin = "http://127.0.0.1:" + port;
let child;
async function boot() {
  child = start();
  for (let i = 0; i < 150; i++) {
    if (child.exitCode !== null) throw Error("Unexpected startup failure");
    if (
      await fetch(origin + "/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await pause(200);
  }
  throw Error("Health timeout");
}
async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const done = once(child, "exit");
    child.kill();
    await done;
  }
}
try {
  env.RENDER = "true";
  child = start();
  assert.notEqual(
    (await once(child, "exit", { signal: AbortSignal.timeout(30000) }))[0],
    0,
  );
  console.log("Render rejects missing database");
  env.RENDER = "false";
  await boot();
  const result = await fetch(origin + "/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "restart@example.org",
      password: crypto.randomUUID(),
    }),
  });
  assert.equal(result.status, 200);
  const { token } = await result.json();
  await stop();
  await boot();
  const response = await fetch(origin + "/me", {
    headers: { Authorization: "Bearer " + token },
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).email, "restart@example.org");
  console.log("Dynamic PORT, health and SQLite session restart passed");
} finally {
  await stop();
  try {
    unlinkSync(db);
    rmdirSync(dir);
  } catch {}
}
