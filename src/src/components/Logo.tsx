/** The mark is four facets: the X is the gap between them. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M5 0h30L20 15z" fill="currentColor" />
      <path d="M40 5v30L25 20z" fill="var(--signal)" />
      <path d="M35 40H5l15-15z" fill="currentColor" />
      <path d="M0 35V5l15 15z" fill="currentColor" />
    </svg>
  );
}

/** The first X of the team name becomes the mark. Any other name gets the mark in front. */
export function Logo({ name }: { name: string }) {
  const i = name.toUpperCase().indexOf("X");
  return (
    <span className="logo" role="img" aria-label={name}>
      {i >= 0 ? (
        <><span aria-hidden="true">{name.slice(0, i)}</span><Mark /><span aria-hidden="true">{name.slice(i + 1)}</span></>
      ) : (
        <><Mark /><span aria-hidden="true" style={{ marginLeft: ".4em" }}>{name}</span></>
      )}
    </span>
  );
}
