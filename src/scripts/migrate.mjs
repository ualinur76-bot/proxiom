// Runs before `next build`. The site also runs the same migration on its first request,
// so a forgotten redeploy after connecting the database does not break forms
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { connection, databaseUrl } from "../db/connection.mjs";
import { migrate } from "../db/migrate-core.mjs";

const raw = databaseUrl();
if (!raw) {
  console.warn("[migrate] DATABASE_URL is not set, skipped. The site will build with starting content, forms will not work");
  process.exit(0);
}

const { url, options } = connection(raw);
const sql = postgres(url, { ...options, max: 1 });
const root = new URL("../", import.meta.url);

try {
  await migrate(sql, { resetAdmin: process.argv.includes("--reset-admin") });

  // Move the bundled screenshots to Vercel Blob as soon as the store is connected
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    for (const column of ["image_url", "cover_url", "thumb_url"]) {
      for (const p of await sql`select id, ${sql(column)} as path from projects where ${sql(column)} like '/portfolio/%'`) {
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
