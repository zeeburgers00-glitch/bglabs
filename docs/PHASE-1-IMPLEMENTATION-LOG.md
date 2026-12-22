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


## Integrated platform slice (Phase 1 foundation + Phase 2 catalog)

- Added a data-driven agent factory/catalog with 900 lightweight reusable profiles across 30 categories. Profiles share the existing runtime and are not 900 concurrent processes.
- Added manifest validation with bounded tool/capability declarations and step limits.
- Added a bounded structured in-memory audit log and permission-check audit events.
- Added `GET /api/jarvis/core/agents`, `GET /api/jarvis/core/agents/:id`, and `GET /api/jarvis/core/audit`.
- Updated core status to report the new catalog and execution-engine boundary.
- Added unit tests for catalog filtering, manifest validation, and audit ordering.

**Not yet verified:** test and lint commands have not been run in a local runtime. Agent profiles currently have no external tool permissions by default. The audit log and task execution records are in-memory and reset on restart; persistent storage, real approval tokens, multi-agent execution, and actual browser/file adapters remain unfinished. This is an integrated foundation, not completion of all four phases.


## Cross-phase integrated slice (Phases 2–3 foundation)

- Added a searchable workflow-template registry with 12 starter workflows spanning research, developer work, productivity, defensive security, and operations.
- Each workflow declares its risk and approval requirement. Templates are metadata and plans only; they are deliberately not executable until a permissioned adapter and approval-token flow exist.
- Added workflow listing and detail endpoints.
- Added a GitHub Actions workflow to run the test suite and TypeScript checks on pushes and pull requests.

**Current verification state:** GitHub Actions has not yet returned a run for the new workflow. No test or type-check pass is claimed. Voice/vision integration, persistent memory/audit, real workflow execution, browser/file adapters, UI integration, and end-to-end low-resource validation remain outstanding.
