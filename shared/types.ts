import { z } from "zod";
import cases from "../samples/cases.json" with { type: "json" };
export type Profile = (typeof cases)[number];
export const requestSchema = z.object({
  id: z.string(),
  mode: z.enum(["approval", "exceptions"]),
});
export type Mode = z.infer<typeof requestSchema>["mode"];
export const agentNames = [
  "Document completeness",
  "Identity consistency",
  "Risk indicators",
  "Recommendation",
] as const;
export type Agent = (typeof agentNames)[number];
export const finding = z
  .object({
    status: z.enum(["Pass", "Flag", "Block", "Unavailable"]),
    summary: z.string().min(1),
    evidence: z.array(z.string().min(1)).min(1),
  })
  .strict();
export type Finding = z.infer<typeof finding>;
export const recommendation = finding.extend({
  verdict: z.enum(["Approve", "Refer", "Reject"]),
});
export type Recommendation = z.infer<typeof recommendation>;
export type Event = {
  at: string;
  actor: Agent | "Supervisor";
  message: string;
};
export type Report = {
  id: string;
  profile: Profile;
  mode: Mode;
  trace: Event[];
  checks: Finding[];
  result: Recommendation;
  gate: "Pending" | "Automatic" | "Accepted" | "Escalated";
};
