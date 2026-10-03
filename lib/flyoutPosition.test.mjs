import assert from "node:assert/strict";
import { test } from "node:test";
import { getFlyoutPosition, FLYOUT_GAP } from "./flyoutPosition.ts";

const viewport = { left: 0, top: 0, width: 390, height: 844 };
const contentHeight = 182;
const anchor = { left: 50, top: 300, bottom: 358, width: 290 };

function assertVisible(position, visible, height = contentHeight) {
  assert.ok(position.left >= visible.left + 12);
  assert.ok(position.left + position.width <= visible.left + visible.width - 12);
  assert.ok(position.top >= visible.top + 12);
  assert.ok(position.top + Math.min(height, position.maxHeight) + FLYOUT_GAP <= visible.top + visible.height - 12);
}

test("opens below when all options fit", () => {
  const position = getFlyoutPosition(anchor, viewport, contentHeight);
  assert.equal(position.upward, false);
  assert.equal(position.top, anchor.bottom);
  assertVisible(position, viewport);
});

test("opens above a button near the bottom of the viewport", () => {
  const bottomAnchor = { ...anchor, top: 750, bottom: 808 };
  const position = getFlyoutPosition(bottomAnchor, viewport, contentHeight);
  assert.equal(position.upward, true);
  assert.equal(position.top + contentHeight + FLYOUT_GAP, bottomAnchor.top);
  assertVisible(position, viewport);
});

test("clamps at both horizontal edges and supports narrow screens", () => {
  for (const width of [240, 320, 390]) {
    const visible = { ...viewport, width };
    for (const left of [-30, width - 100]) {
      assertVisible(getFlyoutPosition({ ...anchor, left }, visible, contentHeight), visible);
    }
  }
});

test("limits height on short screens so all options can be scrolled into view", () => {
  const visible = { ...viewport, height: 260 };
  const position = getFlyoutPosition({ ...anchor, top: 100, bottom: 158 }, visible, contentHeight);
  assert.ok(position.maxHeight < contentHeight);
  assertVisible(position, visible);
});

test("accounts for the visible viewport offset when zoomed or a keyboard is open", () => {
  const visible = { left: 40, top: 200, width: 300, height: 350 };
  const position = getFlyoutPosition({ ...anchor, top: 450, bottom: 508 }, visible, contentHeight);
  assert.equal(position.upward, true);
  assertVisible(position, visible);
});
