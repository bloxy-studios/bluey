import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/Tooltip";
import { ResponseThread } from "@/features/hud/ResponseThread";
import { followScrollTop, revealScrollTop, TURN_TOP_MARGIN_PX } from "@/features/hud/thread-scroll";
import { useChatStore } from "@/stores/chatStore";
import { makeResponse, setupMockApp } from "./helpers";

describe("thread scroll targets", () => {
  const view = (scrollTop: number, scrollHeight: number) => ({ scrollTop, scrollHeight, clientHeight: 400 });

  it("follows a streaming answer to the bottom, however long it grows", () => {
    expect(followScrollTop(view(100, 700))).toBe(300);
    expect(followScrollTop(view(300, 1500))).toBe(1100);
    expect(followScrollTop(view(0, 300))).toBe(0);
  });

  it("reveals a turn at its first line, or the bottom when the thread is shorter", () => {
    expect(revealScrollTop(view(0, 1500), 520)).toBe(520 - TURN_TOP_MARGIN_PX);
    expect(revealScrollTop(view(0, 700), 520)).toBe(300);
  });
});

/** Lays out the thread: the newest turn starts at `turnTop`, the content is `height` tall. */
function layout(region: HTMLElement, box: { turnTop: number; height: number }) {
  Object.defineProperty(region, "clientHeight", { configurable: true, get: () => 400 });
  Object.defineProperty(region, "scrollHeight", { configurable: true, get: () => box.height });
  region.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
    if (typeof options === "object") region.scrollTop = options.top ?? region.scrollTop;
  }) as typeof region.scrollTo;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const isLastTurn = this === region.firstElementChild?.lastElementChild;
    return DOMRect.fromRect({ y: isLastTurn ? box.turnTop - region.scrollTop : 0, height: 0 });
  });
}

const nextFrame = () => act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

describe("ResponseThread follow", () => {
  beforeEach(async () => {
    await setupMockApp();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps the newest text of a long streaming answer in view until I scroll up", async () => {
    act(() => useChatStore.getState().showResponse(makeResponse({ content: "Earlier answer." })));
    render(
      <TooltipProvider>
        <ResponseThread onRetry={() => {}} onRegenerate={() => {}} />
      </TooltipProvider>,
    );
    const region = screen.getByRole("region", { name: "Response" });
    const box = { turnTop: 0, height: 500 };
    layout(region, box);
    await nextFrame();

    let generation = 0;
    act(() => {
      generation = useChatStore.getState().begin("Why is the build slow?", undefined, { phase: "thinking" });
    });
    Object.assign(box, { turnTop: 520, height: 600 });
    await nextFrame();
    expect(region.scrollTop).toBe(200);

    // It streams past the viewport: the newest line stays in view.
    box.height = 1200;
    act(() => useChatStore.getState().applyDraft(generation, makeResponse({ content: "Say: the cache" })));
    await nextFrame();
    await nextFrame();
    expect(region.scrollTop).toBe(800);
    expect(screen.queryByRole("button", { name: "Scroll to bottom" })).not.toBeInTheDocument();

    // I scroll up to re-read: the stream no longer drags the view down.
    region.scrollTop = 300;
    fireEvent.scroll(region);
    box.height = 1600;
    act(() => useChatStore.getState().complete(generation, makeResponse({ content: "Say: the cache is cold." })));
    await nextFrame();
    expect(region.scrollTop).toBe(300);
    expect(screen.getByRole("button", { name: "Scroll to bottom" })).toBeInTheDocument();

    // A new answer is followed again.
    act(() => {
      useChatStore.getState().begin("And the fix?", undefined, { phase: "thinking" });
    });
    box.height = 1700;
    await nextFrame();
    expect(region.scrollTop).toBe(1300);
  });

  function mount() {
    render(
      <TooltipProvider>
        <ResponseThread onRetry={() => {}} onRegenerate={() => {}} />
      </TooltipProvider>,
    );
    return screen.getByRole("region", { name: "Response" });
  }

  it("lets a small scroll up stop the follow, and the ↓ button resume it mid-stream", async () => {
    const region = mount();
    const box = { turnTop: 0, height: 1000 };
    layout(region, box);
    let generation = 0;
    act(() => {
      generation = useChatStore.getState().begin("Why?", undefined, { phase: "thinking" });
    });
    await nextFrame();
    expect(region.scrollTop).toBe(600);

    // 20 px up — still "near the bottom", but I moved it: the stream must not snap back.
    region.scrollTop = 580;
    fireEvent.scroll(region);
    box.height = 1300;
    act(() => useChatStore.getState().applyDraft(generation, makeResponse({ content: "more text" })));
    await nextFrame();
    await nextFrame();
    expect(region.scrollTop).toBe(580);

    // ↓ resumes following for the rest of the stream.
    fireEvent.click(screen.getByRole("button", { name: "Scroll to bottom" }));
    expect(region.scrollTop).toBe(900);
    box.height = 1500;
    act(() => useChatStore.getState().applyDraft(generation, makeResponse({ content: "more text, and more" })));
    await nextFrame();
    await nextFrame();
    expect(region.scrollTop).toBe(1100);
  });

  it("opens an answer that arrives complete at its first line, not its end", async () => {
    act(() => useChatStore.getState().showResponse(makeResponse({ content: "Earlier answer." })));
    const region = mount();
    const box = { turnTop: 0, height: 300 };
    layout(region, box);
    await nextFrame();

    Object.assign(box, { turnTop: 320, height: 1500 });
    act(() => useChatStore.getState().showResponse(makeResponse({ id: "prepared", content: "A long prepared answer." })));
    await nextFrame();
    expect(region.scrollTop).toBe(320 - TURN_TOP_MARGIN_PX);
  });
});
