import Image from "next/image";
import Link from "next/link";

/**
 * A full-page screenshot in a 16:10 frame. On hover the page scrolls down smoothly,
 * on touch screens it scrolls by itself. Speed follows the page length.
 */
export function shotVars(w: number, h: number) {
  const frame = (w * 10) / 16;
  const shift = Math.max(0, h - frame) / h; // part of the image height that has to move
  return { "--shift": `${(-shift * 100).toFixed(3)}%`, "--dur": `${Math.min(30, Math.max(8, (h / w) * 4)).toFixed(1)}s` } as React.CSSProperties;
}

export function PageShot({ href, label, src, w, h, alt, sizes, preload }: { href?: string; label?: string; src: string; w: number; h: number; alt: string; sizes: string; preload?: boolean }) {
  // already a compressed WebP: the optimizer would shrink a tall page to a blurry strip and make visitors wait
  const img = <Image src={src} width={w} height={h} alt={alt} sizes={sizes} unoptimized draggable={false} preload={preload} loading={preload ? "eager" : "lazy"} />;
  return href
    ? <Link href={href} className="work-shot" style={shotVars(w, h)} aria-label={label}>{img}</Link>
    : <div className="work-shot" style={shotVars(w, h)}>{img}</div>;
}
