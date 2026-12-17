import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createServer as viteServer } from "vite";
import cases from "../samples/cases.json" with { type: "json" };
import { requestSchema, type Report } from "../shared/types";
import { review } from "./workflow";
if (process.loadEnvFile && (await import("node:fs")).existsSync(".env"))
  process.loadEnvFile();
const db = new DatabaseSync(process.env.DATABASE_PATH || "relay.sqlite");
db.exec(readFileSync("server/schema.sql", "utf8"));
function save(r: Report) {
  db.prepare("INSERT INTO runs VALUES(?,?,?)").run(
    r.id,
    r.profile.id,
    JSON.stringify(r),
  );
}
if (!db.prepare("SELECT id FROM runs LIMIT 1").get())
  save(await review(cases[0], "approval"));
function history() {
  return db
    .prepare(
      "SELECT report,decision,at FROM runs LEFT JOIN actions ON run_id=id ORDER BY runs.rowid DESC",
    )
    .all()
    .map((row) => {
      const report: Report = JSON.parse(String(row.report));
      if (row.decision) {
        report.gate = row.decision as Report["gate"];
        report.trace.push({
          actor: "Supervisor",
          message: "Human decision · " + report.gate,
          at: String(row.at),
        });
      }
      return report;
    });
}
const prod = process.argv.includes("--production");
const vite = prod
  ? null
  : await viteServer({
      root: "client",
      server: {
        fs: { allow: ["client", "shared", "node_modules"] },
        middlewareMode: true,
        hmr: false,
      },
    });
createServer(async (req, res) => {
  const url = req.url || "/";
  function reply(status: number, data: unknown) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  }
  try {
    if (!url.startsWith("/api/")) {
      if (vite) return vite.middlewares(req, res);
      const file = url === "/" ? "/index.html" : url;
      if (!/^\/(index.html|assets\/[\w.-]+\.(js|css|woff2))$/.test(file))
        return reply(404, "Unknown asset");
      res.setHeader(
        "Content-Type",
        file.endsWith(".js")
          ? "text/javascript"
          : file.endsWith(".css")
            ? "text/css"
            : file.endsWith(".woff2")
              ? "font/woff2"
              : "text/html",
      );
      return res.end(readFileSync("client/dist" + file));
    }
    if (req.method === "GET" && url === "/api/state")
      return reply(200, { cases, runs: history() });
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json"
    )
      return reply(400, "Invalid request");
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 1024) return reply(413, "Too large");
    }
    const payload = JSON.parse(body);
    if (url === "/api/review") {
      const input = requestSchema.strict().parse(payload);
      const profile = cases.find((p) => p.id === input.id);
      if (!profile) return reply(404, "Unknown case");
      const run = await review(profile, input.mode);
      save(run);
      return reply(201, run);
    }
    if (url === "/api/action") {
      const run = history().find((r) => r.id === payload.id);
      if (
        !run ||
        run.gate !== "Pending" ||
        !["Accepted", "Escalated"].includes(payload.decision)
      )
        return reply(409, "Review no longer pending or invalid decision");
      db.prepare("INSERT INTO actions VALUES(?,?,?)").run(
        run.id,
        payload.decision,
        new Date().toISOString(),
      );
      return reply(
        200,
        history().find((r) => r.id === run.id),
      );
    }
    reply(404, "Unknown route");
  } catch (e) {
    if (!res.headersSent) reply(400, "Unable to process request");
  }
}).listen(Number(process.env.PORT || 3100), "127.0.0.1", () =>
  console.log("Relay http://127.0.0.1:" + (process.env.PORT || 3100)),
);
