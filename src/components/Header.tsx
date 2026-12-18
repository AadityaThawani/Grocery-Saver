import { HelpCircle, Mail, Vote, WifiOff } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

interface HeaderProps {
  apiOnline?: boolean | null;
}

const NAV_ITEMS = [
  { to: "/", label: "Compare", icon: null },
  { to: "/roadmap", label: "Roadmap & Vote", icon: Vote },
  { to: "/how-it-works", label: "How It Works", icon: HelpCircle },
  { to: "/contact", label: "Contact", icon: Mail },
] as const;

const BrandBasketMark = () => (
  <div className="relative w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm group-hover:scale-[1.03] transition-transform shrink-0">
    <svg
      viewBox="0 0 64 64"
      className="w-6 h-6"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M14 27H50L45.5 47.5C45.1 49.5 43.4 51 41.3 51H22.7C20.6 51 18.9 49.5 18.5 47.5L14 27Z"
        stroke="#FAF8F4"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22 27L28 15M42 27L36 15"
        stroke="#FAF8F4"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M25 34V44M32 34V44M39 34V44"
        stroke="#FAF8F4"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
    <span
      className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-terracotta border-2 border-card"
      aria-hidden="true"
    />
  </div>
);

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

      <header className="sticky top-0 z-40 bg-cream/90 backdrop-blur-md border-b border-border/80">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 min-h-16">
            <Link to="/" className="flex items-center gap-3 group rounded-lg">
              <BrandBasketMark />
              <div>
                <span className="font-display text-lg font-semibold tracking-tight text-foreground block leading-none">
                  Grocery Saver
                </span>
                <span className="text-[11px] text-muted-foreground font-medium">
                  by TerreneTech
                </span>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {apiOnline === false && (
                <div
                  role="status"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-terracotta/30 bg-terracotta-soft text-terracotta-deep"
                >
                  <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Price API offline</span>
                </div>
              )}

              <nav
                aria-label="Primary navigation"
                className="flex flex-wrap items-center gap-1"
              >
                {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                  const active = pathname === to;
                  return (
                    <Link
                      key={to}
                      to={to}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                        active
                          ? "bg-primary-soft text-primary font-semibold"
                          : "text-muted-foreground hover:text-foreground hover:bg-linen"
                      }`}
                    >
                      {Icon && (
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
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
