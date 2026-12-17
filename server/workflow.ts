import {
  agentNames,
  finding,
  recommendation,
  type Agent,
  type Finding,
  type Mode,
  type Profile,
  type Recommendation,
  type Report,
} from "../shared/types";
import type { ZodType } from "zod";

type Specialist<I, O> = { goal: string; run: (input: I) => O | Promise<O> };
const documents: Specialist<
  Pick<Profile, "documentId" | "proofAddress" | "payslip">,
  Finding
> = {
  goal: "Inventory required evidence",
  run: (p) => {
    const missing = [
      !p.documentId && "Passport",
      !p.proofAddress && "Address proof",
      !p.payslip && "Payslip",
    ].filter(Boolean);
    return missing.length
      ? {
          status: "Flag",
          summary: "Missing required documents",
          evidence: missing.map((x) => "Missing " + x),
        }
      : {
          status: "Pass",
          summary: "All 3 required documents are present.",
          evidence: [
            "Passport " + p.documentId,
            "Proof of address supplied",
            "Payslip supplied",
          ],
        };
  },
};
const identity: Specialist<{ profile: Profile; inventory: Finding }, Finding> =
  {
    goal: "Reconcile submitted records with profile",
    run: ({ profile: p, inventory }) => {
      if (inventory.status === "Unavailable")
        return unavailable("Document inventory unavailable");
      const fields = [
        ["Name", p.name, p.passportName],
        ["Birth date", p.dob, p.passportDob],
        ["Address", p.address, p.proofAddress],
      ];
      const mismatch = fields.some(([, a, b]) => a !== b);
      return {
        status: mismatch ? "Flag" : "Pass",
        summary: mismatch
          ? "Identity fields differ or lack evidence."
          : "Name, date of birth and address match.",
        evidence: fields.map(
          ([key, a, b]) => key + ": " + a + " / " + (b ?? "missing"),
        ),
      };
    },
  };
const risk: Specialist<
  Pick<Profile, "watchlist" | "confirmedForgery">,
  Finding
> = {
  goal: "Screen supplied synthetic alerts",
  run: (p) => ({
    status: p.confirmedForgery ? "Block" : p.watchlist ? "Flag" : "Pass",
    summary: p.confirmedForgery
      ? "Confirmed document forgery."
      : p.watchlist
        ? "Potential watchlist match."
        : "No elevated risk indicators detected.",
    evidence: [
      "Watchlist match: " + p.watchlist,
      "Confirmed forgery: " + p.confirmedForgery,
    ],
  }),
};
function policy(checks: Finding[]): Recommendation["verdict"] {
  if (checks.length !== 3 || checks.some((c) => c.status === "Unavailable"))
    return "Refer";
  if (checks.some((c) => c.status === "Block")) return "Reject";
  return checks.every((c) => c.status === "Pass") ? "Approve" : "Refer";
}
const synthesis: Specialist<Finding[], Recommendation> = {
  goal: "Consolidate evidence and explain disposition",
  run: (checks) => {
    const verdict = policy(checks);
    return {
      verdict,
      status:
        verdict === "Approve"
          ? "Pass"
          : verdict === "Reject"
            ? "Block"
            : "Flag",
      summary:
        verdict === "Approve"
          ? "All required documents are present, identity details match, and no risk indicators were flagged."
          : checks
              .filter((c) => c.status !== "Pass")
              .map((c) => c.summary)
              .join(" "),
      evidence: checks.map((c, i) => agentNames[i] + ": " + c.status),
    };
  },
};
function unavailable(summary: string): Finding {
  return {
    status: "Unavailable",
    summary,
    evidence: ["Verification incomplete. Manual review required."],
  };
}
export type Adapter = (
  agent: Agent,
  execute: () => Promise<unknown>,
) => Promise<unknown>;
export async function review(
  profile: Profile,
  mode: Mode,
  adapter: Adapter = (_, execute) => execute(),
): Promise<Report> {
  const trace: Report["trace"] = [];
  const log = (actor: Agent, message: string) =>
    trace.push({ actor, message, at: new Date().toISOString() });
  async function dispatch<I, O extends Finding>(
    name: Agent,
    worker: Specialist<I, O>,
    input: I,
    schema: ZodType<O>,
    fallback: O,
  ): Promise<O> {
    for (let attempt = 1; attempt <= 2; attempt++) {
      log(name, worker.goal + " · attempt " + attempt);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const raw = await Promise.race([
          adapter(name, async () => worker.run(structuredClone(input))),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(Error("timeout")), 2000);
          }),
        ]);
        const output = schema.parse(raw);
        log(name, output.status);
        return output;
      } catch (e) {
        log(
          name,
          (e instanceof Error ? e.name : "Failure") +
            (attempt === 1 ? " · retrying" : " · exhausted"),
        );
      } finally {
        clearTimeout(timer);
      }
    }
    return fallback;
  }
  const [d, i, r, s] = agentNames;
  const { documentId, proofAddress, payslip, watchlist, confirmedForgery } =
    profile;
  const [inventory, alerts] = await Promise.all([
    dispatch(
      d,
      documents,
      { documentId, proofAddress, payslip },
      finding,
      unavailable("Document check failed."),
    ),
    dispatch(
      r,
      risk,
      { watchlist, confirmedForgery },
      finding,
      unavailable("Risk check failed."),
    ),
  ]);
  const match = await dispatch(
    i,
    identity,
    { profile, inventory },
    finding,
    unavailable("Identity check failed."),
  );
  const checks = [inventory, match, alerts];
  const result = await dispatch<Finding[], Recommendation>(
    s,
    synthesis,
    checks,
    recommendation.refine(
      (x) =>
        x.verdict === policy(checks) &&
        x.status ===
          ({ Approve: "Pass", Reject: "Block", Refer: "Flag" } as const)[
            x.verdict
          ],
    ),
    {
      ...unavailable("Recommendation failed. Manual review required."),
      verdict: "Refer",
    },
  );
  const gate =
    mode === "exceptions" && result.verdict === "Approve"
      ? "Automatic"
      : "Pending";
  trace.push({
    actor: "Supervisor",
    message:
      gate === "Automatic"
        ? "Clean case automatically cleared in simulation"
        : "Awaiting human review",
    at: new Date().toISOString(),
  });
  return {
    id: crypto.randomUUID(),
    profile,
    mode,
    trace,
    checks,
    result,
    gate,
  };
}
