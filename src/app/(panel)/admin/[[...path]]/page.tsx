import { Section } from "@/components/admin/Section";
import { getAdmin } from "@/lib/auth";

export default async function PanelPage({ params }: { params: Promise<{ path?: string[] }> }) {
  // The layout shows the sign-in form; the page itself must not render anything either
  if (!(await getAdmin())) return null;
  const [section = "overview", id] = (await params).path ?? [];
  return <Section key={section} section={section} id={id} />;
}
