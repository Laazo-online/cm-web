interface Viewport {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Anchor {
  left: number;
  top: number;
  bottom: number;
  width: number;
}

const EDGE = 12;
export const FLYOUT_GAP = 12;

/** Keep the menu inside the visible viewport, using the roomiest side if needed. */
export function getFlyoutPosition(anchor: Anchor, viewport: Viewport, contentHeight: number) {
  const width = Math.min(264, Math.max(0, viewport.width - EDGE * 2));
  const minTop = viewport.top + EDGE;
  const maxBottom = viewport.top + viewport.height - EDGE;
  const below = Math.max(0, maxBottom - Math.max(anchor.bottom, minTop));
  const above = Math.max(0, Math.min(anchor.top, maxBottom) - minTop);
  const upward = below < contentHeight + FLYOUT_GAP && above > below;
  const available = upward ? above : below;
  const maxHeight = Math.max(0, available - FLYOUT_GAP);
  const height = Math.min(contentHeight, maxHeight) + FLYOUT_GAP;
  const preferredTop = upward ? anchor.top - height : anchor.bottom;

  return {
    width,
    left: Math.max(viewport.left + EDGE, Math.min(
      anchor.left + anchor.width / 2 - width / 2,
      viewport.left + viewport.width - EDGE - width,
    )),
    top: Math.max(minTop, Math.min(preferredTop, maxBottom - height)),
    maxHeight,
    upward,
  };
}
