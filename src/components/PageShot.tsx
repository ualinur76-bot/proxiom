import Image from "next/image";
import Link from "next/link";

/**
 * A full-page screenshot in a 16:10 frame. On hover the page scrolls down smoothly,
 * on touch screens it scrolls by itself. Speed follows the page length.
 */
export function shotVars(w: number, h: number) {
  const frame = (w * 10) / 16;
  const shift = Math.max(0, h - frame) / h; // part of the image height that has to move
  return { "--shift": `${(-shift * 100).toFixed(3)}%`, "--dur": `${Math.min(14, Math.max(3, (h / w) * 1.6)).toFixed(1)}s` } as React.CSSProperties;
}

export function PageShot({ href, label, src, w, h, alt, sizes }: { href?: string; label?: string; src: string; w: number; h: number; alt: string; sizes: string }) {
  const img = <Image src={src} width={w} height={h} alt={alt} sizes={sizes} quality={75} />;
  return href
    ? <Link href={href} className="work-shot" style={shotVars(w, h)} aria-label={label}>{img}</Link>
    : <div className="work-shot" style={shotVars(w, h)}>{img}</div>;
}
