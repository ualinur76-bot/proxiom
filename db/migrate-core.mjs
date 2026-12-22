// Shared by scripts/migrate.mjs (build) and src/lib/db.ts (first request of a new version).
// Safe to run many times: content edited in the panel is never overwritten
import { hashPassword, verifyPassword } from "./password.mjs";
import { schema } from "./schema.mjs";
import * as seed from "./seed-data.mjs";

export const VERSION = 9;

/** @param {import("postgres").Sql} sql */
export async function migrate(sql, { log = console.log, resetAdmin = false } = {}) {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(771001)`; // two builds or instances at once must not collide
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
      log("[migrate] starting content added");
    }

    const [row] = await tx`select value from meta where key = 'version'`;
    const from = Number(row?.value ?? (seeded ? 1 : VERSION));
    if (from < 2) {
      // Contacts from the team and full-page portfolio images
      await tx`update socials set sort = 4 where icon = 'tiktok'`;
      for (const s of seed.socials.filter((x) => x.url)) {
        const r = await tx`update socials set url = ${s.url}, label = ${s.label}, sort = ${s.sort}, published = true where icon = ${s.icon}`;
        if (!r.count) await tx`insert into socials ${tx(s)}`;
      }
      for (const [slug, h] of Object.entries(seed.pageImages)) {
        await tx`update projects set image_url = ${`/portfolio/${slug}-page.webp`}, image_w = 1265, image_h = ${h}
                 where slug = ${slug} and image_url ~ ${`/portfolio/${slug}(-[A-Za-z0-9]+)?\\.webp$`}`;
      }
      const faq = seed.faq.find((f) => f.i18n.ru.title === "Нужно ли регистрироваться?");
      await tx`update content_items set i18n = ${tx.json(faq.i18n)} where kind = 'faq' and i18n->'ru'->>'body' = 'Нет. Заявка и чат работают по личной ссылке, пароль не нужен'`;
      log("[migrate] data updated to version 2");
    }
    if (from < 5) {
      // light thumbnails of the bundled screenshots, only where the picture is still the bundled one
      for (const p of seed.projects) {
        await tx`update projects set thumb_url = ${p.thumb_url}
                 where slug = ${p.slug} and thumb_url = '' and (image_url like ${`/portfolio/${p.slug}-page%`} or image_url like ${`%/portfolio/${p.slug}-page%`})`;
      }
      log("[migrate] data updated to version 5");
    }
    await tx`insert into meta (key, value) values ('version', ${String(VERSION)}) on conflict (key) do update set value = excluded.value`;

    // ADMIN_EMAIL and ADMIN_PASSWORD in Vercel are the source of truth: when either changes,
    // the next deploy applies them. A password changed in the panel stays until the env changes
    const [{ n }] = await tx`select count(*)::int n from admins`;
    const password = process.env.ADMIN_PASSWORD || "";
    if (!adminEmail || password.length < 8) {
      if (n === 0) log("[migrate] no administrator yet: set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) and redeploy");
    } else {
      const pair = `${adminEmail}\n${password}`;
      const [mark] = await tx`select value from meta where key = 'admin_env'`;
      if (n === 0 || resetAdmin || !mark || !(await verifyPassword(pair, mark.value))) {
        const hash = await hashPassword(password);
        const [same] = await tx`select id from admins where email = ${adminEmail}`;
        const admins = await tx`select id from admins order by created_at`;
        const owners = await tx`select id from admins where is_owner order by created_at`;
        const old = owners[0] ?? (admins.length === 1 ? admins[0] : null);
        if (!same && old) await tx`update admins set email = ${adminEmail} where id = ${old.id}`; // email changed in Vercel
        await tx`insert into admins (email, password_hash) values (${adminEmail}, ${hash})
                 on conflict (email) do update set password_hash = excluded.password_hash`;
        await tx`delete from sessions where admin_id in (select id from admins where email = ${adminEmail})`;
        await tx`insert into meta (key, value) values ('admin_env', ${await hashPassword(pair)}) on conflict (key) do update set value = excluded.value`;
        const [st] = await tx`select value from settings where key = 'mail'`;
        if (st && !st.value.notifyTo) await tx`update settings set value = jsonb_set(value, '{notifyTo}', ${tx.json(adminEmail)}) where key = 'mail'`;
        log("[migrate] administrator is ready: " + adminEmail);
      }
      // the Vercel administrator is the owner; invited members keep only their ticked sections
      await tx`update admins set is_owner = (email = ${adminEmail}) where is_owner <> (email = ${adminEmail})`;
      // a member has one password for the site and the panel, kept in the site account
      await tx`insert into accounts (email, password_hash) select email, password_hash from admins where not is_owner and password_hash is not null
               on conflict (email) do update set password_hash = coalesce(accounts.password_hash, excluded.password_hash)`;
      await tx`update admins set password_hash = null where not is_owner and password_hash is not null`;
    }
  });
}
