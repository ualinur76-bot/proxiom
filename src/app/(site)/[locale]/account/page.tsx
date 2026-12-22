import type { Metadata } from "next";
import Link from "next/link";
import { AccountControls, AccountLogin, AccountRegister, GooglePasswordOffer } from "@/components/AccountForms";
import { googleReady } from "@/lib/google-account";
import { accountOrders, getAccount } from "@/lib/account";
import { fill, intl } from "@/lib/locale";
import { siteView } from "@/lib/site-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ unsubscribed?: string; mode?: string; google?: string; email?: string }> };

export default async function AccountPage({ params, searchParams }: Props) {
  const v = await siteView((await params).locale);
  const { t, locale } = v;
  const sp = await searchParams;
  const account = await getAccount();
  const orders = account ? await accountOrders(account) : [];
  const date = new Intl.DateTimeFormat(intl[locale], { dateStyle: "long", timeZone: "Asia/Almaty" });
  const type = (slug: string, fallback: string) => v.services.find((s) => s.slug === slug)?.title ?? fallback;
  const a = t.account;
  // what came back from Google, as a line above the form or the account
  const notice = ({ created: a.gCreated, exists: a.gExists, in: a.gIn } as Record<string, string>)[sp.google ?? ""];
  const problem = ({ failed: a.gFailed, denied: a.gDenied, expired: a.gExpired, off: a.gOff, limit: a.gLimit } as Record<string, string>)[sp.google ?? ""];
  const email = typeof sp.email === "string" ? sp.email.slice(0, 200) : undefined;
  const google = googleReady();
  return (
    <div className={`wrap inner account-page${account ? "" : " guest"}`}>
      <h1>{!account && sp.mode === "register" ? t.nav.register : !account ? t.nav.login : t.account.title}</h1>
      {sp.unsubscribed && <p className="note-box" role="status">{t.account.unsubscribed}</p>}
      {account && notice && <p className="note-box" role="status">{notice}</p>}
      {!account && problem && <p className="note-box warn" role="alert">{problem}</p>}
      {!account ? (
        <div className="account-login">
          {sp.mode === "register"
            ? <AccountRegister t={t.account} errors={t.errors} locale={locale} google={google} initialEmail={email} />
            : <AccountLogin t={t.account} errors={t.errors} locale={locale} google={google} initialEmail={email} />}
          <Link className="switch-link" href={sp.mode === "register" ? `/${locale}/account` : `/${locale}/account?mode=register`}>{sp.mode === "register" ? t.account.toLogin : t.account.toRegister}</Link>
          <Link className="admin-link" href="/admin" prefetch={false}>{t.account.adminLink}</Link>
        </div>
      ) : (
        <>
          <p className="muted">{fill(t.account.signedAs, { email: account.email })}</p>
          {sp.google === "created" && !account.has_password && <GooglePasswordOffer t={t.account} errors={t.errors} />}
          <AccountControls t={t.account} errors={t.errors} news={account.news} hasPassword={Boolean(account.has_password)} />
          <h2>{t.account.orders}</h2>
          {orders.length === 0 ? <p className="muted">{t.account.noOrders}</p> : (
            <ul className="account-orders">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={o.chat} prefetch={false}>
                    <b>{o.number}</b><span>{type(o.service_slug, o.service_title)}</span>
                    <span className="tag-status" data-status={o.status}>{t.status[o.status]}</span>
                    <small>{date.format(o.created_at)}</small><em>{t.account.open}</em>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
