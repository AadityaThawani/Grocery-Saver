import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: Route not found:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 flex items-center justify-center px-4 py-16 focus:outline-none"
      >
        <div className="text-center space-y-4">
          <p className="font-price text-sm font-semibold text-primary">404</p>
          <h1 className="text-3xl font-bold text-foreground">Page not found</h1>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            The page you are looking for does not exist.
          </p>
          <Button asChild>
            <Link to="/">Return to Grocery Saver</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
