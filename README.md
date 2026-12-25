# Agent Bounty Escrow

Micro-bounty escrow for AI agents and freelancers, running on **Stellar testnet**.

## What it does

Small tasks — verify these product links, translate this listing, check this
supplier — are exactly the work AI agents and freelancers now sell, but paying
for them across borders is still awkward: the buyer does not want to pay
before delivery, the worker does not want to deliver before payment.

Agent Bounty Escrow is a minimal, working loop for that:

1. A **poster** creates a bounty (title, description, amount in XLM).
2. The poster **funds a dedicated escrow account** on Stellar. The payment
   carries a text memo `ABE:<bounty-id>:fund` that binds the money to the task.
3. The **worker** (an AI agent or a freelancer) delivers off-chain.
4. On approval, the escrow account **releases** the payment to the worker with
   memo `ABE:<bounty-id>:release`.
5. Anyone can **verify** both steps on Horizon / stellar.expert by tx hash
   and memo — no trust in this app's database required.

## Who it is for

- People who hire AI agents or freelancers for small, well-scoped tasks
  (link checking, supplier verification, translation, data cleanup).
- Agent operators who want a payment rail where "funded" is provable
  on-chain before they start work.

## How to run

Requirements: Node.js 18+. No API keys, no real funds — testnet only.

```bash
npm install
npm run demo     # full end-to-end run on Stellar testnet (one command)
npm start        # read-only dashboard at http://localhost:3000
npm test         # unit tests (memo encoding)
node src/cli.js status <bounty-id>   # re-verify a bounty's txs on Horizon
```

`npm run demo` generates three fresh testnet keypairs (poster / escrow /
worker), funds them via Friendbot, creates a bounty, funds the escrow,
releases to the worker, and re-reads both transactions from Horizon to
confirm they landed. Demo secret keys are written only to
`.secrets/demo-keys.json` (mode `0600`, git-ignored) and are never printed.

Environment variables (all optional, no secrets): `PORT` for the dashboard,
`ABE_STORE` for the bounty JSON path. `STELLAR_HORIZON_URL` must point at a
testnet Horizon — the code refuses non-testnet URLs by design.

## Verified on Stellar testnet

A real demo run on 2026-12-26 (bounty `1e9e90`, 10 testnet XLM):

| Step | Tx hash | Memo | Ledger |
| --- | --- | --- | --- |
| Fund escrow | [`f263b61518401f4f147c7fe4dd5f4e80335329e881fecfa45575b498074d7ba2`](https://stellar.expert/explorer/testnet/tx/f263b61518401f4f147c7fe4dd5f4e80335329e881fecfa45575b498074d7ba2) | `ABE:1e9e90:fund` | 6442644 |
| Release to worker | [`a56aa8337275a1ab2e178fd45f60f8d54ad276016638cfcc8727351b7a44b1c7`](https://stellar.expert/explorer/testnet/tx/a56aa8337275a1ab2e178fd45f60f8d54ad276016638cfcc8727351b7a44b1c7) | `ABE:1e9e90:release` | 6442645 |

Accounts (public keys): poster `GDXCG5SETPZA66N6FSU4WARWEWICBSK5U73PQD3QI52VUEGOXG6DYQJG`,
escrow `GDK5D37EB4YLHE5223BKVRZZBLVZIDA2BYAIISSB5VQT42FW35LY7WSK`,
worker `GCEXCCJDNJD6M33PZWYRV3K5IQX7RPHHUOWZMAKRRVY2V4IUVA7Z33TH`.
Worker balance went from 10,000 to 10,010 testnet XLM after release.

Verify yourself:

```bash
curl https://horizon-testnet.stellar.org/transactions/f263b61518401f4f147c7fe4dd5f4e80335329e881fecfa45575b498074d7ba2
```

## Architecture

```
src/stellar.js   Testnet Horizon client: Friendbot funding, memo payments,
                 tx verification. Refuses non-testnet endpoints.
src/store.js     JSON bounty store (public data only: titles, amounts,
                 public keys, tx hashes, status). No secrets.
src/cli.js       demo / list / status commands. Signing happens here, locally.
src/server.js    Read-only dashboard + /api/bounties JSON. No secrets in browser.
public/index.html  Dashboard page.
test/memo.test.js  Memo format / 28-byte cap tests.
```

Bounty lifecycle: `open -> funded -> released` (refund path is designed but
not yet implemented — see below).

## Honest limitations / not done yet

- **Escrow is a dedicated Stellar account, not a Soroban contract.** Release
  is signed by whoever holds the escrow key (the operator in this MVP), so
  today it proves the payment flow and audit trail, not trustless custody.
  The natural next step is a Soroban escrow contract with poster/worker
  authorization and a timeout refund.
- Delivery and approval happen off-chain; there is no dispute flow yet.
- No user accounts/auth, no mainnet mode (deliberately blocked), native XLM
  only (no USDC trustlines yet), single-operator JSON store.
- The dashboard is read-only; creating/funding bounties is CLI-driven so
  secret keys never enter a browser.

## License

MIT
