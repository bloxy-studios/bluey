# 17 — Avatar and macOS device feasibility program

Extends 05 and 06. This is a staged research/acceptance plan for private previews and disclosed presenters, not a recipe for covert replacement of a human camera or microphone. No native media implementation is authorized by this document. Do not connect personal-likeness generation to an external virtual device before an independent purpose, rights and disclosure review. No actual assessment substitution.

## 1. Scope decisions

Phase A: private avatar preview using a licensed stock/fictional character and synthetic demonstration content.
Phase B: identified AI presenter in an authorized LiveKit room with informed participants.
Phase C: separately evaluate signed system-recognized devices for synthetic test content, disclosed accessibility and presentations.
Future: personal likeness/voice asset support only where independently verified consent, license, provider policy, revocation and truthful external identity can be maintained. If not, keep it unavailable.

Non-goals: unrestricted deepfake creation, real-person face swap into a meeting camera, covert voice replacement, bypassing identity/liveness checks, removing material AI labels, local real-time generative video training, legacy injection, system security weakening.

## 2. Avatar provider review

LiveKit documents stock avatar integrations and standard room video rendering. Provider plugin availability differs by SDK language; the official current list includes options such as Anam, Beyond Presence, D-ID, Tavus and others. This is a shortlist for evaluation, not endorsement or confirmed entitlement.

| Review area | Evidence / question | No-go condition |
| --- | --- | --- |
| License | Terms explicitly cover intended stock asset and use | Unclear rights or prohibited purpose |
| Identity | AI disclosure and provider label requirements | Requires hidden synthetic identity |
| SDK | Actual version/runtime support and private demo | Unsupported required platform |
| Input | Required media/text and data minimization | Requires unnecessary sensitive profile data |
| Quality | Test stock preview, expression consistency, lip sync | Misleading/unstable representation |
| Controls | Start/stop, health, cancellation, error behavior | Cannot stop reliably |
| Deletion | Asset revoke/delete and retention documentation | No acceptable revocation route |
| Privacy | Region, subprocessors, retention, training policy | Incompatible with privacy requirements |
| Billing | Documented units, credits applicability, minimums | Unknown or unacceptable cost |
| Operations | Quota, status, incident process, updates | No maintainable recovery path |

Candidate worksheet per provider: dated official link, SDK language/version, test project, stock asset rights, permitted purposes, required data, privacy/retention, cost estimate, measured private preview quality, stop/reconnect results, limitations and go/no-go.

## 3. Stock preview UX requirements

- Preview is explicitly private and visibly labeled as synthetic; use an isolated demonstration room with no external participants.
- User selects stock/fictional character, permitted voice and short synthetic script; no real resume or biometric sample in a feasibility test.
- Show loading, ready, listening/standby, speaking, stopped, unavailable and expired-license states.
- Allow background, framing, quality and logo controls only where supported; don't promise provider behavior.
- Keep one coherent audio/visual presentation in the private preview; test for double audio and misaligned animation.
- On cancellation, stop visible playback and release provider resources; a stopped preview never silently starts again.
- On provider failure, show identified unavailable placeholder rather than a stale face. Text-only and voice-only private alternatives must be explicit.
- Record aggregate timing/quality results, not raw media or likeness files.

## 4. Asset and rights lifecycle

| State | Meaning | User action |
| --- | --- | --- |
| stockAvailable | Licensed stock option available for stated purpose | Select and preview |
| reviewRequired | Rights or provider eligibility unresolved | Inspect requirements; no use |
| consentPending | Future personal asset consent not verified | Complete approved process; no output |
| active | Rights and scoped approval valid | Permitted preview/use |
| expired | License or consent expired | Renew or remove |
| revoked | Permission withdrawn | Stop dependent use immediately |
| deletionPending | Remote deletion request submitted | Show actual status |
| deletionConfirmed | Provider confirmed deletion | Remove local references |
| deletionFailed | Remote cleanup failed/unknown | Retry or support; no false success |

Consent for a likeness is separate from permission to use an avatar in a specific external context. Asset metadata includes provenance, license/consent reference, permitted purpose, expiry/revocation and provider reference. Never copy rights by cloning a profile. No biometric template, training media or private recordings in repo or SQLite.

## 5. Quality and acceptance methodology

Use synthetic spoken samples (short greeting, numbers, varied sentence lengths, silent pause, interrupted sample) and licensed stock avatar. Test 5-minute preview and repeated start/stop under typical and constrained network. Where provider supports metrics, measure time to first usable frame, dropped frames, stalled states, audible/visible alignment, cancellation and resource use; otherwise report measurement unavailable. Evaluate listening state, mouth alignment, framing, expression stability and accessibility by human review. Record model/provider/version and conditions. Do not market a quality or FPS target without observed evidence.

Provisional gates: no duplicate audio, no stale representation after stop, clear synthetic identity in external disclosed mode, no undisclosed publication, independently tested stop and revoke, no retained raw media. Quantitative quality thresholds set after baseline, not guessed as guaranteed.

## 6. Native macOS research

Apple documents Core Media I/O camera extensions on macOS 12.3 and later. Bluey's current baseline says macOS 14+ and both Intel/Apple Silicon. Compatibility must be tested. Apple also documents Audio Server Driver Plug-ins for virtual audio devices; AudioDriverKit documentation distinguishes physical device support and recommends audio server plug-ins for virtual devices. Do not assume a DriverKit physical-device sample is the correct virtual microphone approach.

Candidate comparison:
| Technology | Evaluation | Constraints |
| --- | --- | --- |
| Core Media I/O system camera extension | Supported camera test-pattern feasibility | Signing, provisioning, OS user approval, bundle/update lifecycle |
| Core Audio audio server driver plug-in | Supported virtual audio test-tone feasibility | Installer/uninstall, permissions, architecture, audio subsystem stability |
| Existing app-local preview | Initial fallback for private use | No system device exposure |
| Legacy camera injection / security weakening | Rejected | Incompatible with product security |

Read Apple's official documentation and current signing policy. Before any integration, investigate extension packaging within Tauri's signed/notarized release flow, entitlement availability and ordinary unprivileged user UX. No requirement to disable SIP, library validation, sandboxing or security settings. Test on supported genuine macOS hardware; do not equate a Hackintosh test with supported-platform certification.

## 7. Native feasibility milestones

N0: record current signing identity availability, release architecture, OS support and distribution constraints. No changes to current updater.
N1: isolated signed camera test-pattern experiment using public Apple sample/template concepts; no AI likeness, user camera substitution or real meeting. Verify enumeration, explicit approval, inactive state and uninstall.
N2: isolated virtual audio test-tone experiment with supported approach; no synthetic impersonation. Verify enumeration, inactive silence, stop and uninstall.
N3: record native lifecycle under restart, sleep/wake, process crash, permission revoke, update, multiple readers, unsupported formats and resource contention.
N4: security review of app/extension boundary and release packaging, then decision on whether a disclosed presentation/accessibility device feature can be offered.
N5: only approved product integration and external trust review; separately establish consent and material disclosure. If either fails, keep app-local preview instead.

## 8. Platform test matrix

| Scenario | Intel supported macOS | Apple Silicon supported macOS | Expected |
| --- | --- | --- | --- |
| Clean signed install | Required | Required | Explicit OS approval; no hidden installation |
| Denied permission | Required | Required | Clear state, no workaround |
| Device enumeration | Required | Required | Truthful name, no default change |
| Synthetic test pattern/tone | Required | Required | Private test only |
| Stop/crash | Required | Required | Safe idle/silence; no stale media |
| Sleep/wake | Required | Required | No automatic external resume |
| Upgrade/rollback | Required | Required | Documented compatible version or safe removal |
| Uninstall | Required | Required | Clean removal and accurate status |
| Existing Bluey capture | Required | Required | No regression |
| Resource stress | Required | Required | Bounded usage, no system instability |

Each test records hardware, OS build, signed artifact ID, OS approval state, observed outcome, logs redacted and known limitations. Verify actual supported OS versions during release. No cross-app compatibility claim without test evidence.

## 9. References

- [LiveKit avatar models](https://docs.livekit.io/agents/models/avatar/)
- [LiveKit avatar rendering](https://docs.livekit.io/frontends/build/virtual-avatars/)
- [Apple Core Media I/O camera extensions](https://developer.apple.com/documentation/coremediaio/creating-a-camera-extension-with-core-media-i-o)
- [Apple Audio Server Driver Plug-in](https://developer.apple.com/documentation/coreaudio/creating-an-audio-server-driver-plug-in)
- [Apple audio device driver guidance](https://developer.apple.com/documentation/audiodriverkit/creating-an-audio-device-driver)
- [Bluey release process](../RELEASING.md)

## 10. Delivery artifact

Provider and native feasibility report, decision ADRs 05/06, test evidence, rights/retention review, compatibility matrix, cost estimate, documented unsupported cases, signed install/uninstall result, rollback plan and feature flag. No product implementation or hardware compatibility is implied by passing document review.
