// Google Search Console, "HTML file" method. Google gives a file like google1a2b3c4d.html;
// put its name into GOOGLE_SITE_VERIFICATION_FILE and the site serves it at /google1a2b3c4d.html
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const expected = (process.env.GOOGLE_SITE_VERIFICATION_FILE || "").trim().replace(/^\//, "");
  if (!expected || file !== expected || !/^google[a-z0-9]+\.html$/.test(file)) return new Response("Not found", { status: 404 });
  return new Response(`google-site-verification: ${file}`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
