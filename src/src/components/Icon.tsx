// Simple outline glyphs drawn for this site. The panel offers the same list
const paths: Record<string, React.ReactNode> = {
  instagram: <><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" /><circle cx="12" cy="12" r="4" /><path d="M17 7h.01" /></>,
  tiktok: <path d="M13 3.5v11.2a3.8 3.8 0 1 1-3.8-3.8M13 3.5c.4 2.800 2.300 4.600 5.500 4.800" />,
  telegram: <path d="M20.500 4.500 3.500 11.300l5.500 2 2.200 6 3.200-4 4.200 3.200zM9 13.300l7.500-5.300" />,
  whatsapp: <><path d="M4 20l1.300-4A8.300 8.300 0 1 1 8.300 19z" /><path d="M9 8.700c0 3.500 2.800 6.300 6.300 6.300l.6-1.800-2-1-.9.800a5 5 0 0 1-2-2l.8-.9-1-2z" /></>,
  youtube: <><rect x="3" y="6" width="18" height="12.500" rx="3.500" /><path d="m10.500 9.500 4 2.700-4 2.800z" /></>,
  link: <path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" />,
  phone: <path d="M5 4h3.500l1.700 4.200-2.200 1.600a12 12 0 0 0 6.200 6.200l1.600-2.200L20 15.500V19a1.500 1.500 0 0 1-1.600 1.500C10.500 20 4 13.500 3.500 5.600A1.500 1.500 0 0 1 5 4z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="1.500" /><path d="m3.500 6.500 8.500 6.500 8.500-6.500" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.500 20.500c.8-4 3.800-6 7.500-6s6.700 2 7.500 6" /></>,
  chat: <path d="M4 4.500h16v12H11l-4.500 3.500v-3.500H4z" />,
  close: <path d="M5 5l14 14M19 5 5 19" />,
  menu: <path d="M3 7h18M3 12h18M3 17h18" />,
  zoom: <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />,
  external: <path d="M9 5H5v14h14v-4M13 5h6v6M19 5l-9 9" />,
  star: <path d="m12 3.500 2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.8z" fill="currentColor" stroke="none" />,
  bell: <path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10 21h4" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  check: <path d="m4.500 12.500 5 5 10-11" />,
};
export const socialIcons = ["instagram", "tiktok", "telegram", "whatsapp", "youtube", "link"];

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] ?? paths.link}
    </svg>
  );
}
