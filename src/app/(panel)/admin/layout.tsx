import "../../fonts.css";
import "./admin.css";
import type { Metadata, Viewport } from "next";
import { AdminProvider } from "@/components/admin/context";
import { Login } from "@/components/admin/Login";
import { Shell } from "@/components/admin/Shell";
import { adminDict } from "@/i18n/admin";
import { rawDict } from "@/i18n";
import { getAccount, isPanelEmail } from "@/lib/account";
import { getAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/content";
import { isLocale, type Locale } from "@/lib/locale";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#0e1a33", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const saved = (await cookies()).get("lang")?.value;
  const locale: Locale = isLocale(saved) ? saved : "ru";
  const [admin, settings] = await Promise.all([getAdmin(), getSettings()]);
  // came from the account page: the Email is known, only the password is left
  const account = admin ? null : await getAccount();
  const known = account && (await isPanelEmail(account.email)) ? account.email : "";
  return (
    <html lang={locale}>
      <body>
        <AdminProvider t={adminDict(locale)} locale={locale} status={rawDict[locale].status} methods={rawDict[locale].order.methods} team={settings.brand.teamName} email={admin?.email ?? ""} owner={admin?.owner ?? false} perms={admin?.perms ?? []}>
          {admin ? <Shell>{children}</Shell> : <Login initialEmail={known} />}
        </AdminProvider>
      </body>
    </html>
  );
}
