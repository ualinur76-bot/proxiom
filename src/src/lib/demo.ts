/** Vercel dashboard links open only for the owner, so they are never shown as a live demo. */
export function isPublicDemo(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !/^(www\.)?vercel\.com$/i.test(u.hostname);
  } catch {
    return false;
  }
}

export const siteUrl = () => {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "http://localhost:3000";
  return (/^https?:\/\//.test(raw) ? raw : `https://${raw}`).replace(/\/+$/, "");
};
