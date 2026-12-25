// Tiny JSON store for bounty records. Holds only public data:
// titles, amounts, public keys, tx hashes, status. Never secrets.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomBytes } from "node:crypto";

const STORE_PATH = process.env.ABE_STORE || "data/bounties.json";

export function newBountyId() {
  // 6 hex chars keeps the on-chain memo well under Stellar's 28-byte cap.
  return randomBytes(3).toString("hex");
}

export function loadBounties() {
  if (!existsSync(STORE_PATH)) return [];
  return JSON.parse(readFileSync(STORE_PATH, "utf8"));
}

export function saveBounties(bounties) {
  mkdirSync(dirname(STORE_PATH), { recursive: true });
  writeFileSync(STORE_PATH, JSON.stringify(bounties, null, 2) + "\n");
}

export function createBounty({ title, description, amountXlm, poster, worker }) {
  const bounty = {
    id: newBountyId(),
    title,
    description: description || "",
    amountXlm: String(amountXlm),
    poster,
    worker: worker || null,
    escrowAccount: null,
    status: "open", // open -> funded -> released | refunded
    fundTx: null,
    releaseTx: null,
    createdAt: new Date().toISOString(),
  };
  const all = loadBounties();
  all.push(bounty);
  saveBounties(all);
  return bounty;
}

export function updateBounty(id, patch) {
  const all = loadBounties();
  const idx = all.findIndex((b) => b.id === id);
  if (idx === -1) throw new Error(`Bounty not found: ${id}`);
  all[idx] = { ...all[idx], ...patch };
  saveBounties(all);
  return all[idx];
}

export function getBounty(id) {
  return loadBounties().find((b) => b.id === id) || null;
}
