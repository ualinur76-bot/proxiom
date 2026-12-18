"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

/** Puts the section's top edge exactly under the header, every click, not only the first one. */
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  const header = document.querySelector<HTMLElement>(".header");
  const menu = header?.querySelector<HTMLElement>(".mobile-menu");
  // an open mobile menu collapses right after the click: the page moves up by its height
  const menuH = menu?.dataset.open !== undefined ? menu.offsetHeight : 0;
  const headerH = (header?.offsetHeight ?? 0) - menuH;
  const top = el.getBoundingClientRect().top + window.scrollY - menuH - headerH;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: reduce ? "auto" : "smooth" });
  return true;
}

export function HashLink({ href, className, children, onNavigate }: { href: string; className?: string; children: ReactNode; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <Link href={href} className={className} scroll={false} onClick={(e) => {
      const [target, hash] = href.split("#");
      onNavigate?.();
      if (hash && (target || path) === path && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        e.preventDefault();
        if (scrollToSection(hash)) history.replaceState(null, "", `#${hash}`);
      }
    }}>{children}</Link>
  );
}

/**
 * Keeps --header-h equal to the real header height (anchors opened from other pages use it),
 * arrives at #section from another page in the same exact position, and turns off pinch
 * and double-tap zoom on phones and tablets. Computers keep their browser zoom.
 */
export function PageBehaviour() {
  const path = usePathname();
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".header");
    if (!header) return;
    const set = () => document.documentElement.style.setProperty("--header-h", `${header.offsetHeight - (header.querySelector<HTMLElement>(".mobile-menu")?.offsetHeight ?? 0)}px`);
    const ro = new ResizeObserver(set);
    ro.observe(header);
    set();
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const t = setTimeout(() => {
      const el = document.getElementById(id);
      const h = document.querySelector<HTMLElement>(".header")?.offsetHeight ?? 0;
      if (el) window.scrollTo({ top: Math.round(el.getBoundingClientRect().top + scrollY - h) });
    }, 60);
    return () => clearTimeout(t);
  }, [path]);
  useEffect(() => {
    if (!matchMedia("(pointer: coarse)").matches) return;
    const stop = (e: Event) => e.preventDefault();
    const pinch = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    document.addEventListener("gesturestart", stop, { passive: false });
    document.addEventListener("touchmove", pinch, { passive: false });
    return () => { document.removeEventListener("gesturestart", stop); document.removeEventListener("touchmove", pinch); };
  }, []);
  return null;
}
