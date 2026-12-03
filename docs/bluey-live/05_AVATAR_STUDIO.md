# 05 — Avatar Studio

## Goals and scope

Create an optional visual identity for Bluey's authorized live voice and private simulation modes. A virtual avatar is a digital presenter or character, not evidence that a real person is present. Support explicitly licensed stock avatars, fictional characters, and later consent-verified personal likenesses for disclosed applications. No nonconsensual face swap, covert human impersonation or identity-verification use.

## Provider evaluation

LiveKit documents virtual avatar integrations where an avatar worker publishes synchronized media into a room. Candidate providers include Anam, Tavus, Beyond Presence, D-ID, Simli and LiveAvatar; SDK language support differs, and pricing/features change. Compare current documentation and run permitted stock-avatar trials before choosing. See [LiveKit avatar overview](https://docs.livekit.io/agents/models/avatar/) and [frontend avatar rendering](https://docs.livekit.io/frontends/build/virtual-avatars/).

| Criterion | Evidence needed |
| --- | --- |
| Compatibility | SDK/runtime, Intel/Apple Silicon client, supported model and region |
| Latency and synchronization | Time to first frame, audio/video alignment, interruption behavior |
| Quality | Lip movement, expressions, listening state, frame stability, resolution |
| Safety | Consent verification, synthetic identity disclosure, deletion/revocation, provider restrictions |
| Economics | Per-minute fees, minimums, concurrency, LiveKit usage and separate provider billing |
| Operations | Error events, timeouts, reconnect, usage tracking and service availability |
| Privacy | Media processing locations, retention, contractual terms and user notice |

Do not select an expensive model or train a custom likeness until a stock-avatar proof of concept succeeds. No local real-time generative video requirement for initial release.

## Profile and studio capabilities

- Avatar library, filter by licensed stock / fictional / consent-verified personal assets.
- Preview card with provider, rights status, preview state and quality availability.
- Voice pairing, speaking and listening animation, natural expressions, blinks, head gestures, framing, aspect ratio, studio/office/custom backgrounds where supported.
- Quality presets: auto, low bandwidth, standard, high; expose supported capabilities rather than making unsupported promises.
- Provider-managed asset reference rather than embedding likeness samples in SQLite. Separate owner, consent version, scope, revocation and expiry.
- Explicit delete/revoke; stop all sessions using revoked assets, and request provider deletion with accurate status.
- Optional decorative Bluey logo and position, separate from material AI identity disclosure. Provider-mandated or application-mandated identity disclosures cannot be disabled by branding settings.

## Output and synchronization requirements

Preview remains private until an authorized destination is explicitly selected. The avatar and speech represent the same approved turn and share a session timeline. Avoid duplicate audio streams; use one authoritative audio track for playback. Track reported synchronization, stalled frames, cancellation and provider health. On interruption or revoke, stop the affected turn; do not animate or replay a stale utterance. On video failure, show an identified unavailable placeholder and ask before switching to voice-only. Output remains identified as AI-generated when shared externally. Do not provide a mode intended to pass as an undisclosed real human.

## Prototype sequence

1. Stock avatar in an isolated preview using synthetic profile data.
2. Test lip synchronization and stop, including network interruption.
3. Evaluate disclosed presentations with willing test participants.
4. Review custom asset consent and provider deletion workflows independently.
5. Only then consider approved virtual camera publication, after native and trust gates.

The provider API and visual quality are not verified by this specification. Provider acceptance, latency, visual quality and costs are open decisions.
