import { classifySegment, isOpenFragment, isQuestionText } from "@/transcript/classifier";
import { makeMode, makeSegment } from "../../fixtures/helpers/builders";
import { loadAllFixtures } from "../../fixtures/helpers/fixtures";

const NOW = () => new Date("2026-09-07T09:01:00.000Z");
const idGen = () => "fixed-id";

describe("classifySegment per fixture", () => {
  for (const fixture of loadAllFixtures()) {
    it(`detects ${fixture.expected.detectedEventType} in the ${fixture.name} fixture`, () => {
      const segments = fixture.transcript;
      const segment = segments[segments.length - 1]!;
      const event = classifySegment({
        segment,
        recent: segments.slice(0, -1),
        mode: fixture.mode,
        now: NOW,
        idGen,
      });
      expect(event).not.toBeNull();
      expect(event?.type).toBe(fixture.expected.detectedEventType);
      expect(event?.requiresResponse).toBe(fixture.expected.requiresResponse);
      expect(event?.text).toBe(segment.text.trim());
      expect(event?.segmentIds).toEqual([segment.id]);
      expect(event?.confidence).toBeGreaterThan(0.5);
      expect(event?.id).toBe("evt_fixed-id");
    });
  }
});

describe("classifySegment rules", () => {
  const interviewMode = makeMode({ id: "interview", responseSchema: "suggested-response", group: "Looking for work" });

  it("does not require a response for the user's own questions", () => {
    const event = classifySegment({
      segment: makeSegment({ source: "microphone", text: "Should I walk you through my approach?" }),
      recent: [],
      mode: interviewMode,
      now: NOW,
      idGen,
    });
    expect(event?.requiresResponse).toBe(false);
    expect(event?.speaker).toBe("You");
  });

  it("answers only direct questions in non-conversational modes (LIVE-009)", () => {
    const meeting = makeMode({ id: "team-meeting", responseSchema: "meeting" });
    const classify = (text: string) =>
      classifySegment({ segment: makeSegment({ source: "system", text }), recent: [], mode: meeting, now: NOW, idGen });
    const direct = classify("What is the rollout date for the billing migration?");
    expect(direct?.type).toBe("question");
    expect(direct?.requiresResponse).toBe(true);
    // An implied question (no "?") is a weaker signal: noted, not answered.
    const implied = classify("how we handle the rollout is still open");
    expect(implied?.type).toBe("question");
    expect(implied?.requiresResponse).toBe(false);
  });

  it("attributes a coalesced question to every final it was built from (LIVE-010)", () => {
    const event = classifySegment({
      segment: makeSegment({ id: "seg-b", text: "So tell me about your experience with Kafka?" }),
      recent: [],
      mode: interviewMode,
      segmentIds: ["seg-a", "seg-b"],
      now: NOW,
      idGen,
    });
    expect(event?.segmentIds).toEqual(["seg-a", "seg-b"]);
  });

  it("recognises questions opened by short fillers", () => {
    expect(isQuestionText("so which option did you pick").question).toBe(true);
    expect(isQuestionText("okay um how did you measure it").question).toBe(true);
    expect(isQuestionText("so the plan is fine").question).toBe(false);
  });

  it("ignores unfinalized partials and empty text", () => {
    expect(
      classifySegment({
        segment: makeSegment({ finalized: false, text: "Why would" }),
        recent: [],
        mode: interviewMode,
        now: NOW,
        idGen,
      }),
    ).toBeNull();
    expect(
      classifySegment({
        segment: makeSegment({ text: " " }),
        recent: [],
        mode: interviewMode,
        now: NOW,
        idGen,
      }),
    ).toBeNull();
  });

  it("returns null for plain statements", () => {
    expect(
      classifySegment({
        segment: makeSegment({ source: "system", text: "We moved the office to the fourth floor last month." }),
        recent: [],
        mode: interviewMode,
        now: NOW,
        idGen,
      }),
    ).toBeNull();
  });

  it("labels a rapid same-speaker second question as a follow_up", () => {
    const first = makeSegment({
      id: "q1",
      source: "system",
      text: "What databases have you used?",
      startTime: 0,
      endTime: 3000,
    });
    const second = makeSegment({
      id: "q2",
      source: "system",
      text: "And which one would you pick today?",
      startTime: 4000,
      endTime: 6500,
    });
    const event = classifySegment({ segment: second, recent: [first], mode: interviewMode, now: NOW, idGen });
    expect(event?.type).toBe("follow_up");
    expect(event?.requiresResponse).toBe(true);
  });

  it("detects buying signals separately from objections", () => {
    const salesMode = makeMode({ id: "sales", responseSchema: "sales" });
    const buying = classifySegment({
      segment: makeSegment({ source: "system", text: "How soon could we start a pilot?" }),
      recent: [],
      mode: salesMode,
      now: NOW,
      idGen,
    });
    expect(buying?.type).toBe("buying_signal");
    expect(buying?.requiresResponse).toBe(true);
  });

  it("detects competitor mentions when a competitor list is provided", () => {
    const salesMode = makeMode({ id: "sales", responseSchema: "sales" });
    const event = classifySegment({
      segment: makeSegment({ source: "system", text: "We have been evaluating FlowMetrics as well." }),
      recent: [],
      mode: salesMode,
      competitorNames: ["FlowMetrics"],
      now: NOW,
      idGen,
    });
    expect(event?.type).toBe("competitor_mention");
  });

  it("detects action items with owners and deadlines", () => {
    const event = classifySegment({
      segment: makeSegment({ source: "microphone", text: "I'll send the migration checklist by Friday." }),
      recent: [],
      mode: makeMode({ id: "team-meeting", responseSchema: "meeting" }),
      now: NOW,
      idGen,
    });
    expect(event?.type).toBe("action_item");
    expect(event?.requiresResponse).toBe(false);
  });
});

describe("isQuestionText", () => {
  it("scores explicit question marks highest", () => {
    const withMark = isQuestionText("Are you ready?");
    const rising = isQuestionText("walk me through your resume");
    const lead = isQuestionText("what happens after the beta ends");
    expect(withMark.confidence).toBeGreaterThan(rising.confidence);
    expect(rising.confidence).toBeGreaterThan(lead.confidence);
    expect(isQuestionText("This is a statement.").question).toBe(false);
  });
});

describe("isOpenFragment (LIVE-010)", () => {
  it("holds finals that read like the first half of a question", () => {
    expect(isOpenFragment("So tell me about")).toBe(true);
    expect(isOpenFragment("Walk me through.")).toBe(true);
    expect(isOpenFragment("How would you")).toBe(true);
  });

  it("never holds complete questions or finished statements", () => {
    expect(isOpenFragment("What is your notice period?")).toBe(false);
    expect(isOpenFragment("We shipped the new billing service last quarter.")).toBe(false);
    expect(isOpenFragment("Thanks.")).toBe(false);
    expect(isOpenFragment("   ")).toBe(false);
  });
});

describe("interview prompts phrased as invitations", () => {
  it.each([
    "I'd love to hear about your experience with React",
    "I'd like to know more about your last role",
    "Let's start with your background",
    "Let's talk about a project you led",
    "Share an example of a conflict you resolved",
    "I'm curious how you approach code reviews",
  ])("treats %j as a question to answer", (text) => {
    expect(isQuestionText(text).question).toBe(true);
  });

  it.each(["Okay great, thanks for that.", "So we're a team of about twelve engineers.", "Let's start."])(
    "leaves %j alone",
    (text) => {
      expect(isQuestionText(text).question).toBe(false);
    },
  );
});

describe("a question inside a non-answerable label", () => {
  const interviewMode = makeMode({ id: "interview", responseSchema: "suggested-response", group: "Looking for work" });
  const meetingMode = makeMode({ id: "meeting", responseSchema: "meeting" });
  const ask = (text: string, mode = interviewMode) =>
    classifySegment({ segment: makeSegment({ source: "system", text }), recent: [], mode, now: NOW, idGen });

  it.each([
    "Moving on, what's your biggest weakness?",
    "One more thing, how do you handle tight deadlines?",
    "Before we wrap, do you have any questions for me?",
  ])("answers %j in an interview", (text) => {
    const event = ask(text);
    expect(event?.requiresResponse).toBe(true);
    expect(["question", "follow_up"]).toContain(event?.type);
  });

  it("keeps the meeting label outside conversational modes", () => {
    expect(ask("Moving on, what's next on the agenda?", meetingMode)?.type).toBe("topic_change");
  });
});
