// Read-only dashboard + JSON API. No secrets ever reach the browser:
// signing happens only in the CLI, locally.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { loadBounties } from "./store.js";
import { explorerTxUrl } from "./stellar.js";

const PORT = process.env.PORT || 3000;
const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

createServer((req, res) => {
  if (req.url === "/api/bounties") {
    const data = loadBounties().map((b) => ({
      ...b,
      fundTxUrl: b.fundTx ? explorerTxUrl(b.fundTx) : null,
      releaseTxUrl: b.releaseTx ? explorerTxUrl(b.releaseTx) : null,
      refundTxUrl: b.refundTx ? explorerTxUrl(b.refundTx) : null,
    }));
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(data, null, 2));
  } else if (req.url === "/" || req.url === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(page);
  } else {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not found");
  }
}).listen(PORT, () => {
  console.log(`Agent Bounty Escrow dashboard: http://localhost:${PORT}`);
  console.log("Read-only. Run `npm run demo` first to create a funded+released bounty.");
});
