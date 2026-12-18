import { useEffect, useState } from "react";
import { AnimatePresence, m } from "motion/react";

const SPLASH_SESSION_KEY = "grocery_saver_splash_shown_v2";

function shouldShowSplash(): boolean {
  try {
    return sessionStorage.getItem(SPLASH_SESSION_KEY) !== "1";
  } catch {
    return false;
  }
}

const AppSplashLoader = () => {
  const [visible, setVisible] = useState<boolean>(shouldShowSplash);

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // ignore storage errors
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const duration = prefersReduced ? 180 : 700;
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, duration);

    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <m.div
          key="app-splash-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.985 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-cream pointer-events-none select-none"
          aria-hidden="true"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="relative w-16 h-16 rounded-2xl bg-primary/10 border border-primary/15 flex items-center justify-center shadow-sm">
              <svg
                viewBox="0 0 64 64"
                className="w-11 h-11"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <m.path
                  d="M14 27H50L45.5 47.5C45.1 49.5 43.4 51 41.3 51H22.7C20.6 51 18.9 49.5 18.5 47.5L14 27Z"
                  stroke="#105635"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
                <m.path
                  d="M22 27L28 15M42 27L36 15"
                  stroke="#105635"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.4, delay: 0.12, ease: "easeOut" }}
                />
                <m.path
                  d="M25 34V44M32 34V44M39 34V44"
                  stroke="#105635"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.35, delay: 0.2, ease: "easeOut" }}
                />
              </svg>
              <m.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.28, type: "spring", stiffness: 450, damping: 24 }}
                className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-terracotta border-2 border-cream"
              />
            </div>

            <m.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.14, ease: "easeOut" }}
              className="text-center"
            >
              <p className="font-display text-xl font-semibold text-foreground tracking-tight">
                Grocery Saver
              </p>
              <p className="text-xs font-medium text-muted-foreground tracking-wide uppercase mt-0.5">
                TerreneTech
              </p>
            </m.div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
};

export default AppSplashLoader;
