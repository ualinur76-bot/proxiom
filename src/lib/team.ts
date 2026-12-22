import "server-only";
import { rawDict } from "@/i18n";
import { can, PERMS, type Admin, type Perm } from "./auth";
import { getSettings } from "./content";
import { db } from "./db";
import { siteUrl } from "./demo";
import { renderMail, sendMail } from "./email";
import { logEvent } from "./log";
import { HttpError, randomToken, sha256 } from "./security";
import { hashPassword } from "@db/password.mjs";

// Team of the panel: the owner invites people by Email and ticks the sections each one may open
const INVITE_HOURS = 72;
// can sign in to the panel: the owner, or a member whose site account has a password
const active = () => db()`(case when a.is_owner then a.password_hash is not null else exists (select 1 from accounts c where c.email = a.email and c.password_hash is not null) end)`;
export type Member = { id: string; email: string; name: string; owner: boolean; perms: Perm[]; active: boolean; invited_until: string | null; created_at: string; last_seen: string | null };

export async function listTeam(): Promise<Member[]> {
  const rows = await db()<Member[]>`
    select a.id, a.email, a.name, a.is_owner as owner, a.perms, ${active()} as active, a.created_at,
      (select max(expires_at) from admin_invites i where i.admin_id = a.id) as invited_until,
      (select max(last_seen_at) from sessions s where s.admin_id = a.id) as last_seen
    from admins a order by a.is_owner desc, a.created_at`;
  return [...rows];
}

/** A member may hand out only the rights they have themselves; the owner has all. */
function allowed(by: Admin, perms: Perm[]) {
  const bad = perms.filter((p) => !can(by, p));
  if (bad.length) throw new HttpError(403, "forbidden");
  return [...new Set(perms)].filter((p) => (PERMS as readonly string[]).includes(p));
}

async function target(id: string, by: Admin) {
  const [m] = await db()<{ id: string; email: string; owner: boolean; active: boolean }[]>`select a.id, a.email, a.is_owner as owner, ${active()} as active from admins a where a.id = ${id}`;
  if (!m) throw new HttpError(404, "not_found");
  if (m.owner) throw new HttpError(403, "owner_locked");
  if (m.id === by.id) throw new HttpError(403, "self_locked");
  return m;
}

async function sendInvite(adminId: string, email: string, perms: Perm[], by: Admin) {
  const sql = db();
  const { mail, brand } = await getSettings();
  const t = rawDict[mail.locale].mail;
  // already has a site account with a password: nothing to set up, the panel is open to them at once
  const [{ ready }] = await sql<{ ready: boolean }[]>`select ${active()} as ready from admins a where a.id = ${adminId}`;
  if (ready) {
    await sendMail({
      kind: "team_invite", to: email, subject: `${t.inviteTitle} ${brand.teamName}`,
      ...(await renderMail({ title: `${t.inviteTitle} ${brand.teamName}`, intro: `${t.inviteReady}\n${by.email}`, button: { label: t.openPanel, url: `${siteUrl()}/admin` } })),
    });
    return;
  }
  const token = randomToken();
  await sql`delete from admin_invites where admin_id = ${adminId} or expires_at < now()`;
  await sql`insert into admin_invites (id, admin_id, expires_at) values (${sha256(token)}, ${adminId}, now() + make_interval(hours => ${INVITE_HOURS}))`;
  const ok = await sendMail({
    kind: "team_invite", to: email, subject: `${t.inviteTitle} ${brand.teamName}`, secret: true,
    ...(await renderMail({ title: `${t.inviteTitle} ${brand.teamName}`, intro: `${t.inviteLead}\n${by.email}`, button: { label: t.inviteButton, url: `${siteUrl()}/admin?invite=${token}` }, footer: t.inviteFooter })),
  });
  if (!ok) throw new HttpError(502, "email_unavailable");
}

export async function inviteMember(by: Admin, input: { email: string; name: string; perms: Perm[] }) {
  const perms = allowed(by, input.perms);
  const sql = db();
  const [exists] = await sql<{ id: string; active: boolean }[]>`select a.id, ${active()} as active from admins a where a.email = ${input.email}`;
  if (exists?.active) throw new HttpError(409, "member_exists");
  const [m] = exists
    ? await sql<{ id: string }[]>`update admins set perms = ${perms}, name = ${input.name} where id = ${exists.id} returning id`
    : await sql<{ id: string }[]>`insert into admins (email, password_hash, perms, name) values (${input.email}, null, ${perms}, ${input.name}) returning id`;
  await sendInvite(m.id, input.email, perms, by);
  await logEvent(by.email, "team_invited", { email: input.email, perms: perms.join(", ") });
  return { id: m.id };
}

export async function updateMember(by: Admin, id: string, input: { perms: Perm[]; name: string }) {
  const m = await target(id, by);
  const perms = allowed(by, input.perms);
  await db()`update admins set perms = ${perms}, name = ${input.name} where id = ${m.id}`;
  await logEvent(by.email, "team_updated", { email: m.email, perms: perms.join(", ") });
}

export async function removeMember(by: Admin, id: string) {
  const m = await target(id, by);
  await db()`delete from admins where id = ${m.id}`; // sessions and invites go with it
  await logEvent(by.email, "team_removed", { email: m.email });
}

export async function resendInvite(by: Admin, id: string) {
  const m = await target(id, by);
  if (m.active) throw new HttpError(409, "member_exists");
  const [row] = await db()<{ perms: Perm[] }[]>`select perms from admins where id = ${m.id}`;
  await sendInvite(m.id, m.email, row.perms, by);
}

/** The invited person opens the link: who is it for. */
export async function inviteInfo(token: string) {
  const [row] = await db()<{ email: string }[]>`select a.email from admin_invites i join admins a on a.id = i.admin_id
    where i.id = ${sha256(token)} and i.expires_at > now() and not ${active()}`;
  if (!row) throw new HttpError(404, "invite_expired");
  return row;
}

/** Sets the first password. Sign-in is then as usual: password and a code to the same Email. */
export async function acceptInvite(token: string, password: string) {
  const sql = db();
  const [row] = await sql<{ admin_id: string; email: string }[]>`
    delete from admin_invites i using admins a where i.id = ${sha256(token)} and a.id = i.admin_id and i.expires_at > now() and not ${active()}
    returning i.admin_id, a.email`;
  if (!row) throw new HttpError(404, "invite_expired");
  // the link came to this Email, so the site account is confirmed too: one password for both
  await sql`insert into accounts (email, password_hash, news) values (${row.email}, ${await hashPassword(password)}, true)
            on conflict (email) do update set password_hash = excluded.password_hash`;
  await logEvent(row.email, "team_joined");
  return { email: row.email };
}
