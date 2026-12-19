import {randomBytes} from "node:crypto";
import type {Request,Response} from "express";

const returnUrl="match://identity-verification";

export function returnToMatch(_req:Request,res:Response) {
  const nonce=randomBytes(16).toString("base64");
  // A browser return is only a handoff. The authenticated app checks the provider status.
  res.set({
    "Cache-Control":"no-store",
    "Referrer-Policy":"no-referrer",
    "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":`default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
  }).type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Return to Match</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; padding: 24px; display: grid; place-items: center; background: #151125; color: #f6f0fc; font: 16px system-ui,sans-serif; }
    main { width: min(100%, 420px); background: #211930; border: 1px solid #49365d; border-radius: 24px; padding: 32px; text-align: center; box-shadow: 0 12px 40px #09061060; }
    h1 { margin: 0 0 14px; font-size: 28px; }
    p { color: #d0c4d9; line-height: 1.55; }
    a { display: block; margin: 24px 0 14px; padding: 15px 20px; border-radius: 14px; background: #7839b9; color: white; text-decoration: none; font-weight: 700; }
    a:focus-visible { outline: 3px solid #d59dff; outline-offset: 4px; }
    .hint { font-size: 14px; }
  </style>
</head>
<body>
  <main>
    <h1>Return to Match</h1>
    <p>Open Match to check your Aadhaar verification status.</p>
    <a href="${returnUrl}">Open Match</a>
    <p class="hint">If the app does not open automatically, switch back to Match and check your identity verification status.</p>
  </main>
  <script nonce="${nonce}">window.setTimeout(function(){window.location.href='${returnUrl}';},500);</script>
</body>
</html>`);
}
