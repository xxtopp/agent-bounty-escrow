import { test } from "node:test";
import assert from "node:assert/strict";
import { bountyMemo } from "../src/stellar.js";
import { newBountyId } from "../src/store.js";

test("bounty memo fits Stellar 28-byte text memo cap", () => {
  const id = newBountyId();
  for (const action of ["fund", "release", "refund"]) {
    const memo = bountyMemo(id, action);
    assert.ok(Buffer.byteLength(memo, "utf8") <= 28, memo);
    assert.match(memo, /^ABE:[0-9a-f]{6}:(fund|release|refund)$/);
  }
});

test("oversized memo is rejected", () => {
  assert.throws(() => bountyMemo("x".repeat(30), "fund"), /too long/);
});
