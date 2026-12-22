// One-time helper: turns a Google consent into GMAIL_REFRESH_TOKEN.
// Run on your computer: npm run gmail:token
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";

const { GMAIL_CLIENT_ID: id, GMAIL_CLIENT_SECRET: secret } = process.env;
if (!id || !secret) {
  console.error("Сначала впишите GMAIL_CLIENT_ID и GMAIL_CLIENT_SECRET в .env.local");
  process.exit(1);
}
const redirect = "http://localhost:4780";
const state = randomBytes(16).toString("hex");
const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
auth.search = new URLSearchParams({
  client_id: id, redirect_uri: redirect, response_type: "code", state,
  scope: "https://www.googleapis.com/auth/gmail.send", access_type: "offline", prompt: "consent",
}).toString();

createServer(async (req, res) => {
  const q = new URL(req.url, redirect).searchParams;
  if (!q.get("code") || q.get("state") !== state) return res.writeHead(404).end();
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: id, client_secret: secret, code: q.get("code"), redirect_uri: redirect, grant_type: "authorization_code" }),
  });
  const data = await r.json();
  res.setHeader("content-type", "text/plain; charset=utf-8");
  res.end(data.refresh_token ? "Готово, вернитесь в терминал" : "Google не выдал токен, смотрите терминал");
  console.log(data.refresh_token ? `\nGMAIL_REFRESH_TOKEN=${data.refresh_token}\n` : data);
  process.exit(data.refresh_token ? 0 : 1);
}).listen(4780, "127.0.0.1", () => console.log(`Откройте ссылку и войдите в Gmail, с которого уйдут письма:\n\n${auth}\n`));
