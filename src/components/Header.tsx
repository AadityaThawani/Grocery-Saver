import { ShoppingBasket, HelpCircle, Server, Mail, ShieldCheck } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

interface HeaderProps {
  apiOnline?: boolean | null;
}

const NAV_ITEMS = [
  { to: "/", label: "Compare", icon: null },
  { to: "/how-it-works", label: "How It Works", icon: HelpCircle },
  { to: "/contact", label: "Contact", icon: Mail },
  { to: "/privacy-request", label: "Your Data", icon: ShieldCheck },
] as const;

const Header = ({ apiOnline }: HeaderProps) => {
  const { pathname } = useLocation();

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-primary-foreground focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-md border-b border-border">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 min-h-16">
            <Link
              to="/"
              className="flex items-center gap-3 group rounded-lg"
            >
              <div className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm group-hover:scale-[1.03] transition-transform shrink-0">
                <ShoppingBasket className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <span className="text-lg font-bold tracking-tight text-foreground block leading-none">
                  Grocery Saver
                </span>
                <span className="text-[11px] text-muted-foreground font-medium">
                  by TerreneTech (UK)
                </span>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {apiOnline !== undefined && (
                <div
                  role="status"
                  className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-border bg-secondary/60 text-foreground"
                  title={
                    apiOnline
                      ? "FastAPI price database and scraper API connected"
                      : "FastAPI backend unreachable"
                  }
                >
                  <Server className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  <span
                    className={`w-2 h-2 rounded-full ${
                      apiOnline === null
                        ? "bg-amber-500"
                        : apiOnline
                          ? "bg-emerald-600"
                          : "bg-destructive"
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {apiOnline === null
                      ? "Connecting..."
                      : apiOnline
                        ? "API Live"
                        : "API Offline"}
                  </span>
                </div>
              )}

              <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-1">
                {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                  const active = pathname === to;
                  return (
                    <Link
                      key={to}
                      to={to}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? "bg-accent text-accent-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                      }`}
                    >
                      {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </header>
    </>
  );
};

export default Header;
