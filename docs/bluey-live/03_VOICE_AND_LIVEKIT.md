# 03 — Voice agent and LiveKit integration

## Goals

Natural low-latency conversational speech, accurate turns, interruptibility, multilingual conversation and approved, context-grounded output. Do not turn a microphone or room into an undisclosed AI participant. The user can always stop or take over.

## Provider architecture

| Option | Use | Limits |
| --- | --- | --- |
| LiveKit Agents + STT/LLM/TTS pipeline | First controlled speech release; supports review of exact text before synthesis, component-level metrics and provider choice. | More stages and latency; test pronunciation and cancellation. |
| LiveKit Agents + Gemini Live | Candidate for private interactive simulations and disclosed conversational representatives. | Realtime model output may not reproduce a script exactly. Use separate TTS when exact approved text is required. |
| Alternative realtime model | Compare OpenAI Realtime or other documented integrations in later spikes. | Model capability, turn-taking and billing differ. |
| Existing Apple/Gemini transcription | Preserve current Copilot and local transcription behavior. | Not a conversational speech engine. |

Prefer existing Gemini model ecosystem where compatible, but select by measured quality, language support, policy controls, latency, provider availability and cost. Do not hardcode version IDs in product contracts. LiveKit Inference may consolidate billing for supported models; direct plugins can require separate credentials and billing. Credit balance, eligibility, region and third-party avatar charges must be verified in the account before commitment.

Official references: [Realtime model overview](https://docs.livekit.io/agents/models/realtime/), [Gemini integration](https://docs.livekit.io/agents/models/realtime/gemini/), [Turn-taking tuning](https://docs.livekit.io/agents/logic/turns/tuning/), [Adaptive interruption](https://docs.livekit.io/agents/logic/turns/adaptive-interruption-handling/).

## Agent session requirements

1. Validate a profile, selected context, privacy settings, voice availability and authorization. Default to private preview.
2. Create a scoped conversation session; authenticate participants and worker with short-lived, limited room credentials. Never place API secrets in frontend storage.
3. Accept only permitted input sources. Normalize media formats at adapter boundaries; the existing transcription PCM format must not be changed globally.
4. Associate every utterance with session, turn and generation IDs. Distinguish partial text, final input, proposed response, approval, synthesized speech and actual playback.
5. Use a shared profile-grounding contract. Manual mode reviews the exact utterance; if text changes, approval expires. For external autonomous mode, enforce purpose, scope, disclosure and human handoff.
6. Close all tracks, worker jobs and temporary credentials on end; report status accurately, including failed cleanup.

## Conversation behavior

- VAD and end-of-turn: avoid responding to unfinished sentences; support configurable sensitivity and pause timing, measured by language and device.
- Backchannels: distinguish short acknowledgments from actual interruptions. Use only supported provider features; do not assume Gemini server-controlled turn detection supports the same adaptive client gate as other realtime models.
- Barge-in: cancel generation and queued playback, invalidate the corresponding output epoch, update transcript with what was actually heard; no stale replay after cancellation.
- Self-audio: never use the agent's own output as incoming conversation. Test echo, speaker playback, simultaneous talk, silence and changed devices.
- Voice settings: library, language/locale, speaking rate, pronunciation dictionary and supported expressiveness. Use an ordinary stock voice by default. Custom voices require explicit rights and verified consent; no unauthorized cloning.
- Response length: short conversational answers, configurable within policy; no fabricated qualifications, filler or long monologues unless requested. On ambiguity, ask a question or route to the user.
- Approved scripts: exact text-to-speech via a compatible TTS pipeline; native realtime generation is not a substitute for verbatim approval.
- Identity: private role-play uses natural first-person scripts; external AI representative is identified accurately on introduction and direct inquiry, with context attribution.

## Failure handling and monitoring

Bound queues; reject late events from retired sessions; handle rate limits, invalid credentials, expired tokens, network loss and provider shutdown. Reconnect muted; require explicit authorization if destination or consent changes. Never silently reroute from cloud-off to cloud-on. If speech is unavailable, offer a text-only preview. Track end-of-turn-to-first-audible-response, interruption stop time, failed turns, connection state and billable usage. Do not log raw media. Provider-supported model IDs and SDK versions should be pinned only after a tested spike, with an update policy.

## Release conditions

Mock tests for turn state and approvals; private voice preview with stock voice; reliable stop and mute; multilingual tests; verified scope and consent for any authorized external conversation. Voice-only first, avatar later.
