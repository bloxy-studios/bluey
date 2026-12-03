# 15 — Provider selection, LiveKit runtime and cost decisions

Status: discovery and proposed design, extending 03. Official references checked 2026-12-03. No account access, paid tests or implementation have been performed. SDK versions, model IDs, credits, regions and provider terms must be verified before a commitment.

## 1. Responsibilities and boundaries

LiveKit is a candidate real-time conversation platform. It is not a replacement for the existing local Bluey context system, local session history, permission model or profile store. The private preview must work with a deterministic local mock before network integration. External participation, when supported, takes place in an identified and permitted room; it is not a hidden substitute for a person.

| Component | Owns | Does not own |
| --- | --- | --- |
| Desktop coordinator | User intent, session lifecycle, settings, privacy, authorized context | Provider credentials in the WebView |
| Context engine | Minimal evidence projection and local facts | Voice or video rendering |
| LiveKit room / transport | Scoped realtime connection and participants | User identity verification or app consent |
| Agent runtime | Conversation model invocation, turn state and provider health | App authorization, arbitrary capture or device control |
| STT / LLM / TTS | Recognition, reasoning, synthesis according to chosen route | Persistent profile or publication decisions |
| Avatar service | Authorized stock visual presentation and health | Profile credentials or raw resume |
| Usage adapter | Provider usage and local estimates | Unverified credit balance or cost guarantee |

## 2. Candidate voice paths

| Path | Description | Suitable for | Tradeoff |
| --- | --- | --- | --- |
| Deterministic mock | Fixture-based inputs and predictable local response events | CI, UI, accessibility, state and failure tests | No actual model quality |
| Existing text engine + TTS | Grounded draft produced by Bluey, reviewed, played privately or read in disclosed assistive context | Practice example playback, exact script review | Not full duplex |
| Cascaded STT/LLM/TTS | Separate components in LiveKit Agents | Controlled conversational practice, identified representative | More handoffs; stronger observability and text review |
| Turn-based speech-to-speech | One realtime audio model | Private conversational simulation | Less predictable exact wording and transcript timing |
| Full-duplex realtime | Simultaneous listening/speaking if supported | Research for natural private simulation | More complex interruption and audit behavior |
| Realtime hybrid | Supported realtime input + separate TTS | Experiment for approved text playback | Verify model and SDK capabilities |

Recommendation: first prove a private controlled text/TTS or cascaded path because it allows text inspection and exact script handling. Evaluate a realtime model in a distinct private simulation spike. Do not assume a transcription-only model can generate audio. The existing Gemini Live transcription WebSocket documented in AUDIO_ARCHITECTURE.md remains separate.

Official LiveKit documentation distinguishes cascaded, turn-based realtime and full-duplex pipelines, with different scripted-speech, transcript, observability and interruption capabilities. AgentSession manages voice pipeline and session lifecycle. See references below.

## 3. Runtime deployment alternatives

| Option | Benefits | Risks / validation |
| --- | --- | --- |
| Local development worker | Easy synthetic fixture iteration, no deployment changes | SDK/architecture compatibility, secret isolation, process supervision |
| LiveKit Cloud managed worker | Managed deployment, scaling and monitoring subject to plan | Billing, region, deployment access, retention and provider secrets |
| Independently deployed worker | Infrastructure choice, service ownership | Operational burden, scaling, security updates, egress and cost |
| Direct desktop-to-provider private preview | Reuses selected Bluey provider patterns where supported | SDK support, cancellation, no LiveKit credits assumed |

Discovery selects one supported worker runtime (Python or Node) by SDK/plugin support, maintainability, CI, licensing, hosting and packaging. Do not ship both simply for optionality. The current Bun research sidecar stays independent. Prefer a small isolated worker with no access to local files or unrelated application state.

Recommended decision artifact: matrix with actual SDK version, platform, provider model, region, credential scheme, verified features, measured cost, errors, maintenance requirements and security review. Choose after a synthetic private pilot; do not guess current compatibility.

## 4. Authentication and trust

Use the existing Bluey account and local credential conventions. A service token is not a user consent record. Keep service signing keys and provider secrets out of the renderer and distributed frontend. For any deployed broker, require a verified app identity and enforce ownership and scope server-side. No global administrative grant on a user-facing credential.

LiveKit documents scoped signed access tokens with participant identity, room and permissions. Use opaque room/participant identifiers rather than PII. Token expiry is not an assurance that an already connected participant immediately stops; application-level revocation and explicit cleanup must be verified separately.

Before external pilot: write an ADR for broker ownership, authentication, minimal grants, token lifetime/refresh/revocation, participant disclosure, room isolation, log retention and teardown. The approved room must visibly identify the AI participant. A private simulation cannot be promoted to a public session using an old connection. Do not implement arbitrary destination publication.

## 5. Capability discovery and model configuration

Proposed capability descriptor (non-secret, cached with verification timestamp):
- providerId, adapterVersion, SDK version, available/unknown/unavailable state
- supported languages, input modalities, output modalities, stock voice list
- supportsExactTextPlayback, supportsPartialTranscript, supportsInterruption, supportsTurnConfig
- supportsPrivateSimulation, supportsIdentifiedRoom, supportsAvatarPreview
- supported quality controls, data region/retention evidence, limitations
- credential status, last verified date, reason codes
- usage units and whether provider usage is confirmed or estimated

A provider setting is a reference to a verified adapter capability snapshot, not a hardcoded claim. Unknown capability must not be treated as enabled. No default key/model string in the public repository. Existing key slots may be reused only if credential scope and provider terms allow it; distinct services get distinct references.

## 6. Conversation UX and failure requirements

In a private room, show listening, thinking, speaking and interruption state. Support user-selected language and local text alternative. Keep the practice example distinct from actual user speech. When partial transcription is unavailable, display accurate provider limitations rather than fabricate interim captions. A transcript may lag realtime media; mark timing uncertainty. Do not use generated self-audio as a new user turn.

For exact approved statements, use a compatible controlled TTS path; free-form realtime speech is not a substitute for approval. An edited script is a new revision. External representatives answer from an authorized knowledge collection and route personal decisions to humans.

On network failure: stop affected output, show recovery state, bounded retries, no automatic provider change, no automatic external resume. On quota/key/permission failures: actionable non-retry state. On privacy-off: immediate stop of remote media/context. On provider shutdown: report ended status and cleanup result. For private rehearsal, offer local text or mock alternative only with clear labeling.

## 7. Economics and usage

Cost categories may include media transport, agent runtime, inference STT/LLM/TTS or realtime model, avatar provider, optional storage/recording services (recording not in initial scope), and separate network/deployment costs. Some inference models bill by time, others by tokens; provider and plan terms vary. A credit on one service does not necessarily pay for direct third-party services.

No actual balance or eligibility has been confirmed. Before enabling paid use:
1. Verify account plan, remaining credits, expiry and covered categories in the account.
2. Record dated rates from provider documentation or account dashboard, including taxes/minimums where applicable.
3. Run synthetic private 5/15/30 minute sessions under explicitly approved budget.
4. Record transport minutes, runtime usage, model-specific units, avatar usage if tested, and actual billed cost where available.
5. Reconcile estimated vs billed usage; document whether delayed receipts affect enforcement.
6. Set conservative duration and spend controls. If a hard currency cap cannot be enforced with provider data, describe it accurately and cap measurable session duration.

Estimate = sum(quantity × documented rate) across billable categories, with units and currency normalized. Unknown category costs stay unknown. Never claim "free" merely because credits exist. Warn about cost uncertainty before paid activation. No unlimited retry loops.

## 8. Discovery acceptance report template

- Date, commit, operating system, architecture, SDK/plugin versions.
- Test project/environment, model route, locale, stock voice, privacy configuration.
- Credentials verified (yes/no; never record values), account limits, credit eligibility.
- Test fixture IDs, run count, network condition, measured end-to-end private response latency, transcription support, interruption behavior.
- Usage estimate, provider receipt, discrepancy, cleanup and cancellation results.
- Failed cases, known limitations, data retention terms and next action.
- ADR decision or no-go reason. Do not claim provider integration done without passing the report.

## 9. Official references

- [LiveKit pipeline types](https://docs.livekit.io/agents/models/pipelines/)
- [AgentSession lifecycle](https://docs.livekit.io/agents/logic/sessions/)
- [Realtime model overview](https://docs.livekit.io/agents/models/realtime/)
- [Access tokens and grants](https://docs.livekit.io/frontends/reference/tokens-grants/)
- [Agent deployment overview](https://docs.livekit.io/deploy/agents/)
- [LiveKit Inference and billing](https://docs.livekit.io/agents/models/inference/)
- [Avatar model overview](https://docs.livekit.io/agents/models/avatar/)

Validate URLs/API behavior at implementation time. These sources establish documented platform capabilities, not a tested Bluey integration.
