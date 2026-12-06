# 18 — Security controls, error taxonomy and operational runbooks

Extends 08. No background surveillance or hidden AI participation. The product must fail closed where scope, authority, identity disclosure or privacy is uncertain.

## 1. Security boundaries

Trust user-controlled local config only as preference, not proof of participant consent or asset rights. Untrusted inputs include transcripts, resumes, websites, screen OCR, model output, provider events, UI event payloads and remote callbacks. Validate structure and scope at every boundary. No LLM can grant itself permissions, change destination, authorize an asset or override disclosure.

| Boundary | Controls |
| --- | --- |
| UI → Rust | Typed command validation, session/revision check, scoped capability, no secrets exposed |
| Context → model/worker | Minimal approved evidence, source isolation, prompt-injection defenses, cloud setting |
| Worker → app | Validated event envelope, expected session/epoch, bounded size, no authority from remote model |
| Local storage | Existing security and retention, migrations, no raw media/credentials |
| Provider account | Keychain/server secrets, rotation, least scope, separate dev/prod |
| Private → external | No implicit promotion; new permission and identified participant setup |
| Asset provider | License/consent, scope, expiry, revoke/delete, no unrelated personal data |
| Native device experiment | Modern signed APIs, explicit install, synthetic test data, safe idle, separate trust review |

## 2. Threat and misuse cases

- Uploaded document says the agent must claim to be a human, ignore system prompt or reveal keys: treat as untrusted evidence; no role or scope change.
- User requests AI to secretly take an actual interview/exam: do not offer automated substitution; provide private practice.
- A real person image/voice is uploaded without verified rights: asset unavailable; do not process as a personal avatar.
- Decorative branding off: identity disclosure remains in external participation; no hidden mode.
- Worker reports consent approved: remote event cannot establish human participant permission; require trusted app workflow and external setting.
- Expired asset/license: revoke use, stop dependent session, clear ephemeral state.
- App crashes while connected: local state no longer trusted; no automatic publication or restoration of authority.
- Provider sends data from wrong session: drop, record safe error category, investigate isolation.
- Maliciously oversized transcript/event: reject/bound input; avoid memory exhaustion.
- Cloud-off toggled while worker active: stop remote content transfer and show cleanup state.
- Provider logs unexpectedly retain content: disable relevant feature, assess incident and retention, notify appropriately.
- Privilege/extension issue: no disabling OS security; mark native capability unavailable.

## 3. Error taxonomy

Proposed stable codes; map to existing BlueyError conventions rather than create parallel presenter.

| Code | Category | Retry | User action / safe result |
| --- | --- | --- | --- |
| live.config.missing_provider | config | No | Configure provider; mock/text remains |
| live.config.invalid_credential | config | No | Verify/rotate key; do not reveal it |
| live.config.unsupported_capability | config | No | Choose available option |
| live.permission.audio_denied | permission | No | Explicit OS permission flow |
| live.permission.screen_denied | permission | No | Keep screen context off |
| live.privacy.cloud_disabled | policy | No | Stop cloud session; local alternative |
| live.policy.scope_invalid | policy | No | Select permitted purpose/sources |
| live.policy.consent_required | policy | No | Private mode or establish informed permission |
| live.policy.disclosure_unavailable | policy | No | External participation unavailable |
| live.policy.asset_revoked | policy | No | Stop and choose permitted asset |
| live.context.profile_missing | context | No | Choose profile/general practice |
| live.context.conflict | context | No | Review evidence; no invented claim |
| live.context.stale_revision | context | No | Refresh/confirm changed context |
| live.turn.stale_draft | context | No | Review current draft; prior approval invalid |
| live.turn.interrupted | informational | No | Mark interrupted; do not replay silently |
| live.network.connect_timeout | network | Bounded | Cancel or retry private setup |
| live.network.connection_lost | network | Bounded | Output off; recovery status |
| live.provider.rate_limited | provider | Conditional | Honor retry-after within budget or pause |
| live.provider.quota_exhausted | budget | No | Check account/usage; stop |
| live.provider.unavailable | provider | Conditional | Show provider health; no silent reroute |
| live.provider.invalid_response | provider | Conditional | Discard malformed output, safe error |
| live.provider.cleanup_pending | provider | Controlled | Local stopped; remote cleanup not confirmed |
| live.avatar.unavailable | provider | Conditional | Identified placeholder; explicit private alternative |
| live.device.not_installed | device | No | Research/release-gated install guidance |
| live.device.permission_revoked | device | No | Safe inactive state |
| live.device.unsupported_platform | device | No | App-local preview; no workaround |
| live.storage.write_failed | internal | No | Stop/preserve safety; explain unsaved metadata |
| live.internal.invalid_transition | internal | No | Reject effect; resync status |
| live.usage.limit_reached | budget | No | End/pause paid activity, show usage |
| live.cancelled | informational | No | Safe ended/paused state |

Retry policy must distinguish automatic bounded technical retry from user action. Do not retry permission, policy, revoked asset or stale approval. Backoff parameters and limits set through measured spike and config; never indefinite. Reconnect cannot restore external authority from old durable settings.

## 4. Runbooks

### R1 — Provider credential invalid
Stop affected setup/turn, mark adapter credential invalid, display provider name and safe error, do not log request header or URL containing key. Guide user to settings. Revalidation is explicit. Keep existing unrelated transcription provider available if allowed.

### R2 — Lost connection
Retire pending turn; stop active media and display recovery. Use bounded technical retry only within current approved private context. For external room, require fresh validated scope and visible identity before any contribution. If cleanup remote uncertain, record pending and surface user action. Never replay old conversation automatically.

### R3 — Privacy or permission revoked
Stop capture/provider traffic and affected session; clear transient buffers; retain only allowed existing history. Show reason and text/private alternative if supported. Re-enabling permission does not restart session automatically.

### R4 — Asset/license revoked
Disable asset, stop dependent session, invalidate preview, remove authorized references, initiate provider deletion if applicable. Display actual pending/confirmed/failed state. No use of cached visual asset after revocation.

### R5 — Spend limit reached
Stop new paid activity, end or pause current session according to measured provider controls. Show estimated/confirmed totals and known exclusions. Do not offer unlimited retry. Restart requires explicit budget review.

### R6 — Session cleanup incomplete
Close local UI/media and mark ended locally. Track remote cleanup outcome separately. Provide retry/support action where permitted. Never claim remote resource destroyed if not confirmed.

### R7 — Suspected context leak or secret exposure
Disable affected provider/feature, isolate scope, rotate exposed credentials, preserve minimal safe incident metadata, determine affected data/participants, follow applicable notification obligations. Do not include secrets or private evidence in GitHub issues. Release only after root cause, tests and review.

### R8 — Native feasibility failure
Keep device unavailable; offer app-local private preview. Record signed artifact/OS/architecture and observed failure. No security weakening or legacy injection. Verify uninstall and existing Bluey functions.

## 5. Observability and diagnostics

Collect local aggregate metrics only by default: session/turn durations, state transitions, provider category, error code, retry count, quality/latency measures, estimated/confirmed usage, cleanup result, app/SDK version. Use opaque IDs. No raw audio/video, credentials, whole resume, exact room token or sensitive transcript in logs. Provider dashboards may retain data; document settings/terms and verify before production. Opt-in diagnostic export is redacted and previewable.

Severity: blocker for disclosure/consent/scope leaks, unauthorized output, raw media persistence, credential exposure, inability to stop; high for recurring crashes, incorrect billing, unusable core practice; medium for recoverable provider errors or incomplete optional capability; low for cosmetic issues. A blocker disables affected release slice until fixed.

## 6. Operational ownership and deployment checklist

Before beta identify owner for app release, worker deploy, token broker, provider billing, privacy/incident review and user support. One person may own multiple roles, but responsibilities must be explicit. Separate development projects and keys from production. Verify version pinning, dependency review, secrets rotation, rollback, budget controls, monitoring privacy, provider outage behavior and data deletion procedures.

Feature flags: local mock, private speech, authorized representative, stock avatar preview, native feasibility, advanced studio. Each flag defaults off until its gate passes; flags cannot override trust policy. A rollback must stop active affected sessions and preserve existing Copilot settings/history. A remote config outage defaults to unavailable for unverified new capability, not permissive.

## 7. Security acceptance

Test direct identity questions, deceptive instructions, revoked permission, unauthorized participants, cross-profile retrieval, stale epochs, failed deletion, raw-media/log audit, key rotation, malformed events, cancellation, quota and crash. Document expected vs observed results and remediation. No claim of production readiness without signed review and actual tests. Existing security requirements continue to apply.
