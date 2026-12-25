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
   memo `ABE:<bounty-id>:release`. If the deadline passes with no delivery,
   the escrow **refunds** the poster with memo `ABE:<bounty-id>:refund`.
5. Anyone can **verify** every step on Horizon / stellar.expert by tx hash
   and memo — no trust in this app's database required.

**Online demo:** https://xxtopp.github.io/agent-bounty-escrow/ (static page with verified testnet
transactions and the demo video) · **Demo video (78s):**
[docs/demo.mp4](docs/demo.mp4)

## Who it is for

- People who hire AI agents or freelancers for small, well-scoped tasks
  (link checking, supplier verification, translation, data cleanup).
- Agent operators who want a payment rail where "funded" is provable
  on-chain before they start work.

## How to run

Requirements: Node.js 18+. No API keys, no real funds — testnet only.

```bash
npm install
npm run demo          # fund -> release on Stellar testnet (one command)
npm run demo:refund   # fund -> deadline passes -> refund to poster
npm start             # read-only dashboard at http://localhost:3000
npm test              # unit tests (memo encoding + state machine)
node src/cli.js refund <bounty-id>   # refund one expired funded bounty
node src/cli.js status <bounty-id>   # re-verify a bounty's txs on Horizon
```

`npm run demo` generates three fresh testnet keypairs (poster / escrow /
worker), funds them via Friendbot, creates a bounty with a deadline, funds
the escrow, releases to the worker, and re-reads both transactions from
Horizon to confirm they landed. `npm run demo:refund` runs the timeout path:
fund, let the (demo-scale, 8-second) deadline pass with no delivery, refund
the poster, and verify on Horizon. Bounty lifecycle is a strict state
machine — `open -> funded -> released | refunded` — and the two terminal
states reject any further operation. Demo secret keys are written only to
`.secrets/` (mode `0600`, git-ignored) and are never printed.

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

Timeout-refund run, same day (bounty `31d11f`, 10 testnet XLM, worker never
delivered):

| Step | Tx hash | Memo | Ledger |
| --- | --- | --- | --- |
| Fund escrow | [`e45d38075bd212bcdeae7102c3016fa149e578fc4ffd4b44c5edb22366e62071`](https://stellar.expert/explorer/testnet/tx/e45d38075bd212bcdeae7102c3016fa149e578fc4ffd4b44c5edb22366e62071) | `ABE:31d11f:fund` | 6442903 |
| Refund to poster | [`d6e431e966f9820c17a8794ef88c8668e4b4bacc00ba8c912fb63db896b44940`](https://stellar.expert/explorer/testnet/tx/d6e431e966f9820c17a8794ef88c8668e4b4bacc00ba8c912fb63db896b44940) | `ABE:31d11f:refund` | 6442905 |

Poster balance after refund: 9,999.99999 testnet XLM (started at 10,000 —
only network fees spent). A second refund attempt is rejected
(`Bounty 31d11f is refunded, only funded bounties can refund`). A fresh
release run (bounty `2db021`) is shown on the
[online demo page](https://xxtopp.github.io/agent-bounty-escrow/).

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
src/cli.js       demo / demo-refund / refund / list / status. Local signing.
src/server.js    Read-only dashboard + /api/bounties JSON. No secrets in browser.
public/index.html  Dashboard page (local server).
docs/index.html    Static online demo (GitHub Pages) + docs/demo.mp4 video.
test/              Memo cap + state-machine / refund-eligibility tests (6).
```

Bounty lifecycle: `open -> funded -> released | refunded`, enforced in
`src/store.js`; terminal states cannot be re-operated.

## Honest limitations / not done yet

- **Escrow is a dedicated Stellar account, not a Soroban contract.** Release
  is signed by whoever holds the escrow key (the operator in this MVP), so
  today it proves the payment flow, deadline refund, and audit trail, not
  trustless custody. The natural next step is a Soroban escrow contract
  with poster/worker authorization enforcing the same deadline on-chain.
- Delivery and approval happen off-chain; there is no dispute flow yet.
- No user accounts/auth, no mainnet mode (deliberately blocked), native XLM
  only (no USDC trustlines yet), single-operator JSON store.
- The dashboard is read-only; creating/funding bounties is CLI-driven so
  secret keys never enter a browser.

## License

MIT
