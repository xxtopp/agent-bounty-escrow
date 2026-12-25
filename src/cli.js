#!/usr/bin/env node
// Agent Bounty Escrow — CLI
//
//   npm run demo                 Full end-to-end testnet run (one command)
//   node src/cli.js list         List bounties in the local store
//   node src/cli.js status <id>  Show one bounty + re-verify its txs on Horizon
//
// Secrets: demo keys are generated fresh, written to .secrets/demo-keys.json
// (mode 0600, git-ignored) and never printed. Testnet only.
import { writeFileSync, mkdirSync, chmodSync } from "node:fs";
import {
  newKeypair,
  fundWithFriendbot,
  getBalance,
  payWithMemo,
  verifyTx,
  bountyMemo,
  explorerTxUrl,
} from "./stellar.js";
import { createBounty, updateBounty, loadBounties, getBounty } from "./store.js";

const log = (...a) => console.log(...a);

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
  log(`Bounty created: id=${bounty.id} amount=10 XLM (testnet)`);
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
  else if (cmd === "list") log(JSON.stringify(loadBounties(), null, 2));
  else if (cmd === "status" && arg) await status(arg);
  else {
    log("Usage: node src/cli.js demo | list | status <bounty-id>");
    process.exit(cmd ? 1 : 0);
  }
} catch (err) {
  console.error("Error:", err.message);
  if (err.response?.data) console.error(JSON.stringify(err.response.data, null, 2));
  process.exit(1);
}
