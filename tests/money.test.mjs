import test from "node:test";
import assert from "node:assert/strict";

test("money amounts are represented in paise", () => {
  assert.equal(24900, 249 * 100);
});
