import { test } from "node:test";
import assert from "node:assert/strict";
import cases from "../samples/cases.json" with { type: "json" };
import { review } from "../server/workflow";
test("only clean cases clear automatically", async () => {
  for (const [i, p] of cases.entries()) {
    const r = await review(p, "exceptions");
    assert.equal(
      r.result.verdict,
      ["Approve", "Refer", "Refer", "Refer", "Reject"][i],
    );
    assert.equal(r.gate, i ? "Pending" : "Automatic");
  }
  assert.equal((await review(cases[0], "approval")).gate, "Pending");
});
test("empty output retries twice total and forces referral", async () => {
  let calls = 0;
  const r = await review(cases[0], "exceptions", async (name, next) => {
    if (name === "Risk indicators") {
      calls++;
      return { status: "Pass" };
    }
    return next();
  });
  assert.equal(calls, 2);
  assert.equal(r.result.verdict, "Refer");
  assert.equal(r.gate, "Pending");
});
test("supervisor vetoes unsupported approval", async () => {
  const r = await review(cases[4], "exceptions", async (name, next) =>
    name === "Recommendation"
      ? { verdict: "Approve", status: "Pass", summary: "ok", evidence: ["ok"] }
      : next(),
  );
  assert.equal(r.result.verdict, "Refer");
  assert.equal(r.gate, "Pending");
});
test("transient failure recovers", async () => {
  let fail = true;
  const r = await review(cases[0], "exceptions", async (name, next) => {
    if (name === "Document completeness" && fail) {
      fail = false;
      throw Error();
    }
    return next();
  });
  assert.equal(r.gate, "Automatic");
  assert.ok(r.trace.some((e) => e.message.includes("retrying")));
});
