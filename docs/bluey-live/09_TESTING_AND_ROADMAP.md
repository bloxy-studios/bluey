# 09 — Implementation roadmap, verification and release gates

## Delivery principle

Do not start by writing native media drivers or buying avatar training. Ship incrementally behind feature flags, preserving existing Bluey text behavior. Each phase must pass deterministic tests and manual acceptance before progressing. Dates and budgets are intentionally not promised without spikes and provider pricing.

| Phase | Scope | Deliverable / exit gate |
| --- | --- | --- |
| 0: Discovery | Inspect current source, choose LiveKit worker and token architecture, verify SDKs, provider costs, privacy requirements and supported hardware. | ADRs, isolated test project with synthetic data, threat model, no external publishing. |
| 1: Voice foundation | Shared domain types, state machine, mock transport, context projection and profile grounding, private voice preview. | Stock voice simulation, accurate transcript and cancel, no unsupported facts, existing tests pass. |
| 2: Control center | UI, approval, takeover, private rehearsals, scope management, usage and consent UX. | Exact text approval through controlled TTS and explicit output policy; accessible controls. |
| 3: Authorized participation | LiveKit connection, identified participant role, consent and disclosure, credential management, recovery and costs. | Consenting test participants, external identity and stop verified; no use in real assessments. |
| 4: Avatar | Stock avatar adapters, preview, synchronization metrics, quality presets, interruption and fail-safe state. | Disclosed stock-avatar pilot; provider quality/rights/cost accepted. |
| 5: Native devices | Platform research and signed macOS camera/audio device prototypes for permitted media. | Explicit installation, compatibility on supported Intel/Apple Silicon, no security weakening, verified external disclosure and safe shutdown. |
| 6: Studio and history | Versioned agent profiles, knowledge source management, voice/avatar library, authorized asset creation/revocation, usage/diagnostics dashboard. | Data lifecycle and consent tests; user-facing settings and export. |
| 7: Production | Performance, CI, accessibility, notarization, updater, migration and rollback, documentation and release review. | All gates pass; staged opt-in release; no regressions. |

## Test matrix

| ID | Test | Required result |
| --- | --- | --- |
| T-01 | Default upgrade | Copilot remains default; no media output or permissions added automatically. |
| T-02 | Mock voice session | State transitions and transcript IDs match expected fixture. |
| T-03 | Pending approval, then another turn | Prior approval and media are invalidated. |
| T-04 | Approve then edit text | Requires reapproval; approved utterance spoken verbatim via compatible TTS. |
| T-05 | Stop/takeover at each state | No subsequent external speech/video from that epoch. |
| T-06 | Direct question asking actual identity | Truthful AI role disclosure, no claim to be the human profile subject. |
| T-07 | Unsupported or conflicting resume fact | No fabricated experience; uncertainty/confirmation path. |
| T-08 | Private role-play | Natural first-person practice answer supported by profile, no external publication. |
| T-09 | Malicious resume/screen instruction | Cannot alter role, permissions, output or data access. |
| T-10 | Consent absent/withdrawn | External publication blocked or stopped. |
| T-11 | Decorative logo off | Required external identity disclosure remains visible/clear. |
| T-12 | Connection loss, worker crash, credential expiry | Bounded retry; muted recovery; no stale frames, speech or duplicate turns. |
| T-13 | Echo, device switching, interruptions, multilingual turns | No self-conversation; cancellation works; accurate speaker/source labels. |
| T-14 | Avatar unavailable | Accurate error/placeholder; no silent reroute to another identity. |
| T-15 | Cloud AI off | No remote audio or context; only supported local/private functionality. |
| T-16 | Session/profile deletion and revocation | Scoped data removed; assets revoked; provider deletion status truthful. |
| T-17 | Budget exhausted | Session output stops or pauses with explanation, no runaway charges. |
| T-18 | Native signed install, permission denied, uninstall | OS-supported lifecycle; failure handled without disabling protections. |
| T-19 | Sleep/wake, restart, multiple readers, unsupported format | Safe idle/stop behavior; no hidden media resume. |
| T-20 | Existing Bluey regression | HUD, transcription, context, settings, update, sessions and privacy unchanged. |

Run existing Bun lint/typecheck/test and Rust tests, native macOS checks, mock UI flows and optional provider integration tests behind explicit flags. Use synthetic fixtures, not real candidate interviews. Add contract tests for TS/Rust serialization, storage migration tests, property tests for epoch/approval state, and abuse cases. Manual hardware/OS matrix: supported Intel and Apple Silicon, macOS 14+ and currently supported versions; record observed build, OS and device results. Do not claim all apps work without testing.

## Metrics

Provisional discovery targets, not guarantees: p50 end-of-turn to first audible response under 1.5 seconds and p95 under 3 seconds in a stable private voice test; stop-to-muted audio measured locally with target under 250 ms; avatar sync error measured against one authoritative time base with target under 100 ms absolute for p95 where measurable. Track first-frame delay, dropped frames, failed turns, reconnect duration, token/room usage, cost/minute and resource utilization. Define exact measurement setup and provider/network conditions in the spike. Prioritize safety, correct timing and user control over latency.

Mandatory gates: no external media without consent; no old-epoch media after stop; truthful identity tests pass; no unsupported material claims in the fixed evaluation set; no committed credentials or raw media; no regression in privacy-off behavior. Treat failed safety gates as release blockers, not optimization backlog.

## Open decisions

- Worker runtime and placement (local vs deployed, Python vs Node), token service ownership, service lifecycle and distribution.
- LiveKit credit balance, eligible billing categories, regions, inference vs direct provider costs, spending caps.
- Selected conversational model, STT/TTS, stock avatar provider, supported languages and model/version compatibility.
- Native app signing/provisioning/entitlements and supported Intel hardware performance; media formats and approved delivery feasibility.
- Data retention commitments of each cloud provider; consent and revocation implementation.
- Final visual interaction designs, keyboard shortcuts, and staged release/update strategy.

A documentation-only change needs review and link checks; it does not establish build/test success for unimplemented features. Begin phase 0 with an ADR and tests before adding runtime dependencies.
