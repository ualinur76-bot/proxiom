/** What each type of site is made of, drawn as page outlines. */
const page = (x: number, y: number, w: number, h: number, k?: string) => <rect key={k} x={x} y={y} width={w} height={h} className="s-page" />;
const bar = (x: number, y: number, w: number, h = 4) => <rect x={x} y={y} width={w} height={h} className="s-ink" />;
const act = (x: number, y: number, w: number, h: number) => <rect x={x} y={y} width={w} height={h} className="s-act" />;

const drawings: Record<string, React.ReactNode> = {
  // one long page with a single button
  landing: <>{page(62, 6, 76, 128)}{bar(72, 18, 42, 7)}{bar(72, 31, 56)}{bar(72, 39, 48)}<rect x="72" y="52" width="56" height="26" className="s-soft" />{bar(72, 87, 56)}{bar(72, 95, 40)}{act(72, 108, 56, 14)}</>,
  // a few linked pages
  "business-card": <><path d="M100 46v16M44 78V62h112v16M100 62v16" className="s-line" />{page(72, 6, 56, 40)}{bar(80, 16, 30, 6)}{bar(80, 27, 40)}{[16, 72, 128].map((x) => page(x, 78, 56, 50, `p${x}`))}{bar(24, 88, 26)}{bar(24, 97, 38)}{bar(80, 88, 26)}{bar(80, 97, 38)}{bar(136, 88, 26)}{act(136, 108, 40, 11)}</>,
  // filters and a grid of goods
  catalog: <>{page(14, 8, 172, 124)}{bar(24, 20, 28)}{[34, 46, 58, 70].map((y) => <g key={y}><rect x="24" y={y} width="7" height="7" className="s-soft" />{bar(36, y + 2, 18, 3)}</g>)}{[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><rect x={66 + (i % 3) * 38} y={20 + Math.floor(i / 3) * 54} width="32" height="28" className={i === 4 ? "s-act" : "s-soft"} />{bar(66 + (i % 3) * 38, 53 + Math.floor(i / 3) * 54, 22, 3)}{bar(66 + (i % 3) * 38, 60 + Math.floor(i / 3) * 54, 12, 3)}</g>)}</>,
  // one loud screen
  promo: <>{page(14, 16, 172, 108)}<path d="M14 16h172L100 70z" className="s-soft" /><path d="M186 16v108L100 70z" className="s-act" /><path d="M14 124V16l86 54z" className="s-ink" /></>,
};
export const Schematic = ({ slug }: { slug: string }) => <svg className="schematic" viewBox="0 0 200 140" aria-hidden="true">{drawings[slug] ?? drawings.landing}</svg>;
