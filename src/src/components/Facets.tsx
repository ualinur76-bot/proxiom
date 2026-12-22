import Image from "next/image";
import Link from "next/link";

type Facet = { side: "top" | "right" | "bottom" | "left"; type: string; href: string; image?: string; alt?: string };

/** The brand X cuts one frame into four sites. Pointing at a facet moves the crossing and opens it up. */
export function Facets({ items, label }: { items: Facet[]; label: string }) {
  return (
    <div className="facets" role="group" aria-label={label}>
      {items.map((f) => (
        <Link key={f.side} href={f.href} className={`facet facet-${f.side}`}>
          {f.image && <div><Image src={f.image} alt={f.alt ?? ""} fill sizes="(min-width: 900px) 60vw, 110vw" preload quality={85} /></div>}
          <span>{f.type}</span>
        </Link>
      ))}
    </div>
  );
}
