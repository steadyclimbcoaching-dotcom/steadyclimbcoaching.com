import http from "node:http";

// Stands in for the real SendGrid API during e2e runs (lib/email.ts's
// SENDGRID_API_URL override, never set in production) — always returns a
// real SendGrid-shaped 202, so the Resend->SendGrid fallback genuinely
// succeeds without needing real provider credentials in CI/local e2e runs.
export function startFakeSendgrid(port: number): Promise<http.Server> {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      if (req.method === "POST") {
        req.resume();
        req.on("end", () => {
          res.statusCode = 202;
          res.end();
        });
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    server.listen(port, () => resolve(server));
  });
}
