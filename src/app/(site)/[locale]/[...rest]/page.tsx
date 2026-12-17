import { notFound } from "next/navigation";

/** Unknown addresses get the site's own 404 page instead of the default one. */
export default function Rest() {
  notFound();
}
