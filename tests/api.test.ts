import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Report } from "../shared/types";
test(
  "actions survive a restart and cannot be replayed",
  { timeout: 60000 },
  async () => {
    const folder = mkdtempSync(join(tmpdir(), "relay-"));
    const port = String(32000 + Math.floor(Math.random() * 10000));
    const base = "http://127.0.0.1:" + port + "/api/";
    const post = (path: string, data: object) =>
      fetch(base + path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
    let id = "";
    try {
      for (const phase of ["create", "verify"]) {
        const child = spawn(
          process.execPath,
          ["--import", "tsx", "server/index.ts", "--production"],
          {
            env: {
              ...process.env,
              PORT: port,
              DATABASE_PATH: join(folder, "test.sqlite"),
            },
            stdio: ["ignore", "pipe", "inherit"],
          },
        );
        try {
          await Promise.race([
            once(child.stdout, "data"),
            once(child, "exit").then(() => {
              throw Error("server exited");
            }),
          ]);
          if (phase === "create") {
            const run: Report = await (
              await post("review", { id: "ONB-1047", mode: "exceptions" })
            ).json();
            assert.equal(run.gate, "Pending");
            id = run.id;
            assert.equal(
              (await post("action", { id, decision: "Escalated" })).status,
              200,
            );
          } else {
            const state = await (await fetch(base + "state")).json();
            assert.equal(state.runs[0].gate, "Escalated");
            assert.equal(
              (await post("action", { id, decision: "Accepted" })).status,
              409,
            );
          }
        } finally {
          if (child.exitCode === null) {
            const exited = once(child, "exit");
            child.kill();
            await exited;
          }
        }
      }
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  },
);
