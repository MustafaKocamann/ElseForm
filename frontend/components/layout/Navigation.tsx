const labels = {
  "/": "Keşfet",
  "/cards/new": "Paylaş",
  "/saved": "Kaydedilenler",
  "/mine": "Kartlarım",
  "/review": "İnceleme",
};

type Route = keyof typeof labels;

export type NavigationProps = {
  current: Route | null;
  available?: readonly Route[];
};

export function Navigation({ current, available = [] }: NavigationProps) {
  function item(path: Route) {
    if (path !== "/" && !available.includes(path)) {
      return (
        <span className="nav-item text-muted-foreground">{labels[path]}</span>
      );
    }
    return (
      <a
        className="nav-item"
        href={path}
        aria-current={current === path ? "page" : undefined}
      >
        {labels[path]}
      </a>
    );
  }

  return (
    <nav className="navigation page-width" aria-label="Ana gezinme">
      <span className="brand flex min-w-0 items-center gap-2 text-section">
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path
            d="M5 2h11v16H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM3 16a2 2 0 0 1 2-2h11"
            stroke="currentColor"
          />
          <path d="M8 6h4M8 10h2" stroke="var(--ef-accent)" />
        </svg>
        ElseForm
      </span>
      <div className="nav-actions">
        {item("/")}
        {item("/cards/new")}
        {item("/saved")}
      </div>
      <div className="personal-nav">
        {item("/mine")}
        {available.includes("/review") && item("/review")}
      </div>
    </nav>
  );
}
