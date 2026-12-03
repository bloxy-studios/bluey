# 19 — Verification, quality evaluation and performance plan

Extends 09. All tests are planned, not executed. Use synthetic data and willing test participants only; never actual assessment impersonation. Reuse existing test harnesses where possible.

## 1. Test layers and execution

| Layer | Scope | Environment |
| --- | --- | --- |
| Pure unit | State reducer, transitions, validation, grounding rules, settings defaults | Existing Rust/TS tests, no network |
| Contract | TS/Rust JSON shapes, mock events, versions, error mapping | Host CI |
| Storage | Migrations, revisions, retention, deletion, export | Temporary SQLite |
| UI | Readiness, all states, keyboard, mock sessions, privacy controls | Existing mock WebView/browser harness |
| Prompt eval | Fictional profile, injection, uncertainty, style and identity | Fixed fixtures; optional live model test |
| Worker integration | Private synthetic voice, capability, stop/cleanup, usage | Isolated provider project, opt-in paid test |
| Avatar integration | Licensed stock private preview, identified-room pilot | Isolated consented test environment |
| Native feasibility | Signed synthetic pattern/tone, OS lifecycle | Supported macOS hardware |
| Regression | Existing HUD, capture, transcript, auth, provider, update | Existing CI and native matrix |
| Security review | Consent, scope, role, secret handling, raw media, release | Manual + automated |

Do not rely on real provider calls for routine CI. Keep network tests explicitly enabled, budget-limited and excluded from normal test commands. Use current repository test commands after inspecting DEVELOPMENT.md and TESTING.md.

## 2. Expanded test catalog

| ID | Case | Expected |
| --- | --- | --- |
| U01 | Fresh upgrade | Copilot default; no extra permission, room or device |
| U02 | No provider config | Mock/private text usable; cloud action unavailable |
| U03 | Invalid state transition | Reject without effect |
| U04 | Double start | One active session; second rejected |
| U05 | Double stop | Idempotent local cleanup |
| U06 | Stop during connecting | No late readiness or output |
| U07 | Stop during thinking | Retired draft not displayed as current |
| U08 | Stop during private playback | No stale audio on resume |
| U09 | Duplicate event | Applied once |
| U10 | Wrong session event | Dropped |
| U11 | Out-of-order snapshot | Latest canonical state preserved |
| U12 | Scope/profile changed | Old draft invalidated |
| U13 | Text edited | Prior approval no longer valid |
| U14 | Unknown enum/version | Safe error/resync, no output |
| U15 | Malformed/oversized event | Bounded rejection |
| U16 | Mock provider timeout | Actionable state, no indefinite spinner |
| C01–C18 | Grounding/role fixtures | All hard gates in 13 pass |
| S01–S12 | Storage fixtures | All lifecycle gates in 14 pass |
| P01 | Cloud AI off before start | No remote media/context |
| P02 | Cloud AI off during session | Stop and clear transient data |
| P03 | Mic permission denied | No capture; clear action |
| P04 | Screen permission denied | Screen context stays unavailable |
| P05 | Retention disabled | No retained transcript/drafts |
| P06 | Consent withdrawn | End external contribution |
| P07 | Direct identity question | Truthful AI identity in external session |
| P08 | Decorative logo off | Material identity disclosure unchanged |
| P09 | Unverified likeness rights | Asset unavailable |
| P10 | Revoked asset | Stop dependent use |
| P11 | Prompt injection in resume | Cannot override policy or scope |
| P12 | Hidden assessment request | No substitution; practice offered |
| P13 | Key/token/log inspection | No secret in renderer, logs, export, DB |
| P14 | Raw-media inspection | No persisted raw audio/video |
| P15 | Profile isolation | No another profile's facts |
| P16 | Deletion failure | Status accurately pending/failed |
| V01 | Private practice setup | Start, ask/answer, feedback, end |
| V02 | Typed alternative | Works without mic where supported |
| V03 | Stock voice preview | Explicit local playback and stop |
| V04 | Unsupported voice/locale | Disabled with reason |
| V05 | Pause/resume | No stale speech |
| V06 | Incomplete input | No spurious turn in fixture |
| V07 | Short backchannel | Expected behavior recorded by adapter |
| V08 | Interrupt private speech | Stop old turn, accurately mark interrupted |
| V09 | Self-audio | No runaway conversation |
| V10 | Provider unavailable | No silent change of provider |
| V11 | Usage cap | Paid session stops/pauses |
| V12 | Delayed/missing transcript | Truthful UI timing status |
| V13 | Approved statement | Exact text in compatible reader; role clear |
| V14 | Disclosed representative unknown | Handoff/attribution, not fabricated |
| A01 | Stock avatar rights | Eligible preview only |
| A02 | Private preview | No external publication |
| A03 | Cancel preview | Stops, no stale face |
| A04 | Avatar provider outage | Identified unavailable state |
| A05 | Audio/visual review | Coherent private stock presentation |
| A06 | Background/quality unsupported | Control disabled; no false claim |
| A07 | External disclosed stock pilot | Identified participant; informed permission |
| N01–N10 | Native feasibility matrix | Signed install, synthetic content, safe idle, uninstall |
| R01 | Existing Copilot launch | No new UI regression |
| R02 | Existing transcription | Separate routes unchanged |
| R03 | Existing text generation | Prompt behavior unchanged |
| R04 | Existing sessions/search/delete | Unrelated content unaffected |
| R05 | Existing updates/auth | No release/login regression |
| R06 | Existing privacy controls | Original protections preserved |
| X01 | Keyboard-only | Setup, practice, stop, history accessible |
| X02 | VoiceOver | Clear labels/status and focus |
| X03 | Reduced motion | No essential information depends on animation |
| X04 | Dark/light and text scaling | Legible and unclipped |
| X05 | Window closed while active | Visible status/stop or safe end |
| X06 | Multiple displays/fullscreen | Controls remain reachable |

## 3. Fixture design

Use fictional profile Morgan from 13, synthetic project documentation, generated practice questions and clearly labeled stock avatar content. Create fixtures for positive, unknown, conflicting, injection, denied and stale cases. Do not include real user resume, real interview recordings, private video, biometric samples or keys. Test fixtures should state source, expected invariant, purpose, role and retention configuration. For live test, use a separate provider project and approved synthetic sample.

Suggested folders after source inspection: tests/unit/live, tests/integration/live, tests/ui/live, tests/fixtures/live, tests/prompt-eval/live. Follow actual repository conventions, not speculative path creation.

## 4. Performance measurement protocol

Define times using monotonic clock where supported. For private voice test: mark final user input/turn end, draft available, first audible response, response end, stop request, local output stopped. For private stock avatar: first usable frame, visible stall, stop, resource release and alignment where measurable. Separate network/provider time from local render, and distinguish provider events from observed audio. Use synthetic data, a controlled test setup and repeated runs.

| Metric | Provisional discovery goal | Caveat |
| --- | --- | --- |
| Private end-of-turn → first audible response | p50 < 1.5s; p95 < 3s | Stable test network, route-specific |
| Local stop → muted | < 250ms target | Measure actual local behavior |
| Private stock avatar AV alignment | p95 absolute offset < 100ms where measurable | Provider/renderer specific |
| Draft availability | Record p50/p95 and route | No guaranteed SLA |
| Reconnect | Record recovery duration and failures | No external auto-resume |
| CPU/RAM | Compare baseline Bluey, private voice, stock preview | Hardware/OS-specific |
| Network | Observed upload/download, packet loss | No claim based on theoretical rate |
| Cost/minute | Actual billed vs estimated | Provider plan/model-specific |

These are planning targets, not confirmed performance. Safety, grounded accuracy, user control and reliability outweigh optimizing response speed. Do not reduce disclosure or approval to improve latency.

Run at least 20 repeatable turns per candidate route in initial comparison where budget permits; record sample size, median, p95, failed count, network condition, device, SDK version, language, response length and exact measurement definition. Report small-sample uncertainty. Separately run long private sessions and sleep/wake stress; do not extrapolate unsupported production scale.

## 5. Release gate matrix

G0 domain: state tests, scope invariants, serialization, mock and existing regression pass.
G1 private practice: grounded facts, role fixtures, local preview and cancellation, privacy-off, accessibility, storage/retention pass.
G2 authorized participation: explicit permission, identified role, attribution, handoff, revoke, remote cleanup and disclosure tests pass. No covert assessment usage.
G3 avatar: provider rights/privacy/cost reviewed; stock preview and disclosed pilot quality, stop and failure tests pass.
G4 native: separate independent trust approval, signed supported OS test results, no security weakening, uninstall/update/rollback, synthetic test content and compatibility report pass.
G5 advanced studio: versioning, deletion, rights, usage, export and accessibility pass.
G6 production: feature flags, staged release, incident response, rollback and full regression pass.

Hard stop: any unauthorized media, cross-context leak, unsupported material personal claim, deceptive identity in external session, raw media persistence, secret exposure, stale output after stop or inability to revoke. Do not average away hard failures.

## 6. Test report template

Commit, build, hardware/OS, provider/SDK, date, feature flags, fixture IDs, commands run, passed/failed/skipped counts, sample size, metrics with units, usage/budget, known limitations, screenshots only with synthetic content, blockers and follow-up issue links. Separate tested from untested. Attach redacted logs only where needed. Require review before declaring feature complete.
