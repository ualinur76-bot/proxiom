import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 2 ** 16, r = 8, p = 1, LEN = 32;
const derive = (password, salt) =>
  new Promise((ok, fail) =>
    scrypt(password.normalize("NFKC"), salt, LEN, { N, r, p, maxmem: 256 * N * r }, (e, key) => (e ? fail(e) : ok(key))),
  );

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString("base64url")}.${(await derive(password, salt)).toString("base64url")}`;
}

export async function verifyPassword(password, stored) {
  const [salt, key] = stored.split(".").map((s) => Buffer.from(s, "base64url"));
  const actual = await derive(password, salt);
  return key.length === actual.length && timingSafeEqual(key, actual);
}
