// Stellar testnet helpers. Testnet only — this module refuses mainnet
// passphrases so a demo can never accidentally move real funds.
import {
  Horizon,
  Keypair,
  Networks,
  TransactionBuilder,
  Operation,
  Asset,
  Memo,
  BASE_FEE,
} from "@stellar/stellar-sdk";

export const HORIZON_URL =
  process.env.STELLAR_HORIZON_URL || "https://horizon-testnet.stellar.org";
export const NETWORK_PASSPHRASE = Networks.TESTNET;

if (!HORIZON_URL.includes("testnet")) {
  throw new Error(
    `Refusing non-testnet Horizon URL: ${HORIZON_URL}. This demo is testnet-only.`
  );
}

export const server = new Horizon.Server(HORIZON_URL);

/** Memo text on Stellar is capped at 28 bytes; keep bounty memos short. */
export function bountyMemo(bountyId, action) {
  const memo = `ABE:${bountyId}:${action}`;
  if (Buffer.byteLength(memo, "utf8") > 28) {
    throw new Error(`Memo too long (>28 bytes): ${memo}`);
  }
  return memo;
}

export function newKeypair() {
  return Keypair.random();
}

/** Fund a fresh testnet account via Friendbot (testnet XLM only, no value). */
export async function fundWithFriendbot(publicKey) {
  const res = await fetch(
    `https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`
  );
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Friendbot failed (${res.status}): ${body.slice(0, 200)}`);
  }
  return res.json();
}

export async function getBalance(publicKey) {
  const account = await server.loadAccount(publicKey);
  const native = account.balances.find((b) => b.asset_type === "native");
  return native ? native.balance : "0";
}

/**
 * Send a native XLM payment with a text memo and return the tx hash.
 * The secret is used only to sign locally; it is never logged or sent.
 */
export async function payWithMemo({ secret, destination, amountXlm, memo }) {
  const source = Keypair.fromSecret(secret);
  const account = await server.loadAccount(source.publicKey());
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      Operation.payment({
        destination,
        asset: Asset.native(),
        amount: String(amountXlm),
      })
    )
    .addMemo(Memo.text(memo))
    .setTimeout(180)
    .build();
  tx.sign(source);
  const result = await server.submitTransaction(tx);
  return result.hash;
}

/** Re-read a transaction from Horizon to confirm it landed. */
export async function verifyTx(hash) {
  const tx = await server.transactions().transaction(hash).call();
  return {
    hash: tx.hash,
    successful: tx.successful,
    // SDK exposes ledger as a callable link; the raw sequence is ledger_attr.
    ledger: tx.ledger_attr ?? null,
    memo: tx.memo || null,
    createdAt: tx.created_at,
    sourceAccount: tx.source_account,
  };
}

export function explorerTxUrl(hash) {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}
