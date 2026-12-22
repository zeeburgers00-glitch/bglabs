# JARVIS — Four-Phase Development Roadmap

**Repository:** `zeeburgers00-glitch/bglabs`  
**Delivery approach:** backend-first, local-first with optional hybrid providers, private by default.  
**Deployment:** explicitly out of scope for these four phases.

## Product goal

Build JARVIS as a modular AI operating system: one central orchestrator, a reusable agent runtime, a large catalog of lightweight agent/skill definitions, permissioned tools, automation, research, coding assistance, defensive cybersecurity, voice/vision, memory, and an operator dashboard.

The target machine previously specified for this project is an Intel i5 2nd generation CPU, 16 GB RAM, no dedicated GPU, and roughly 100 GB free storage. Design for low resource use: lazy-load agents, cap concurrency, use small local models where practical, and allow optional remote model providers. Do not assume 900 agents can run simultaneously. The 900+ target means a searchable catalog of agent profiles and skill bundles that share a small runtime.

## Phase 1 — Core platform and reliability

**Outcome:** a secure, testable foundation that can route a request through models and tools.

### Work
- Inspect and document the existing application structure before modifying it.
- Establish typed configuration and environment validation; never commit secrets.
- Normalize provider adapters and health checks; distinguish configured, reachable, and working providers.
- Implement model routing by capability, availability, latency, context size, and user policy, with safe fallbacks.
- Implement the central request/task schema, planner interface, execution state machine, cancellation, timeouts, and structured errors.
- Add tool registry with schemas, input validation, permission scopes, and audit events.
- Add local persistence interfaces and configuration backup/restore.
- Add baseline unit/integration tests, lint/type checks, and a setup guide.

### Acceptance checks
- Missing or invalid keys produce actionable errors without exposing secret values.
- A request can be planned, routed, executed, cancelled, and audited.
- Provider failure falls back only to an allowed configured provider.
- Tests cover routing, validation, permissions, errors, and persistence.
- App can run locally without deployment.

## Phase 2 — Agent factory, skill system, and memory

**Outcome:** reusable agents can be created, discovered, composed, and safely executed.

### Work
- Build an agent factory with typed manifests: purpose, instructions, tools, model policy, permissions, limits, and tests.
- Build a skill/bundle registry with versioning, dependencies, tags, search, enable/disable, and compatibility checks.
- Create the initial agent families: research, coding, data analysis, writing, planning, productivity, support, media, and defensive security.
- Expand the catalog toward 900+ lightweight agent definitions in batches; reuse shared skills and runtime instead of duplicating code.
- Add multi-agent orchestration: delegation, shared task context, handoffs, result aggregation, and bounded parallelism.
- Add memory layers: session memory, user-approved durable memory, project knowledge, retrieval, source references, and deletion controls.
- Add agent evaluation fixtures and regression tests.

### Acceptance checks
- Agents are data-driven and can be added without changing the orchestration core.
- Each agent declares least-privilege tools and resource limits.
- Multi-agent tasks show traceable steps and recover from an individual agent failure.
- Memory retrieval can show its source and respects user deletion/disable controls.
- Catalog search, filtering, and skill dependency checks work.

## Phase 3 — Real-world tools, automation, and specialist workspaces

**Outcome:** JARVIS can perform useful workflows through permissioned integrations.

### Work
- Build browser automation with allowlists, session isolation, explicit approval for sensitive actions, and screenshots/logs for traceability.
- Build local file and desktop automation behind explicit user permissions and dry-run previews for destructive operations.
- Add workflow builder: triggers, schedules, conditions, retries, approvals, and execution history.
- Add research workspace: multi-source search, page/PDF ingestion, citations, evidence comparison, and exportable reports.
- Add developer workspace: repository understanding, code changes on a branch, test execution, diffs, and reviewable pull requests.
- Add defensive cybersecurity workspace: authorized asset inventory, configuration checks, vulnerability triage, safe validation, and remediation reports. No unauthorized access, credential theft, persistence, or destructive actions.
- Integrate existing connectors only after checking their actual auth and API behavior; label each as unavailable, configured, connected, or verified.
- Add notifications and task history.

### Acceptance checks
- Every external action is permission-checked and recorded.
- Destructive or externally visible actions require a clear approval step.
- Browser/file workflows have timeouts, cancellation, and recovery.
- Research outputs retain source links and distinguish evidence from inference.
- Code changes are isolated on a branch and tested before proposing a merge.
- Security tests run only against explicitly authorized targets.

## Phase 4 — Voice, vision, operator UI, and production-grade QA

**Outcome:** a polished, accessible control center for operating the platform locally.

### Work
- Add speech-to-text, text-to-speech, push-to-talk, configurable wake-word support where feasible, and voice activity controls.
- Add image/screen understanding with explicit capture consent and clear privacy indicators.
- Build dashboard areas: Command Center, Chat, Agents, Agent Builder, Skills, Models, Automations, Research, Developer, Security, Memory, Integrations, History, System Health, and Settings.
- Add live task/agent status, logs, usage/resource metrics, provider health, and searchable audit history.
- Add accessibility, responsive layouts, keyboard navigation, and clear empty/error/loading states.
- Add local-first privacy controls, data export/deletion, encryption for stored secrets where supported, and backup/restore verification.
- Run end-to-end, security, performance, and low-resource tests; document supported hardware and model profiles.
- Prepare a release checklist. Do not deploy unless the owner separately requests it.

### Acceptance checks
- Core workflows are usable from the dashboard and have clear status/error reporting.
- Voice and vision can be disabled independently.
- Sensitive data is not shown in logs or UI by default.
- App remains usable with bounded CPU/RAM and limited concurrency on the target PC.
- Full test suite and documented manual smoke tests pass.

## Cross-phase engineering rules

1. Preserve working existing behavior; audit before replacing.
2. Prefer free/open-source components and local execution; remote APIs are optional, not mandatory.
3. Never hardcode API keys. Provide an `.env.example` with placeholders only.
4. Use least privilege, explicit consent, audit logs, and safe defaults.
5. No deployment in this roadmap.
6. No feature is complete because a UI button exists: it must have a real backend path, validation, error handling, and tests.
7. Report phase completion only after its acceptance checks pass; list blockers honestly.

## Phase delivery format

For each phase, deliver:
- implementation summary and changed-file list;
- architecture decisions and setup/configuration notes;
- tests run with actual results;
- known limitations and remaining work;
- a clear phase status: **not started**, **in progress**, **blocked**, or **verified complete**.

## Initial repository note

At the time this roadmap was added, GitHub repository metadata reported a repository size of 0. Confirm the actual source tree and default branch contents before implementation. If the repository is still empty, establish the application skeleton and import/restore the intended existing BGLabs code before attempting feature work. Do not invent an existing codebase or claim features are implemented without source-level verification.
