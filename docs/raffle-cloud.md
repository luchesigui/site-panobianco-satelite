# Weekly raffle on GitHub Actions

## One live result per authorized attempt

**Every authorized manual live dispatch creates a new draw and delivery.** Its rerun also creates another draw. Bianca's external scheduler is the only timer and dispatches Sunday 11:00 America/Sao_Paulo; the workflow has no native schedule. Repository, workflow on main and authorized event remain checks. Day, time, lateness, a production flag and previous results never decide admission. The workflow has no shared concurrency group. Concurrent attempts proceed independently.

| Operation | Result |
| --- | --- |
| Manual live, run 103 attempt 1 | New private key `live-run-103-1` |
| Explicit rerun of live, run 103 attempt 2 | New private key `live-run-103-2` |
| Another live dispatch with the same date, run 104 attempt 1 | New private key `live-run-104-1` |
| A second process for run 103 attempt 1 | Same key and same saved result, with atomic claim and provider idempotency |
| Manual recover targeting `live-run-103-1` | Resume only that result, regardless of the recovery job's identity |
| Manual recover targeting `2026-12-13` | Look up only the legacy `live-2026-12-13` checkpoint |

The manual live input `period` is an optional reference date such as `2026-12-13`. A valid ISO date becomes private `referenceDate` metadata. Missing or invalid input is ignored. A reference cannot select an existing result or reconstruct that day's eligibility. Independent draws may pick the same person. Fresh eligibility and debt checks apply to each draw at execution time.

## Alerts and monitoring

Bianca's external Hermes monitor observes GitHub runs and private receipts, alerts Guilherme and announces the confirmed result in WhatsApp. The Python helpers and offline monitor model in this repository remain simulation only; the workflow has no watchdog job. The runner logs sanitized failure codes. Alert simulation is separate from result delivery, including the existing TESTE delivery in the hosted mock.

The workflow title identifies the mode before Node starts. The offline helper `projectAttempt` maps an attempt response to the monitor shape and rejects rounded numeric IDs. A future read-only adapter must scope runs to this repository, main and weekly-raffle.yml, include every attempt, preserve exact decimal IDs and project each to `{runId, attempt, mode, eventName, conclusion, jobs?}`. A latest-attempt-only list can hide previous failures. Exclude legacy date-based runs from the new projection. A separate trusted reader returns only `{key, status}` or a verified absence for each attempt. It must reject incomplete queries. Do not copy participant records or email payloads. A sent checkpoint means provider acceptance. Inbox delivery requires separate verification.

The observer reports known live failures on any day, including configuration and startup failures. It checks every completed attempt for its own receipt. Sunday at 12:30 São Paulo is an observation deadline for the expected scheduled live, including an unfinished one. It never gates live. Manual draws, watchdogs and schedules marked `expectedSchedule: false` cannot cover a missing weekly run. A trusted calendar or independent log of expected occurrences could supply that monitoring context. No such service is configured.

Source reads time out after 15 seconds by default. Alert attempts use atomic 60-second leases, stable messages, an idempotent channel, explicit matching delivery receipts and at most three attempts per key. Separate keys track source outages, missing weekly runs and individual attempts. The simulated incident store's `pendingKeys()` reconciles lost replies after an attempt leaves the observation interval. Any future activation needs independent polling, health monitoring, durable storage, bounded transport waits, escalation of exhausted attempts and separate approval.

## Schedule
`weekly-raffle.yml` is manual-dispatch only. Bianca's cron in the Hermes Bianca profile dispatches Sunday 11:00 America/Sao_Paulo and monitors results. GitHub's native schedule, schedule keepalive and watchdog job are intentionally absent, so only one scheduler can trigger a weekly draw. Grok Bot must not trigger or announce raffles. No production variable gates a manual live dispatch.

The application source stays in this public repository. Only operational state lives in `luchesigui/panobianco-raffle-state`, which must remain private. The runner refuses an unexpected state remote or a repository visible through the unauthenticated public API.

## State and recovery
Each new live attempt uses its own private branch `live-run-<run_id>-<run_attempt>`. Existing Sunday and replacement branches are retained without migration. Branch creation uses an explicit empty-ref force-with-lease, and updates use the exact prior SHA. A unique transaction commit prevents identical writes from accidentally being treated as an already-up-to-date push. Every write is read back before continuing.

Lifecycle:
1. Load the complete fresh active candidate pool with the existing EVO exclusion rules, without fetching unit-wide receivables. After atomically claiming the attempt, choose a random candidate and query only that member's overdue receivables. Reject indebted candidates without replacement and repeat until one is eligible; persist only the approved winner. Partial overdue balances exclude; paid, cancelled, future and due-today charges do not. Dates use America/Sao_Paulo, with no historical cutoff. Any malformed, incomplete or failed financial lookup aborts, never treats an API error as debt. The site loads active candidates with private/no-store responses and validates the selected candidate server-side through POST /api/sorteio/selecionar; capture replay retains the saved winner without another validation/draw.
2. Atomically claim the attempt. Only the claim owner can select candidates with Node crypto.randomInt. Rejected candidate IDs are retained in the private selected checkpoint; rejected candidates are not shown as winners.
3. Save the selected winner and minimal participant snapshot before rendering.
4. Render from that saved snapshot through local CDP interception. The capture page selects the saved member ID, not the display name. It cannot choose a new random winner during replay or call the participant API.
5. Verify correct winner ID plus H264, 1080x1920, 30fps and minimum duration.
6. Save the exact email payload including the MP4 before sending. The email contains the winner details and the three publishing instructions.
7. Mark sending, use the full checkpoint key as the Resend idempotency key and save the receipt as sent. New live subjects include the key so independent attempts stay distinguishable.

Recovery after render failure uses the saved snapshot. Recovery after uncertain delivery uses the identical saved payload and key within 23 hours of the original sending timestamp. This limit applies only to uncertain delivery of that checkpoint. An older uncertain send or ambiguous claim requires manual inspection. Never clear state. Check the exact target, receipt and inbox. A completed record is skipped only for the same key. A new live rerun creates a separate record even if an earlier delivery is unresolved.

## Modes

- Manual live uses the attempt identity above. Rerunning an older revision executes that revision's workflow. This change does not migrate previous runs.
- The offline monitor and alert scripts are for simulation only and cannot draw.
- Manual mock, the default, uses a fixed fictional result, skips EVO and never selects a winner. Hosted acceptance still sends a TESTE message and rechecks the same mock checkpoint. Do not use the hosted workflow for offline tests.
- Manual preflight checks the fresh candidate pool without financial lookup, selection, result mutation or email.
- Manual recover requires an existing checkpoint, including an exact replacement key. The input `period` accepts a new key or a legacy Sunday with or without the live prefix. It cannot create a draw.
- Manual replace remains a separate debt-gated operation. The input `period` identifies a completed original attempt or legacy Sunday. Replace verifies current debt, excludes the original winner, and uses a single `<original>-replacement` checkpoint without changing the original. Use live for an independent new draw.

## Configuration
Actions secrets in the source repository:
- EVO_DNS, EVO_TOKEN, EVO_BRANCH_ID: existing EVO eligibility integration.
- RESEND_API_KEY: mail-provider credential.
- RAFFLE_EMAIL_FROM, RAFFLE_EMAIL_TO: authorized sender/recipient.
- RAFFLE_STATE_SSH_KEY: write-enabled deploy key scoped ONLY to the private state repository, not a broad GitHub account token.

The current `onboarding@resend.dev` sender delivers only to the email associated with the Resend account. This is a provisional account-owner-only route, not a branded or general-recipient sender. Verify a domain in Resend before changing recipients or using a branded sender. Do not label real results as TESTE; only mock emails carry that label.

Chromium runs headlessly on hosted Ubuntu with CAPTURE_CHROME_BINARY=/usr/bin/google-chrome. Run media and browser profile use runner temporary storage and are cleaned in finally. The private result repository retains the operational snapshot, exact payload and receipt so recovery never needs a new draw; keep repository access restricted and review retention separately.

## Verification
### Offline incident regression

From the task context directory containing `worktree/`, `test-offline.sh` and `offline.cjs`, run in Bash with Node installed. The wrapper and preload are local validation tools outside the application repository.

```bash
bash test-offline.sh scripts/raffle-{schedule,weekly-cloud,production,concurrency,monitor,monitor-alert,incident,email}.test.mjs
```

The wrapper clears inherited credentials, blocks fetch and socket connections and restricts child processes to Node for this suite. Keep the list explicit. The Git store suite can write commits and push. Workflow mock mode sends actual email. Neither belongs in offline validation.

Expect all tests to pass. The incident fixture covers two manual draws and a rerun in parallel. Expect four independent receipts and no change to the old Sunday record. It also covers same-attempt contention, recovery using identical bytes and key, and legacy recovery. Separate tests cover failure and absence alerts, privacy, authorization and unavailable sources.

### Separate acceptance procedures outside offline validation

Real replay integration, with the local raffle site running, no live draw/email:
    RAFFLE_INTEGRATION=1 node --test scripts/raffle-replay.integration.test.mjs

Entrypoint check, no draw/email:
    node scripts/raffle-weekly-cloud.mjs --check

Acceptance requires the exact received TESTE message, guide, fictional winner and attached MP4. Export MIME even if the inbox summary says has_attachment=false. Decode the received MP4, run FFprobe and inspect sampled frames. Provider acceptance alone is not delivery proof.

The legacy `raffle-cloud-acceptance.yml` remains manual and mock-only. It is not the weekly production workflow.

## Historical deployment and cutover (prior revision)
PR #21 was merged into main (implementation merge a2bcc279f999c77ee142210a4bd539071184aaf7). Independent spec, quality and keepalive reviews passed. Hosted durable-pipeline runs 42855166102 and 42856358569 succeeded: the first invocation sent the test email and the second skipped the sent checkpoint. The exact Gmail message from the durable test was MIME-verified; its received MP4 SHA-256 matched the payload in the private checkpoint, passed FFprobe and sampled/full-resolution visual QA.

Cloud preflight run 42856949403 on main successfully fetched the complete eligible pool without selecting a winner or sending an email. Cutover was verified on 2026-11-10: the old local Hermes raffle job was paused and read back, then RAFFLE_PRODUCTION_ENABLED was set to true and read back; the default-branch weekly workflow was active. Next configured Sunday: 2026-11-15 at 11:00 America/Sao_Paulo. No live draw was performed during migration tests.

The initial legacy mock-only acceptance run 42848219123 attempt 3 also passed. These are verification records, not a substitute for checking current workflow/gate/state before any future rollback.
