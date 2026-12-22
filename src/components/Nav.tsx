"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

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

/** The logo always takes you to the top of the main page, also on the second click. */
export function HomeLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const path = usePathname();
  return (
    <Link href={href} className={className} onClick={(e) => {
      if (path !== href || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      history.replaceState(null, "", href);
      window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }}>{children}</Link>
  );
}

/** Sign up and sign in for guests, "Account" once signed in. The page is static, so the cookie is read here. */
/** Tells the header that the visitor signed in or out on this page. */
export const accountChanged = () => window.dispatchEvent(new Event("px-account"));

export function AccountNav({ locale, labels, variant = "header", onNavigate }: { locale: string; labels: { register: string; login: string; account: string }; variant?: "header" | "menu"; onNavigate?: () => void }) {
  const path = usePathname();
  const [signed, setSigned] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => setSigned(/(?:^|; )px_in=1/.test(document.cookie));
    read();
    // sign-in and sign-out happen without changing the address; another tab may change it too
    window.addEventListener("px-account", read);
    window.addEventListener("focus", read);
    window.addEventListener("pageshow", read);
    return () => { window.removeEventListener("px-account", read); window.removeEventListener("focus", read); window.removeEventListener("pageshow", read); };
  }, [path]);
  const base = `/${locale}/account`;
  const icon = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.500 20.500c.8-4 3.800-6 7.500-6s6.700 2 7.500 6" /></svg>;
  if (variant === "menu") return signed
    ? <Link href={base} prefetch={false} onClick={onNavigate}>{labels.account}</Link>
    : <><Link href={`${base}?mode=register`} prefetch={false} onClick={onNavigate}>{labels.register}</Link><Link href={base} prefetch={false} onClick={onNavigate}>{labels.login}</Link></>;
  return (
    <div className="account-nav" data-ready={signed !== null || undefined}>
      {signed
        ? <Link className="account-link" href={base} prefetch={false} aria-label={labels.account}>{icon}<span>{labels.account}</span></Link>
        : <>
            <Link className="account-link guest-only" href={`${base}?mode=register`} prefetch={false}>{labels.register}</Link>
            <Link className="account-link login" href={base} prefetch={false} aria-label={labels.login}>{icon}<span>{labels.login}</span></Link>
          </>}
    </div>
  );
}
