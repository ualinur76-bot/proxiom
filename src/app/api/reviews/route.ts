import { after } from "next/server";
import { rawDict } from "@/i18n";
import { getSettings } from "@/lib/content";
import { db } from "@/lib/db";
import { adminUrl, renderMail, sendMail } from "@/lib/email";
import { body, publicRoute } from "@/lib/http";
import { notify } from "@/lib/log";
import { reviewSchema } from "@/lib/order-form";
import { clientIp, HttpError, rateLimit } from "@/lib/security";

export const POST = publicRoute(async (req) => {
  const r = await body(req, reviewSchema);
  if (r.website) throw new HttpError(400, "validation");
  await rateLimit(`review:${clientIp(req)}`, 3, 3600);
  await db()`insert into reviews (name, rating, body, locale) values (${r.name}, ${r.rating}, ${r.body}, ${r.locale})`;
  await notify("new_review", { name: r.name, rating: r.rating });
  after(async () => {
    const { mail } = await getSettings();
    const t = rawDict[mail.locale];
    await sendMail({ kind: "review_team", to: mail.notifyTo, subject: t.mail.reviewTeam, ...(await renderMail({ title: t.mail.reviewTeam, intro: r.body, rows: [[t.reviews.name, r.name], [t.reviews.rating, `${r.rating}/5`]], button: { label: t.mail.openPanel, url: adminUrl("reviews") } })) });
  });
});
