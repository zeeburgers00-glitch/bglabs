# Phase 1 implementation log

**Branch:** `jarvis/4-phase-roadmap`  
**Status:** In progress — initial core slice committed.

## Implemented
- Added `server/core/taskPlanner.ts`: bounded task-plan creation, input validation, task capability classification, risk labels, and approval flags.
- Added `POST /api/jarvis/core/plan` to create a plan from a goal.
- Added `GET /api/jarvis/core/status` to report the current core capability and safety policy.
- Added `server/core/taskPlanner.test.ts` with tests for research planning, destructive-action approval, communication approval, and invalid input.
- Added `bun run test` / `npm run test` script using the existing `tsx` dependency.

## Important scope boundary
This first slice is a **planner only**. It does not execute external tools, modify files, send messages, or perform security tests. Those actions must be implemented later behind explicit permission checks and approval gates.

## Not yet verified
The GitHub file writes succeeded, but tests and TypeScript checks have **not** been executed in a local runtime. Do not mark Phase 1 complete until `npm run test` and `npm run lint` pass, and the API endpoints have been smoke-tested locally.

## Remaining Phase 1 work
- Validate request schemas and add rate/size limits for core endpoints.
- Add a permission policy service and structured audit events.
- Add a bounded task execution state machine with cancellation and timeouts.
- Connect planning to the existing LLM router with provider-aware selection and explicit fallback rules.
- Add integration tests and local run instructions.

## Second implementation slice
- Added `server/core/permissionPolicy.ts` with allow / approval-required / deny decisions.
- Added `POST /api/jarvis/core/permission-check` for policy evaluation.
- Added tests for low-risk internal actions, destructive file operations, external communication, authorization checks, harmful cyber requests, and invalid input.
- Expanded the test command to include both core test suites.

**Still not verified locally:** GitHub commits succeeded, but the test suite has not been executed in a local runtime. The permission endpoint is a policy evaluator only; it does not execute actions or mint approval tokens.


## Task execution slice

- Added `server/core/taskExecution.ts` with trusted-handler execution, bounded timeouts, cancellation, and capped in-memory history.
- Added `server/core/taskExecution.test.ts` covering success, failure, cancellation, timeout, and limits.
- Expanded the test script. Tests have not yet been run; Phase 1 remains in progress.
