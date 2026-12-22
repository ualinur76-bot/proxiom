// Shared by the app and the migration script.
// Neon and Supabase add query parameters that postgres.js would forward to the
// server as startup options, so only the URL itself is kept
/** @returns {{ url: string, options: { ssl: false | "require" | "verify-full", prepare: false, onnotice: () => void } }} */
export function connection(raw) {
  const url = new URL(raw);
  const host = url.hostname;
  const local = host === "localhost" || host === "127.0.0.1";
  const ssl = local || url.searchParams.get("sslmode") === "disable" ? false : host.endsWith(".neon.tech") ? "verify-full" : "require";
  url.search = "";
  return { url: url.toString(), options: { ssl, prepare: false, onnotice: () => {} } };
}

export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
