import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Point the store at a temp file before importing it.
process.env.ABE_STORE = join(mkdtempSync(join(tmpdir(), "abe-")), "bounties.json");
const { createBounty, updateBounty, assertTransition, assertRefundable, isExpired } =
  await import("../src/store.js");

const base = { title: "t", amountXlm: "10", poster: "GPOSTER", worker: "GWORKER" };

test("state machine allows open->funded->released and funded->refunded only", () => {
  assert.doesNotThrow(() => assertTransition("open", "funded"));
  assert.doesNotThrow(() => assertTransition("funded", "released"));
  assert.doesNotThrow(() => assertTransition("funded", "refunded"));
  assert.throws(() => assertTransition("open", "released"), /Invalid/);
  assert.throws(() => assertTransition("open", "refunded"), /Invalid/);
  assert.throws(() => assertTransition("released", "refunded"), /Invalid/);
  assert.throws(() => assertTransition("refunded", "released"), /Invalid/);
  assert.throws(() => assertTransition("funded", "open"), /Invalid/);
});

test("bounty gets a deadline and refundTx field by default", () => {
  const b = createBounty(base);
  assert.equal(b.status, "open");
  assert.equal(b.refundTx, null);
  assert.ok(new Date(b.deadline) > new Date());
});

test("refundable only when funded and past deadline", () => {
  const past = new Date(Date.now() - 1000).toISOString();
  const future = new Date(Date.now() + 3600e3).toISOString();
  assert.equal(isExpired({ deadline: past }), true);
  assert.equal(isExpired({ deadline: future }), false);
  assert.doesNotThrow(() =>
    assertRefundable({ id: "a", status: "funded", deadline: past })
  );
  assert.throws(
    () => assertRefundable({ id: "a", status: "funded", deadline: future }),
    /has not passed/
  );
  assert.throws(
    () => assertRefundable({ id: "a", status: "released", deadline: past }),
    /only funded/
  );
  assert.throws(
    () => assertRefundable({ id: "a", status: "refunded", deadline: past }),
    /only funded/
  );
});

test("terminal states cannot be re-operated via updateBounty", () => {
  const b = createBounty({ ...base, deadline: new Date(Date.now() - 1).toISOString() });
  updateBounty(b.id, { status: "funded", fundTx: "x" });
  const done = updateBounty(b.id, { status: "refunded", refundTx: "y" });
  assert.equal(done.status, "refunded");
  assert.throws(() => updateBounty(b.id, { status: "released" }), /Invalid/);
  assert.throws(() => updateBounty(b.id, { status: "funded" }), /Invalid/);
});
