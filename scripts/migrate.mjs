// Creates tables, the starting content and the first administrator.
// Safe to run many times: existing data is never overwritten
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { connection, databaseUrl } from "../db/connection.mjs";
import { hashPassword } from "../db/password.mjs";
import * as seed from "../db/seed-data.mjs";

const raw = databaseUrl();
if (!raw) {
  console.warn("[migrate] DATABASE_URL is not set, skipped. The site will build with starting content, forms will not work");
  process.exit(0);
}

const { url, options } = connection(raw);
const sql = postgres(url, { ...options, max: 1 });
const root = new URL("../", import.meta.url);
const resetAdmin = process.argv.includes("--reset-admin");

try {
  const schema = await readFile(new URL("db/schema.sql", root), "utf8");
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(771001)`; // two builds at once must not collide
    await tx.unsafe(schema);

    const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const [seeded] = await tx`select 1 from settings where key = 'brand'`;
    if (!seeded) {
      const settings = structuredClone(seed.settings);
      settings.mail.notifyTo = adminEmail;
      for (const [key, value] of Object.entries(settings)) await tx`insert into settings (key, value) values (${key}, ${tx.json(value)}) on conflict do nothing`;
      for (const s of seed.services) await tx`insert into services ${tx({ ...s, i18n: tx.json(s.i18n) })} on conflict do nothing`;
      for (const p of seed.projects) await tx`insert into projects ${tx({ ...p, i18n: tx.json(p.i18n) })} on conflict do nothing`;
      for (const c of [...seed.advantages, ...seed.faq]) await tx`insert into content_items ${tx({ ...c, i18n: tx.json(c.i18n) })}`;
      for (const s of seed.socials) await tx`insert into socials ${tx(s)}`;
      console.log("[migrate] starting content added");
    }

    const [{ n }] = await tx`select count(*)::int n from admins`;
    if (n === 0 || resetAdmin) {
      const password = process.env.ADMIN_PASSWORD || "";
      if (!adminEmail || password.length < 12) {
        console.warn("[migrate] no administrator yet: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) and run the build again");
      } else {
        await tx`insert into admins (email, password_hash) values (${adminEmail}, ${await hashPassword(password)})
                 on conflict (email) do update set password_hash = excluded.password_hash`;
        await tx`delete from sessions where admin_id in (select id from admins where email = ${adminEmail})`;
        console.log("[migrate] administrator is ready");
      }
    }
  });

  // Move the bundled screenshots to Vercel Blob as soon as the store is connected
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    for (const column of ["image_url", "cover_url"]) {
      for (const p of await sql`select id, slug, ${sql(column)} as path from projects where ${sql(column)} like '/portfolio/%'`) {
        const file = await readFile(new URL(`public${p.path}`, root));
        const blob = await put(p.path.slice(1), file, { access: "public", addRandomSuffix: true, contentType: "image/webp" });
        await sql`update projects set ${sql(column)} = ${blob.url} where id = ${p.id}`;
        console.log(`[migrate] ${p.path} uploaded to Blob`);
      }
    }
  }
  console.log("[migrate] done");
} finally {
  await sql.end();
}
