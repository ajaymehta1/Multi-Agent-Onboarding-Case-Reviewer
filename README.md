# Relay | Synthetic onboarding review

Run locally with Node.js 24 LTS and npm. Node's SQLite experimental warning is expected. No API key or separate database service is required.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3100. Optionally copy .env.example to .env to override the port or database file. Run `npm test` for workflow and HTTP persistence tests. For a compiled client, stop the dev server, run `npm run build` then `npm start`. The build type-checks both tiers. The server runs TypeScript via tsx in both modes.

## Walkthrough

The first startup applies server/schema.sql and reviews ONB-1048 in approval mode. Select a case using its ID, choose the approval mode, and run a review. Expand each finding for evidence or switch to the timestamped trace. Accept the recommendation or escalate a pending run. History reopens the stored snapshot. Acceptance of a referral records agreement to refer. No banking operation takes place.

| Synthetic ID | Scenario | Expected outcome |
| --- | --- | --- |
| ONB-1048 | Complete and consistent | Approve |
| ONB-1047 | Passport name differs | Refer |
| ONB-1046 | Missing address proof | Refer |
| ONB-1045 | Possible watchlist match | Refer |
| ONB-1044 | Confirmed forgery flag | Reject |

Only the fixed fixtures in samples/cases.json are supported. Use synthetic data exclusively. All names and records are fictional. Document fields represent metadata. Flags are supplied assumptions, with no external checks.

## Architecture and controls

React and Vite in client/ call a Node HTTP API in server/index.ts. GET /api/state returns fixtures and history. POST /api/review accepts a fixture ID and mode. POST /api/action accepts a pending run ID and a simulated decision. SQLite keeps a JSON snapshot per run and a separate one-to-one action row. A unique key blocks duplicate decisions. The API reconstructs the decision event on read.

shared/types.ts defines TypeScript contracts and Zod output schemas. The supervisor in server/workflow.ts dispatches isolated input copies to deterministic mock agents through an injectable adapter.

1. Document completeness checks passport, address evidence and payslip presence. Risk indicators independently checks supplied watchlist and forgery flags in parallel.
2. Identity consistency consumes the inventory and profile, comparing name, birth date and address against evidence. An unavailable inventory prevents a pass.
3. Recommendation receives the three validated findings and synthesizes a verdict with reasons. The supervisor verifies verdict and status against policy. Unavailable checks take precedence over blocks, then confirmed forgery triggers rejection, then discrepancies trigger referral. Only three passes support approval.
4. Each dispatch has two attempts with a two-second asynchronous deadline per attempt. Invalid or exhausted responses yield an unavailable finding or fallback referral. The finite graph ends at pending human review or simulated automatic clearance. Approval mode always pauses. Exception mode automatically clears only clean approvals. Human disposition is a separate terminal event.

## Limits and production roadmap

This is a local single-user demonstration. The initials are illustrative. There is no authentication, authorization, encryption layer, immutable audit service, live progress stream, or document ingestion. History is unpaginated. In-flight work is lost on restart. Timeouts do not cancel underlying work or interrupt synchronous code. Schema validation cannot establish that a model's claims are true.

Before deployment, isolate the API from development tooling, authenticate reviewers, enforce role and tenant boundaries, encrypt and minimize retained data, and add tamper-evident audit records with actor, policy and model versions. Use durable jobs, cancellation, idempotency, rate limits, monitoring and independent evidence verification. Treat document text as untrusted. Keep execution credentials outside the agent service.

Start in shadow mode with human decisions and measure false approvals, missed exceptions and subgroup performance against adjudicated cases. Require independent validation before enabling a small allowlisted cohort, sample cleared cases for review, and revert to mandatory approval on drift, errors or policy changes. Keep adverse outcomes under human control. Any real action needs a separately authorized service and reconciliation.

## Development disclosure

OpenAI Codex generated the implementation, tests and documentation from the supplied brief. Codex selected SQLite, the typed supervisor, policy gates and synthetic fixtures. The requester specified the product goals and mandatory stack. No additional personal engineering decisions by the candidate have been asserted. The candidate should document their own contributions and review before submission.
