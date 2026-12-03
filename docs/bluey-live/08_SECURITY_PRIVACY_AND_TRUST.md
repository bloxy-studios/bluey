# 08 — Security, privacy and trust

Extend [Bluey security](../SECURITY.md) and existing permission/retention rules. This is a public repo: do not commit API keys, provider tokens, real resumes, likeness data, recorded interviews or PII in fixtures. Use synthetic data for tests.

## Threat model

| Threat | Mitigation |
| --- | --- |
| Undisclosed impersonation or assessment substitution | Explicit authorized purpose, external AI identity, refusal of human identity claims, private simulation for interview practice, no bypass mode. |
| Nonconsensual face/voice use | Licensed stock assets by default; separate verified owner consent, scope and expiry, provider restrictions, revocation/deletion. |
| Prompt injection through resume, transcript or screen | Evidence delimiters and provenance, typed scope, immutable role policy, deterministic publication gate. |
| Hallucinated personal claims | Fact IDs, revisioned profile, missing-evidence handoff, review exact text when approval is required. |
| Cross-session leakage | Scoped context and room membership, epoch invalidation, bounded ephemeral queues, tenant/account isolation. |
| Unexpected cloud disclosure | Explicit provider disclosure and data minimization; respect cloud-off; no automatic cloud fallback. |
| Credential theft | Keychain locally, server-side secrets where appropriate, short-lived scoped room tokens, rotation, redacted errors, no secrets in WebView or repo. |
| Unexpected publication or stale playback | External output off initially; authorization per destination; stop/revoke invalidates queued output; reconnect muted. |
| Media echo / runaway cost | Separate agent vs user input, rate limits, turn/session caps, hard usage budgets, explicit stop. |
| Malicious or faulty native extension | Signed modern APIs, least privilege, bounded media handling, clear uninstall, no weakened OS security. |
| Vendor retention and unexpected asset reuse | Provider evaluation, documented data handling and region, consent, deletion status and customer notices. |

## Consent and disclosure policy

Separate consent to capture audio, send it to a provider, use a likeness/voice, and publish externally. A local checkbox does not establish the knowledge or permission of other participants. For external AI participation, establish that participants and the platform permit the intended use; provide an intelligible AI identity disclosure at session introduction, visible on synthetic video, and accurately respond to direct identity inquiries. Use a clearly identified role and labeled device/output. If this cannot be established, keep the session private or text-only within allowed rules. Do not use this feature to stand in for a real candidate or bypass assessments, identity checks or platform restrictions.

The branding setting controls a decorative Bluey logo only; it does not suppress disclosures, provider-required labels or provenance. Optional styling cannot disable trust requirements. No prompt, provider toggle or plugin may override external identity policy. If consent is withdrawn or no longer valid, stop publishing immediately and require fresh authorization.

## Data lifecycle

Local persistence: profile metadata, allowed fact/document references, session state/usage metadata, transcript only under existing retention preferences and explicit session scope. Raw audio/video: ephemeral processing only; never write raw media to local disk by default, consistent with the existing stronger no-raw-audio policy. No raw media recordings are part of this feature. Cloud processing may involve provider retention outside Bluey's control; disclose and evaluate before launch. Do not claim deletion from a provider until confirmed.

Delete profile -> invalidate dependent live sessions, remove local references/indices as appropriate, initiate provider deletion for owned assets and show pending/confirmed/failed. Delete session -> purge scoped transcript, history and context buffers following existing semantics. Do not log sensitive text or media; aggregate metrics and error codes are preferred. Any debugging export is opt-in, redacted and previewable.

## Operational gates

Threat-model review before enabling external output; test direct identity questions, malicious document instructions and consent revocation. Verify signed native artifacts and install/uninstall paths; review provider terms, recording laws, privacy notice, accessibility and regional obligations for deployment. This document is not a legal compliance determination. No bypass controls, hidden status, covert watermark removal or undisclosed impersonation prompt.
