import { ShoppingBasket, HelpCircle, Server } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

interface HeaderProps {
  apiOnline?: boolean | null;
}

const Header = ({ apiOnline }: HeaderProps) => {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-md border-b border-border">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        <div className="flex items-center justify-between h-16">
          <Link
            to="/"
            className="flex items-center gap-3 group focus:outline-none"
          >
            <div className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm group-hover:scale-[1.03] transition-transform">
              <ShoppingBasket className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-foreground block leading-none">
                Grocery Saver
              </span>
              <span className="text-[11px] text-muted-foreground font-medium">
                UK Supermarket Price Engine
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {apiOnline !== undefined && (
              <div
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-border bg-secondary/60 text-muted-foreground"
                title={
                  apiOnline
                    ? "FastAPI scraper backend connected"
                    : "FastAPI scraper backend unreachable"
                }
              >
                <Server className="h-3.5 w-3.5" />
                <span
                  className={`w-2 h-2 rounded-full ${
                    apiOnline === null
                      ? "bg-amber-400"
                      : apiOnline
                        ? "bg-emerald-500"
                        : "bg-destructive"
                  }`}
                />
                <span>
                  {apiOnline === null
                    ? "Connecting..."
                    : apiOnline
                      ? "Scraper API Live"
                      : "API Offline"}
                </span>
              </div>
            )}

            <nav className="flex items-center gap-1">
              <Link
                to="/"
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  pathname === "/"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                }`}
              >
                Compare
              </Link>
              <Link
                to="/how-it-works"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  pathname === "/how-it-works"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                }`}
              >
                <HelpCircle className="h-4 w-4" />
                <span>How It Works</span>
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
