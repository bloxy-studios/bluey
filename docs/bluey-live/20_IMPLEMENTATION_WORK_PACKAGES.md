# 20 — Dependency-ordered implementation work packages

This is the coding-agent execution backlog, extending 09 and 10. Each package is a proposed PR or small series of PRs. Do not implement all at once. Read actual source and reconcile names first. Only private practice and disclosed/authorized AI participation are supported. Native research is isolated and gated, not an undisclosed human substitution feature.

## 1. Work package template

For each package record: requirement IDs; objective; prerequisites; verified paths; scope/non-goals; design decisions; tasks; tests; feature flag; release gate; rollback; unresolved assumptions. A package is done only when relevant tests, docs, user-visible errors and security/privacy behavior pass. Use synthetic data and no committed secrets.

## 2. Phase 0 — Discovery and ADRs

### WP-00.1 Existing code audit
Depends: none. Requirements: LIVE-01, LIVE-16.
Tasks: inspect current repo architecture, domain types, context and mode engine, audio managers/helper, storage migrations, Tauri command/event and mock transport, settings, signed release, CI. Run baseline checks. Map existing functionality vs proposed. Identify any recent changes since spec baseline.
Output: dated source inventory with exact paths/symbols, current signatures, test commands and integration risks.
Done: no duplicate architecture planned; baseline failures explicitly listed; no code changes required.

### WP-00.2 Architecture/trust ADRs
Depends: 00.1. Requirements: LIVE-04, LIVE-08, LIVE-13.
Tasks: define private/external isolation, authority, disclosure, consent, scope, storage/retention, event versioning, feature flags and review boundaries. Review existing security docs and policy.
Output: ADRs 01/03/04; state and context contracts reconciled.
Done: no ambiguity about private practice, authorized identity or fail-closed behavior.

### WP-00.3 Provider and cost discovery
Depends: 00.1/00.2. Requirements: LIVE-02, LIVE-05, LIVE-06, LIVE-08.
Tasks: verify LiveKit plan/credits, supported SDK/provider/model, worker runtime/deployment, token broker ownership, exact-text route, private simulation, data policies and budget. Record dated official sources. No real user content.
Output: ADR 02/07, capability matrix, test plan and explicitly approved synthetic pilot budget.
Done: chosen initial route or documented no-go; no provider commitment without evidence.

## 3. Phase 1 — Local foundation

### WP-01.1 Domain types and reducer
Depends: 00.1/00.2. Requirements: LIVE-01, LIVE-04.
Tasks: add versioned session/turn/phase/error contracts in existing bluey-core and mirrored TS domain; pure state reducer; session/epoch/sequence validation; state transition tests. No provider SDK.
Done: deterministic transition tests, serialization fixtures, stop from every phase, invalid transition rejection; existing tests pass.
Flag: live foundation, default off.

### WP-01.2 Command/event integration and mock
Depends: 01.1. Requirements: LIVE-01, LIVE-02, LIVE-16.
Tasks: typed Tauri integration using current command/event wrappers; mock session fixture; canonical state store and snapshot reconciliation; safe errors. No external media or paid calls.
Done: mock can start, submit fixture, draft, pause, stop; late/wrong session events dropped; UI contracts documented.

### WP-01.3 Control center and readiness
Depends: 01.2. Requirements: LIVE-01, LIVE-07, LIVE-16.
Tasks: new window/entry point following current architecture, readiness checklist, private state, preview placeholder, transcript, stop/pause, accessibility, mock states. Preserve HUD.
Done: mock UI flow, keyboard stop, disabled provider state, close behavior, no new startup permissions, no hidden active session.

### WP-01.4 Storage/profile migrations
Depends: 00.2/01.1. Requirements: LIVE-03, LIVE-07, LIVE-14.
Tasks: review existing schema, additive migration, profile/source revisions and permitted metadata, retention and deletion. Reuse document/session store.
Done: old DB fixtures migrate, delete/isolate tests pass, no raw media or secrets; rollback documented.

### WP-01.5 Context projection and evaluation
Depends: 01.4. Requirements: LIVE-03, LIVE-09.
Tasks: source selection/revision, fact review/conflict, reuse context fusion and prompt layering, private practice example contract, synthetic fixture suite. Do not override existing HUD prompts.
Done: all hard gates in 13; unsupported facts handled; no cross-profile retrieval; existing prompt evaluation unchanged.

## 4. Phase 2 — Private voice and practice

### WP-02.1 Stock voice preview route
Depends: 00.3/01.2/01.5. Requirements: LIVE-02, LIVE-06, LIVE-08.
Tasks: isolated provider adapter for private preview or controlled TTS, capability descriptor, credential handling via existing trusted layer, synthetic samples, stop/cancel, usage estimate and privacy-off.
Done: dated provider report, no paid calls in default CI, explicit local playback only, error cases and cost controls pass.
Flag: live private voice, default off until verified.

### WP-02.2 Private conversational simulation
Depends: 02.1. Requirements: LIVE-02, LIVE-05, LIVE-09.
Tasks: choose tested route in ADR; private practice turn handling, partial/final support where available, simulated interviewer questions, typed alternative, actual user speech and feedback labeling, interruption and error UX.
Done: practice flow on synthetic fixture, no external publication, grounded examples and role tests, interruption and echo tests, performance baseline recorded.

### WP-02.3 Voice Studio and scenario builder
Depends: 02.1/02.2. Requirements: LIVE-06, LIVE-09, LIVE-14.
Tasks: stock catalog, capability-based filters/settings, private preview and cancellation, practice categories/difficulty, save scenario, private test. No custom voice cloning in first release.
Done: unsupported settings disabled, preview canceled on change, scenario fixture reproducible, accessibility pass.

### WP-02.4 History, feedback and basic usage
Depends: 01.4/02.2. Requirements: LIVE-07, LIVE-08, LIVE-15.
Tasks: timeline role/status, actual user answer feedback, metadata/retention, redacted export/delete, estimates/confirmed usage, session duration/limit.
Done: storage and export tests, no invented transcript, no unknown-as-zero pricing, budget stop and existing session behavior pass.

Gate G1: release private practice only after 19 gates. No external agent, custom likeness or virtual devices needed.

## 5. Phase 3 — Identified authorized participation

### WP-03.1 Permission and identity design review
Depends: G1, ADRs. Requirements: LIVE-04, LIVE-13.
Tasks: define allowed settings, participant permission and visible/audible disclosure, role attribution, handoff and revocation. Review external room integration against trust policy. Disallow real assessment substitution.
Done: approved threat model and explicit no-go conditions; no generic destination output path.

### WP-03.2 Controlled approved statement reader
Depends: 03.1 and verified exact-text provider. Requirements: LIVE-04, LIVE-06.
Tasks: exact statement review, revision invalidation, identified assistive reading within permitted setting, stop/takeover, failure feedback. Test with willing participants, synthetic content. No free-form substitution.
Done: approved content integrity, role disclosure, permission withdrawal, interruption and stale tests pass.
Flag: identified assistive reading, off until G2.

### WP-03.3 Identified project representative pilot
Depends: 03.1, 00.3, 01.5. Requirements: LIVE-03, LIVE-04, LIVE-05, LIVE-08.
Tasks: scoped identified AI room participation, approved knowledge collection, attribution, direct identity truthfulness, unknowns/handoff, consent revocation, connection and usage reporting. No real candidate persona substitution or arbitrary external input.
Done: consenting synthetic project Q&A test, no context leakage, truthful role and handoff, cleanup/usage report. Independent security review.

Gate G2: external participation enabled only for reviewed purposes and destinations. If permission/disclosure cannot be established, keep private or permitted text assistance.

## 6. Phase 4 — Stock avatar and presentation

### WP-04.1 Provider/asset feasibility
Depends: G1; external pilot needs G2. Requirements: LIVE-10, LIVE-11, LIVE-13.
Tasks: evaluate candidates per 17, licensing/retention/deletion, SDK compatibility, pricing, stock preview quality and stop. Synthetic content only. Select provider or no-go.
Done: ADR 05 with dated results, no real likeness or training cost commitment.

### WP-04.2 Avatar Studio private preview
Depends: 04.1, 02.3. Requirements: LIVE-10, LIVE-11, LIVE-13.
Tasks: licensed stock selection, private preview, appearance capability, optional decorative Bluey logo, synthetic status, cancel/failure states, aggregate diagnostics.
Done: no external output, provider limitations accurately shown, no stale video/duplicate audio, tests in 17/19 pass.

### WP-04.3 Disclosed presentation pilot
Depends: G2, 04.2. Requirements: LIVE-10, LIVE-11, LIVE-13.
Tasks: identified stock AI presenter in authorized room with informed test participants; consistent identity, visible disclosure, presentation scope, stop and failure fallback.
Done: rights, disclosure, quality, stop and budget gates pass. No hidden use of personal likeness.
Flag: disclosed stock presentation, default off until G3.

## 7. Phase 5 — Native macOS feasibility (separate approval)

### WP-05.1 Signed camera test pattern
Depends: architecture/security review, ADR 06 discovery. Requirements: LIVE-12.
Tasks: assess modern Core Media I/O extension packaging/signing and explicit approval using an isolated synthetic test-pattern experiment. No real person/AI likeness or live interview integration. Record supported hardware results and uninstall.
Done: signed proof-of-feasibility report, OS approval, safe inactive state, no security weakening.

### WP-05.2 Signed audio test tone
Depends: same gate. Requirements: LIVE-12.
Tasks: assess supported virtual audio approach in isolated synthetic test-tone experiment; evaluate install, explicit selection, silence, stop and uninstall. No covert speech substitution.
Done: signed feasibility and compatibility results.

### WP-05.3 Native release decision
Depends: 05.1/05.2, G2/G3, independent trust review. Requirements: LIVE-12, LIVE-13, LIVE-16.
Tasks: assess whether a disclosed presentation/accessibility device can be safely offered; document permitted destinations, identity disclosure, compatibility, signing, updater, rollback and security. If not, retain app-local/identified-room experience.
Done: ADR 06 decision with evidence; no general-purpose covert replacement or unsupported OS claims. Product code only after separate reviewed specification.

## 8. Phase 6 — Advanced Studio and operations

### WP-06.1 Agent and Knowledge Studio
Depends: 01.4/01.5, G1. Requirements: LIVE-14, LIVE-03.
Tasks: profile/version editor, approved sources, fact provenance/conflict, clone without credentials/rights/authority, private test, deletion/dependency impact.
Done: migration, scope, revision, delete and accessibility tests.

### WP-06.2 Rights and asset lifecycle
Depends: 04.1, policy/provider review. Requirements: LIVE-06, LIVE-10.
Tasks: stock license expiry/revoke/delete; evaluate future verified personal asset eligibility for disclosed purposes; keep unavailable if terms/rights/consent uncertain. No biometric content stored locally.
Done: verified rights lifecycle, truthful deletion, revoke test, no nonconsensual use.

### WP-06.3 Usage, diagnostics and support
Depends: 02.4, provider ADR. Requirements: LIVE-08, LIVE-15.
Tasks: category-level usage and receipts, estimates vs confirmed, caps, redacted diagnostic bundle, error runbooks, support ownership.
Done: billing reconciliation, privacy/log audit, budget controls, documented unknown fees.

## 9. Phase 7 — Production readiness

### WP-07.1 Regression/security/accessibility
Depends: each enabled slice.
Tasks: full tests in 19, prompt/security fixtures, scope/consent/stop, retention, key/log inspection, CPU/RAM/network benchmark, VoiceOver, reduced motion, hardware where relevant.
Done: all hard gates pass; blockers fixed or affected flags off.

### WP-07.2 Packaging and rollout
Depends: 07.1, approved ADR 08.
Tasks: signed release review, existing updater compatibility, staged opt-in rollout, downgrade/rollback, release notes, known limitations, monitoring and incident owner.
Done: no surprise new permissions, existing Copilot default, tested rollback, explicit supported platforms.
No deadline or effort promised without implementation estimates.

## 10. Dependency map

```
00 audit/ADRs/provider discovery
  -> 01 domain + mock + UI + storage + grounding
     -> 02 private speech/practice/history -> G1
        -> 03 authorized identified participation -> G2
        -> 04 stock preview (G1) + disclosed presentation (G2) -> G3
        -> 06 studio/usage (incremental)
  -> 05 isolated native feasibility + independent review -> optional G4
G1/G2/G3/G4 as applicable + 06 -> 07 production and staged flags
```

Do not block private voice development on native device research or avatar provider selection. Ship narrower verified functionality rather than claim all future capabilities at once.

## 11. First coding-agent task (copy into implementation brief)

Read docs/bluey-live/README.md, 10, 11, 12 and 20, then existing architecture/security/audio/AI docs. Perform WP-00.1 and prepare a source audit and ADR proposal; do not write provider or native code. Identify exact existing symbols, test commands, baseline failures, reusable components and changes required for WP-01.1. Preserve current Copilot behavior and privacy defaults. Use fictional data. Report uncertainty, missing access and proposed PR boundaries. Do not treat this planning document as evidence that a feature already exists.

After review, implement WP-01.1 as the first code PR; keep feature disabled, add deterministic tests, report actual results and update documentation with verified file paths.
