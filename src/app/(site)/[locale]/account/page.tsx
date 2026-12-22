import type { Metadata } from "next";
import Link from "next/link";
import { AccountBar, AccountByCode, AccountLogin, AccountRegister, FinishPassword, PasswordPanel } from "@/components/AccountForms";
import { googleReady } from "@/lib/google-account";
import { accountOrders, getAccount, isPanelEmail, pendingSignup } from "@/lib/account";
import { intl } from "@/lib/locale";
import { siteView } from "@/lib/site-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ unsubscribed?: string; mode?: string; google?: string; note?: string }> };

export default async function AccountPage({ params, searchParams }: Props) {
  const v = await siteView((await params).locale);
  const { t, locale } = v;
  const sp = await searchParams;
  const signed = await getAccount();
  // a forgotten password is replaced on the same page even when the visitor is signed in
  const account = sp.mode === "reset" ? null : signed;
  const [panel, waiting] = await Promise.all([account ? isPanelEmail(account.email) : false, !account && sp.mode === "password" ? pendingSignup() : null]);
  const orders = account ? await accountOrders(account) : [];
  const date = new Intl.DateTimeFormat(intl[locale], { dateStyle: "long", timeZone: "Asia/Almaty" });
  const type = (slug: string, fallback: string) => v.services.find((s) => s.slug === slug)?.title ?? fallback;
  const a = t.account;
  // why Google did not sign the visitor in, shown inside the form
  const problem = sp.mode === "password" && !waiting ? t.errors.step_expired
    : ({ exists: t.errors.account_exists, missing: a.gMissing, failed: a.gFailed, denied: a.gDenied, expired: a.gExpired, off: a.gOff, limit: a.gLimit } as Record<string, string>)[sp.google ?? ""];
  const google = googleReady();
  const form = { t: a, errors: t.errors, locale };
  const heading = account ? a.title : waiting ? a.signupTitle : sp.mode === "register" || sp.mode === "password" ? t.nav.register : sp.mode === "reset" ? a.resetTitle : sp.mode === "code" ? a.codeTitle : t.nav.login;
  return (
    <div className={`wrap inner account-page${account ? "" : " guest"}`}>
      <h1>{heading}</h1>
      {sp.unsubscribed && <p className="note-box" role="status">{t.account.unsubscribed}</p>}
      {account && sp.note === "reset" && <p className="note-box" role="status">{a.nReset}</p>}
      {!account ? (
        <div className="account-login">
          {waiting ? <FinishPassword {...form} email={waiting} kind="signup" />
            : sp.mode === "register" || sp.mode === "password" ? <AccountRegister {...form} google={google} problem={problem} />
            : sp.mode === "reset" ? <AccountByCode key="reset" {...form} purpose="reset" />
            : sp.mode === "code" ? <AccountByCode key="code" {...form} purpose="login" />
            : <AccountLogin {...form} google={google} problem={problem} />}
          {sp.mode === "reset" || sp.mode === "code"
            ? <Link className="switch-link" href={`/${locale}/account`}>{a.backLogin}</Link>
            : <Link className="switch-link" href={sp.mode ? `/${locale}/account` : `/${locale}/account?mode=register`}>{sp.mode ? a.toLogin : a.toRegister}</Link>}
        </div>
      ) : (
        <>
          <AccountBar t={a} locale={locale} email={account.email} />
          {/* the panel password is not changed from the site */}
          {!panel && <PasswordPanel {...form} has={Boolean(account.has_password)} />}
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
