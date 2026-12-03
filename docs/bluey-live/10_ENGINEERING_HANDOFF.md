# 10 — Engineering handoff and implementation rules

Status: normative planning supplement to 01–09; no feature is shipped. Start here before editing source. Baseline: main 5ba5527f43bcc4dd37fcef5ada4d78e6ed855523. Reconfirm actual source at implementation time.

## 1. Product narrative and problem statement

Bluey is an existing desktop copilot, not a greenfield chatbot. A user can select a mode, supply a resume or project notes, explicitly enable capture, and receive a text suggestion based on current conversation and screen context. This is valuable but leaves a gap: the user must read and speak a suggestion, there is no full private conversational practice experience, and authorized synthetic participants have no separate voice or visual presence.

Bluey Live adds an opt-in conversational runtime. It should feel like a continuous extension of the same context-aware product, not a generic voice chat or a separate account system. A user can rehearse a question, hear a natural grounded example answer, refine it, practice saying it, and receive feedback. A consenting group can invite an identified AI representative for project Q&A or an assistive reader. An optional clearly identified digital presenter can visually communicate the same authorized content.

The original design discussion included voice response, live avatars, lip sync, OBS-like device availability, optional decorative watermark, context-based persona and advanced studios. These are product goals only within the boundaries below. They are not a mandate for undisclosed human impersonation or a way to have an AI complete actual interviews on someone's behalf.

## 2. Canonical terminology

| Term | Meaning | Must not be confused with |
| --- | --- | --- |
| Copilot | Existing text-first HUD and current mode engine | A new Live session |
| Live session | User-initiated, scoped conversational runtime | Persistent profile |
| Profile | Versioned evidence and communication preferences | Legal identity or permission |
| Persona | Style/role for simulation or disclosed representative | Proof of identity |
| Speech preview | Private playback of a candidate script | Permission to send it externally |
| Simulation | Clearly marked practice with synthetic roles | Actual employment assessment |
| Representative | Identified AI participant answering from approved material | Human profile subject |
| Assistive reading | A user's approved words read with appropriate disclosure | Autonomous substitution |
| Avatar | Licensed or authorized synthetic visual presenter | Live footage of a person |
| Decorative watermark | Optional Bluey logo/position | Required AI disclosure |
| Context revision | Immutable snapshot reference for a turn | Global mutable settings |
| Turn | One input/response exchange | Entire session |
| Epoch | Session generation that invalidates stale work | Provider connection ID |
| Output authority | Explicit, revocable session/destination scope | Provider credentials or capture permission |
| External output | Media delivered to other people | Private preview |

## 3. Precedence and scope

1. Existing repository security/privacy and platform invariants remain in force.
2. 01, 08, and the trust rules in 04 define product boundaries; no setting, feature flag or prompt overrides them.
3. 10–20 supply implementation contracts and examples; where a detail conflicts with 01–09, choose the more protective behavior and document the conflict before implementation.
4. Treat documented current source locations as evidence from baseline, not a promise about HEAD.
5. Proposal identifiers (commands, schema names, tables, file paths) are candidates. Reconcile existing naming/conventions, then update the docs in the implementation PR.
6. Tests and real provider experiments establish support; a product wishlist is not a compatibility claim.

Supported scope: private practice, accessible communication with disclosure, authorized identified project representatives, disclosed training and presentations. Out of scope: secretly impersonating any person or replacing a person in a real assessment, liveness/identity verification, disguising synthetic media as live human footage, bypassing monitoring, unsupported device injection, use of unlicensed likeness/voice, storing raw media.

## 4. Existing implementation reconnaissance checklist

Before creating files, inspect:
- root README and docs/ARCHITECTURE.md, AUDIO_ARCHITECTURE.md, AI_ARCHITECTURE.md, MODE_SYSTEM.md, HELPER_PROTOCOL.md, DESIGN.md, SECURITY.md, RELEASING.md, TESTING.md.
- src/context/fusion.ts, budget.ts, relevance.ts; identify existing ContextItem and source contracts.
- src/ai/prompt-builder.ts, engine, request builder, generations; identify where policy versus style is composed.
- src/transcript and src/stores/proactive.ts; identify existing transcript deduplication, event IDs and stale protection.
- src/lib/types, src/lib/tauri/{commands,events,api,transport}.ts, mock transport and bootstrap; identify schema/command naming conventions.
- src-tauri/src/audio, transcription, sidecar, context, settings, permissions, secrets and event bus; identify exclusive audio ownership and cancellation.
- src-tauri/crates/bluey-core, bluey-storage, bluey-protocols; identify shared wire types, migrations, test patterns and versioning.
- src-tauri/swift/BlueyHelper; check helper version negotiation and existing audio/device APIs.
- Existing windows, design primitives and release workflow; determine how to add a Live window without violating signed packaging or privacy.
- Run the repository's existing checks before editing. Record failures as baseline, not regressions caused by Live.

Deliver an inventory with verified paths, current signatures, owners, existing tests and planned modifications. If a named file does not exist, locate the replacement and update this map. Do not create duplicate context, storage, capture or auth systems.

## 5. Architecture invariants

- Rust controls local session lifecycle, output authorization, cancellation, secret access and persistence.
- React is presentation + existing intelligence integration; UI mirrors canonical state, never substitutes local booleans for authorization.
- Provider workers own their scoped remote conversation only. They cannot install devices, authorize destinations, change user settings or open arbitrary context sources.
- LiveKit transport is not the profile database. A provider switch is not an identity switch.
- Existing 16 kHz PCM16 transcription path remains unchanged. A new conversation path is separately owned and format-negotiated.
- Default upgrade/startup is current Copilot; feature flags default off for unreleased phases.
- Private simulation is physically and logically separate from external participation. A preview may not be promoted automatically into a broadcast.
- One active Live session per desktop process in first release. Multiple profiles can be saved; concurrent sessions are deferred.
- No raw audio/video stored locally. Reuse retention settings for permitted transcript data.
- No secrets in frontend state, logs, migrations, examples or public repo.
- Every asynchronous event and result has session/generation identity. Late work never resurfaces after stop.
- User-facing capability states are derived from tested adapter capabilities and actual permissions.

## 6. Definition of ready for a coding task

A task is ready when it identifies its requirement IDs, affected paths (verified), input/output contract, owner process, prerequisites, non-goals, failure cases, tests and rollout flag. It must state whether an API or platform assumption is unverified. If dependencies are missing, implement a deterministic interface/mock first rather than inventing a service response.

## 7. Definition of done

A task is done when code, unit/contract tests, applicable integration tests, mock UI states, accessibility checks, failure handling, documentation and migration/rollback impact are all reviewed. A live provider feature also requires a dated capability report with SDK version, account/region, synthetic test results, cost measurements and limitations. Native features require signed builds, platform test matrix and uninstall verification. A feature is not done solely because a demo works on one machine.

## 8. PR discipline and decision record

Keep PRs small and independently reviewable. Suggested order: types and mock; private session UI; context projection and evaluation; private provider spike; approved script reader; identified meeting participant; stock avatar; gated native feasibility; studio/history; production.

Every PR description should include:
- Requirement IDs implemented; out of scope; links to updated docs.
- New dependency versions and license/maintenance assessment.
- State transition, privacy and data migration impact.
- Exact commands run and outcomes; distinguish host-only tests from macOS tests.
- Manual verification on supported hardware if applicable.
- Risks, open questions, feature-flag default and rollback.

Never modify release/update paths in the same PR as an unrelated UI change. Do not commit credentials, media or private user evidence. Use a separate development room/project and synthetic fixtures. A missing provider key should yield an actionable unavailable state, not block mock development.

## 9. Decision records required before implementation

| ADR | Decision | Gate |
| --- | --- | --- |
| LIVE-ADR-01 | Session authority, private/external isolation, event contract | Before domain types land |
| LIVE-ADR-02 | Provider runtime, broker ownership, hosting | Before live cloud spike |
| LIVE-ADR-03 | Grounding and approval model | Before audible profile content |
| LIVE-ADR-04 | Privacy/data retention/provider terms | Before sending real user content |
| LIVE-ADR-05 | Avatar provider, stock asset licensing | Before avatar pilot |
| LIVE-ADR-06 | Signed native device approach/compatibility | Before native implementation |
| LIVE-ADR-07 | Billing, limits, operational ownership | Before paid feature release |
| LIVE-ADR-08 | Release gates and rollback | Before beta |

Each ADR has context, alternatives, evaluation evidence, decision, consequences, security/privacy impact, rollback and review date. No final provider or native architecture has been selected yet.
