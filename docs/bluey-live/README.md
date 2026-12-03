# Bluey Live — product and engineering specification

Status: proposed, documentation only. Baseline: main at 5ba5527f43bcc4dd37fcef5ada4d78e6ed855523. No feature is implemented by these documents.

Bluey Live expands the existing text-first desktop copilot into an optional conversational voice and visual experience: private interview and meeting rehearsal, accessible approved speech, identified AI representatives in permitted meetings, and disclosed digital presenters. It reuses existing context, local sessions, capture, privacy, authentication and UI rather than building a second product. Context-grounded practice examples can use natural first-person language without inventing experience. External AI participation remains truthful about the speaker's identity; the project does not support covert candidate substitution or undisclosed impersonation.

## How to use this folder

The original 01–09 documents describe product intent and high-level architecture. The detailed 10–20 supplements translate them into implementation rules, requirements, domain contracts, fixtures, data schema, screens, provider decisions, release gates and dependency-ordered work packages. Start with 10, then 11 and 20 if implementing. For a specific task read the relevant detailed document plus original overview. All interfaces/paths are proposals unless explicitly described as verified existing source. Reconfirm the current main source and update the specification with actual implementation evidence.

## Product and architecture overview

| Document | Purpose |
| --- | --- |
| [01_PRODUCT_REQUIREMENTS.md](01_PRODUCT_REQUIREMENTS.md) | Goals, use cases, modes, features, exclusions, acceptance criteria |
| [02_SYSTEM_ARCHITECTURE.md](02_SYSTEM_ARCHITECTURE.md) | Existing code integration, component boundaries, session contracts |
| [03_VOICE_AND_LIVEKIT.md](03_VOICE_AND_LIVEKIT.md) | Voice runtime, providers, turn handling, approval and reliability |
| [04_CONTEXT_AND_PERSONA.md](04_CONTEXT_AND_PERSONA.md) | Profile grounding, first-person practice, truthful identity, prompt and evaluation contract |
| [05_AVATAR_STUDIO.md](05_AVATAR_STUDIO.md) | Avatar profiles, provider adapters, rendering, consent and audiovisual output |
| [06_MACOS_VIRTUAL_DEVICES.md](06_MACOS_VIRTUAL_DEVICES.md) | Native camera/microphone research and authorized output requirements |
| [07_UX_AND_SETTINGS.md](07_UX_AND_SETTINGS.md) | Control center, workflows, settings, studio, accessibility |
| [08_SECURITY_PRIVACY_AND_TRUST.md](08_SECURITY_PRIVACY_AND_TRUST.md) | Threat model, consent, credential isolation and data lifecycle |
| [09_TESTING_AND_ROADMAP.md](09_TESTING_AND_ROADMAP.md) | Acceptance tests, milestones, release gates and unresolved decisions |

## Detailed engineering specification

| Document | Purpose |
| --- | --- |
| [10_ENGINEERING_HANDOFF.md](10_ENGINEERING_HANDOFF.md) | Product narrative, vocabulary, codebase audit, invariants, definition of ready/done, ADRs |
| [11_DETAILED_PRODUCT_BACKLOG.md](11_DETAILED_PRODUCT_BACKLOG.md) | User journeys, granular feature requirements, acceptance scenarios, release slices |
| [12_DOMAIN_STATE_AND_CONTRACTS.md](12_DOMAIN_STATE_AND_CONTRACTS.md) | State machine, type definitions, commands, events, ownership, failure semantics |
| [13_CONTEXT_INTELLIGENCE_AND_EVALS.md](13_CONTEXT_INTELLIGENCE_AND_EVALS.md) | Evidence rules, retrieval, role-specific prompts, sample profile and evaluation fixtures |
| [14_STORAGE_AND_DATA_LIFECYCLE.md](14_STORAGE_AND_DATA_LIFECYCLE.md) | Proposed entities, relationships, revisions, migration, retention, export and deletion |
| [15_PROVIDER_AND_RUNTIME_DECISIONS.md](15_PROVIDER_AND_RUNTIME_DECISIONS.md) | LiveKit route/runtime comparison, auth, capabilities, credits and discovery report |
| [16_SCREEN_BY_SCREEN_UX.md](16_SCREEN_BY_SCREEN_UX.md) | Functional screen specifications, states, flows, controls, accessibility |
| [17_AVATAR_AND_NATIVE_FEASIBILITY.md](17_AVATAR_AND_NATIVE_FEASIBILITY.md) | Provider due diligence, rights, stock preview, isolated signed native feasibility and gates |
| [18_FAILURES_SECURITY_AND_OPERATIONS.md](18_FAILURES_SECURITY_AND_OPERATIONS.md) | Trust boundaries, error taxonomy, runbooks, diagnostics, incident and rollout requirements |
| [19_TEST_PLAN_AND_PERFORMANCE.md](19_TEST_PLAN_AND_PERFORMANCE.md) | Expanded test matrix, measurement protocol, release gates and report |
| [20_IMPLEMENTATION_WORK_PACKAGES.md](20_IMPLEMENTATION_WORK_PACKAGES.md) | Dependency-ordered coding packages, deliverables, first agent task |

## Core decisions

- Preserve existing Copilot, modes, transcription providers, local sessions and privacy settings.
- Add a separate Live session lifecycle and opt-in media output; text suggestions never imply permission to speak or publish.
- Prioritize a voice-only private preview, then authorized spoken contributions, then disclosed stock avatar rendering and platform feasibility. Ship native virtual devices only after consent/disclosure, signing and compatibility gates pass.
- Use LiveKit as a candidate media transport and agent runtime, not the sole source of context or durable application state. Evaluate inference versus bring-your-own-provider billing.
- Start with stock or appropriately licensed avatars and voices, then evaluate consent-verified personal assets only for permitted disclosed use. No local generative video model in initial release.
- Separate optional decorative Bluey logo from required AI identity disclosure in external AI-generated sessions. A branding toggle must not suppress material identity information.
- First-person language is supported for scripts, clearly marked role-play and approved attributed quotes grounded in evidence. In external conversations, the agent identifies itself accurately, including when asked, and does not stand in for a human in a real assessment.
- No raw media retention, new automatic capture or external publication on upgrade. No credentials in public documentation.
- No provider, SDK, platform compatibility, latency or credit eligibility claim without observed verification.

## Recommended starting point

WP-00.1 code audit and WP-00.2 ADRs first. Next WP-01.1 domain and reducer, then mock transport and private practice. Do not begin with native drivers, avatar training or multiple provider integrations. Review the detailed requirements and tests before coding. Keep each change independently reviewable and default feature flags off.

## Existing references

[Architecture](../ARCHITECTURE.md) · [Audio](../AUDIO_ARCHITECTURE.md) · [AI](../AI_ARCHITECTURE.md) · [Modes](../MODE_SYSTEM.md) · [Security](../SECURITY.md) · [Permissions](../MACOS_PERMISSIONS.md) · [Helper protocol](../HELPER_PROTOCOL.md) · [Testing](../TESTING.md) · [Releasing](../RELEASING.md)

The docs are a proposed engineering blueprint, not source changes or executed tests. Existing paths, architecture and platform assumptions must be verified at implementation time. No API key, customer resume, private media or user identity belongs in this public documentation.
