/** Breathing room kept above a turn pinned to the top of the thread viewport. */
export const TURN_TOP_MARGIN_PX = 12;

export interface ScrollView {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

/**
 * Where following a streaming answer scrolls: the bottom, so the newest text is
 * always on screen — hands are off the mouse during a call. Scrolling up stops
 * the follow; the ↓ button or a new turn resumes it.
 */
export function followScrollTop(view: ScrollView): number {
  return Math.max(0, view.scrollHeight - view.clientHeight);
}

/** Where revealing a turn scrolls: its first line at the top, or the bottom when the thread is shorter. */
export function revealScrollTop(view: ScrollView, turnTop: number): number {
  return Math.min(followScrollTop(view), Math.max(0, turnTop - TURN_TOP_MARGIN_PX));
}

/** The element's top in the scroll container's content coordinates. */
export function offsetInScroller(scroller: HTMLElement, element: HTMLElement): number {
  return element.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
}
