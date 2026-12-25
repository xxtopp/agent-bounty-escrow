#!/usr/bin/env node
// Agent Bounty Escrow — CLI
//
//   npm run demo                 Full end-to-end testnet run (fund -> release)
//   npm run demo:refund          Full timeout-refund run (fund -> expire -> refund)
//   node src/cli.js refund <id>  Refund one expired funded bounty to its poster
//   node src/cli.js list         List bounties in the local store
//   node src/cli.js status <id>  Show one bounty + re-verify its txs on Horizon
//
// Secrets: demo keys are generated fresh, written to .secrets/demo-keys.json
// (mode 0600, git-ignored) and never printed. Testnet only.
import { writeFileSync, readFileSync, existsSync, mkdirSync, chmodSync } from "node:fs";
import {
  newKeypair,
  fundWithFriendbot,
  getBalance,
  payWithMemo,
  verifyTx,
  bountyMemo,
  explorerTxUrl,
} from "./stellar.js";
import {
  createBounty,
  updateBounty,
  loadBounties,
  getBounty,
  assertRefundable,
} from "./store.js";

const log = (...a) => console.log(...a);

function saveSecrets(bountyId, keys) {
  mkdirSync(".secrets", { recursive: true });
  const body = JSON.stringify(
    { note: "Stellar TESTNET demo keys. No real value. Never commit.", ...keys },
    null,
    2
  );
  for (const path of [".secrets/demo-keys.json", `.secrets/bounty-${bountyId}.json`]) {
    writeFileSync(path, body);
    chmodSync(path, 0o600);
  }
}

function loadEscrowSecret(bounty) {
  const path = `.secrets/bounty-${bounty.id}.json`;
  const fallback = ".secrets/demo-keys.json";
  const file = existsSync(path) ? path : fallback;
  if (!existsSync(file)) throw new Error(`No local secrets file for bounty ${bounty.id}`);
  const keys = JSON.parse(readFileSync(file, "utf8"));
  if (!keys.escrow) throw new Error(`No escrow secret in ${file}`);
  return keys.escrow;
}

/** Refund an expired, funded bounty: escrow -> poster, memo ABE:<id>:refund. */
async function refundBounty(id) {
  const bounty = getBounty(id);
  if (!bounty) throw new Error(`No bounty with id ${id}`);
  assertRefundable(bounty); // throws unless funded + past deadline
  const memo = bountyMemo(bounty.id, "refund");
  log(`Refunding escrow -> poster, memo "${memo}" ...`);
  const refundTx = await payWithMemo({
    secret: loadEscrowSecret(bounty),
    destination: bounty.poster,
    amountXlm: bounty.amountXlm,
    memo,
  });
  updateBounty(bounty.id, { status: "refunded", refundTx });
  log(`  refund tx: ${refundTx}`);
  log(`  ${explorerTxUrl(refundTx)}`);
  const check = await verifyTx(refundTx);
  log(
    `  verified on Horizon: successful=${check.successful} ledger=${check.ledger} memo="${check.memo}"`
  );
  return refundTx;
}

async function demo() {
  log("=== Agent Bounty Escrow — Stellar testnet demo ===");
  log("Actors: poster (task owner) -> escrow account -> worker (AI agent / freelancer)\n");

  const poster = newKeypair();
  const escrow = newKeypair();
  const worker = newKeypair();

  // Persist demo secrets locally only, locked down, never printed.
  mkdirSync(".secrets", { recursive: true });
  const secretPath = ".secrets/demo-keys.json";
  writeFileSync(
    secretPath,
    JSON.stringify(
      {
        note: "Stellar TESTNET demo keys. No real value. Never commit.",
        poster: poster.secret(),
        escrow: escrow.secret(),
        worker: worker.secret(),
      },
      null,
      2
    )
  );
  chmodSync(secretPath, 0o600);
  log(`Demo keys saved to ${secretPath} (0600, git-ignored, testnet only)`);
  log(`poster  ${poster.publicKey()}`);
  log(`escrow  ${escrow.publicKey()}`);
  log(`worker  ${worker.publicKey()}\n`);

  log("Funding all three accounts via Friendbot (testnet XLM)...");
  for (const kp of [poster, escrow, worker]) {
    await fundWithFriendbot(kp.publicKey());
  }
  log(`poster balance: ${await getBalance(poster.publicKey())} XLM (testnet)\n`);

  const bounty = createBounty({
    title: "Verify 20 product links for a cross-border buyer",
    description:
      "Check each Xianyu/Taobao link is live, note price and seller rating, return a CSV. Agent-deliverable micro-task.",
    amountXlm: "10",
    poster: poster.publicKey(),
    worker: worker.publicKey(),
  });
  updateBounty(bounty.id, { escrowAccount: escrow.publicKey() });
  saveSecrets(bounty.id, {
    poster: poster.secret(),
    escrow: escrow.secret(),
    worker: worker.secret(),
  });
  log(`Bounty created: id=${bounty.id} amount=10 XLM (testnet) deadline=${bounty.deadline}`);
  log(`  "${bounty.title}"\n`);

  // 1) Poster funds the escrow account; memo binds payment to the bounty.
  const fundMemo = bountyMemo(bounty.id, "fund");
  log(`Funding escrow: poster -> escrow, memo "${fundMemo}" ...`);
  const fundTx = await payWithMemo({
    secret: poster.secret(),
    destination: escrow.publicKey(),
    amountXlm: bounty.amountXlm,
    memo: fundMemo,
  });
  updateBounty(bounty.id, { status: "funded", fundTx });
  log(`  fund tx: ${fundTx}`);
  log(`  ${explorerTxUrl(fundTx)}`);

  const fundCheck = await verifyTx(fundTx);
  log(
    `  verified on Horizon: successful=${fundCheck.successful} ledger=${fundCheck.ledger} memo="${fundCheck.memo}"\n`
  );

  // 2) Worker delivers (off-chain in this MVP); poster approves release.
  log("Worker delivered (off-chain). Poster approves -> releasing escrow...");
  const releaseMemo = bountyMemo(bounty.id, "release");
  const releaseTx = await payWithMemo({
    secret: escrow.secret(),
    destination: worker.publicKey(),
    amountXlm: bounty.amountXlm,
    memo: releaseMemo,
  });
  updateBounty(bounty.id, { status: "released", releaseTx });
  log(`  release tx: ${releaseTx}`);
  log(`  ${explorerTxUrl(releaseTx)}`);

  const releaseCheck = await verifyTx(releaseTx);
  log(
    `  verified on Horizon: successful=${releaseCheck.successful} ledger=${releaseCheck.ledger} memo="${releaseCheck.memo}"\n`
  );

  log(`worker balance now: ${await getBalance(worker.publicKey())} XLM (testnet)`);
  log(`Bounty ${bounty.id} status: released`);
  log("\nDemo complete. Run `npm start` for the read-only dashboard,");
  log("or `node src/cli.js status " + bounty.id + "` to re-verify on-chain.");
}

async function demoRefund() {
  log("=== Agent Bounty Escrow — timeout refund demo (Stellar testnet) ===");
  log("Poster funds escrow, worker never delivers, deadline passes, escrow refunds poster.\n");
  const poster = newKeypair();
  const escrow = newKeypair();
  const worker = newKeypair();
  log(`poster  ${poster.publicKey()}`);
  log(`escrow  ${escrow.publicKey()}`);
  log(`worker  ${worker.publicKey()}\n`);
  log("Funding poster + escrow via Friendbot (testnet XLM)...");
  for (const kp of [poster, escrow]) await fundWithFriendbot(kp.publicKey());
  const posterBefore = await getBalance(poster.publicKey());
  log(`poster balance before: ${posterBefore} XLM (testnet)\n`);

  const deadline = new Date(Date.now() + 8000).toISOString(); // 8s, demo-scale
  const bounty = createBounty({
    title: "Translate a product listing (worker goes silent)",
    description: "Demo of the timeout-refund path: no delivery before deadline.",
    amountXlm: "10",
    poster: poster.publicKey(),
    worker: worker.publicKey(),
    deadline,
  });
  updateBounty(bounty.id, { escrowAccount: escrow.publicKey() });
  saveSecrets(bounty.id, {
    poster: poster.secret(),
    escrow: escrow.secret(),
    worker: worker.secret(),
  });
  log(`Bounty created: id=${bounty.id} amount=10 XLM deadline=${deadline}`);

  const fundMemo = bountyMemo(bounty.id, "fund");
  log(`Funding escrow: poster -> escrow, memo "${fundMemo}" ...`);
  const fundTx = await payWithMemo({
    secret: poster.secret(),
    destination: escrow.publicKey(),
    amountXlm: bounty.amountXlm,
    memo: fundMemo,
  });
  updateBounty(bounty.id, { status: "funded", fundTx });
  log(`  fund tx: ${fundTx}`);
  log(`  ${explorerTxUrl(fundTx)}`);
  const fundCheck = await verifyTx(fundTx);
  log(
    `  verified on Horizon: successful=${fundCheck.successful} ledger=${fundCheck.ledger} memo="${fundCheck.memo}"\n`
  );

  const waitMs = Math.max(0, new Date(deadline) - Date.now()) + 500;
  log(`Worker did not deliver. Waiting ${Math.ceil(waitMs / 1000)}s for deadline to pass...`);
  await new Promise((r) => setTimeout(r, waitMs));

  await refundBounty(bounty.id);
  log(`\nposter balance after refund: ${await getBalance(poster.publicKey())} XLM (testnet)`);
  log(`Bounty ${bounty.id} status: refunded`);
  log("Refund demo complete. Terminal state: a second refund/release is rejected.");
}

async function status(id) {
  const b = getBounty(id);
  if (!b) {
    console.error(`No bounty with id ${id}`);
    process.exit(1);
  }
  log(JSON.stringify(b, null, 2));
  for (const [label, hash] of [
    ["fund", b.fundTx],
    ["release", b.releaseTx],
    ["refund", b.refundTx],
  ]) {
    if (!hash) continue;
    const v = await verifyTx(hash);
    log(
      `${label} tx ${hash}\n  successful=${v.successful} ledger=${v.ledger} memo="${v.memo}"\n  ${explorerTxUrl(hash)}`
    );
  }
}

const [cmd, arg] = process.argv.slice(2);
try {
  if (cmd === "demo") await demo();
  else if (cmd === "demo-refund") await demoRefund();
  else if (cmd === "refund" && arg) await refundBounty(arg);
  else if (cmd === "list") log(JSON.stringify(loadBounties(), null, 2));
  else if (cmd === "status" && arg) await status(arg);
  else {
    log("Usage: node src/cli.js demo | demo-refund | refund <id> | list | status <bounty-id>");
    process.exit(cmd ? 1 : 0);
  }
} catch (err) {
  console.error("Error:", err.message);
  if (err.response?.data) console.error(JSON.stringify(err.response.data, null, 2));
  process.exit(1);
}
