import { act, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/Tooltip";
import { ResponseThread } from "@/features/hud/ResponseThread";
import { useChatStore } from "@/stores/chatStore";
import { makeResponse, setupMockApp } from "./helpers";

/** How often each markdown text was parsed (the expensive part of a render). */
const parses = new Map<string, number>();

vi.mock("react-markdown", () => ({
  default: ({ children }: { children?: ReactNode }) => {
    const text = String(children ?? "");
    parses.set(text, (parses.get(text) ?? 0) + 1);
    return <div>{text}</div>;
  },
}));

function seedFinishedTurns(count: number): void {
  for (let i = 0; i < count; i += 1) {
    const generation = useChatStore.getState().begin(`question ${i}`);
    useChatStore.getState().complete(generation, makeResponse({ id: `r${i}`, content: `answer ${i}` }));
  }
}

describe("ResponseThread rendering (PERF-003)", () => {
  beforeEach(async () => {
    await setupMockApp();
    parses.clear();
  });

  it("does not re-render finished turns while the last turn streams", () => {
    seedFinishedTurns(10);
    render(
      <TooltipProvider>
        <ResponseThread onRetry={() => undefined} onRegenerate={() => undefined} />
      </TooltipProvider>,
    );
    const generation = useChatStore.getState().begin("streaming question");

    let text = "";
    for (let i = 0; i < 50; i += 1) {
      text += `token${i} `;
      act(() => {
        useChatStore.getState().applyDraft(generation, makeResponse({ id: "live", content: text }));
        useChatStore.getState().flushDraft();
      });
    }

    expect(screen.getByText(text.trim())).toBeInTheDocument();
    for (let i = 0; i < 10; i += 1) expect(parses.get(`answer ${i}`)).toBe(1);
  });
});

describe("a stream that fails after text was shown", () => {
  beforeEach(async () => {
    await setupMockApp();
  });

  it("keeps the streamed text on screen, with the error under it", () => {
    render(
      <TooltipProvider>
        <ResponseThread onRetry={() => undefined} onRegenerate={() => undefined} />
      </TooltipProvider>,
    );
    act(() => {
      const generation = useChatStore.getState().begin("Why Acme?");
      useChatStore.getState().applyDraft(generation, makeResponse({ id: "draft", content: "I want to work here because" }));
      useChatStore.getState().fail(generation, {
        kind: "network",
        code: "network.timeout",
        message: "The provider stopped sending the answer",
        recoverable: true,
        recovery: { type: "retry" },
      });
    });
    expect(screen.getByText("I want to work here because")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });
});

describe("diagram links", () => {
  it("makes links in a rendered diagram inert but keeps internal references", async () => {
    const { withoutLinks } = await import("@/features/hud/svg-links");
    const svg = `<svg><a xlink:href="https://evil.example/x" href='https://evil.example/y'><rect/></a><use href="#arrow"/></svg>`;
    const safe = withoutLinks(svg);
    expect(safe).not.toContain("evil.example");
    expect(safe).toContain('href="#arrow"');
  });
});
