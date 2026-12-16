import Header from "@/components/Header";
import Footer from "@/components/Footer";

const ASSET_INVENTORY = [
  {
    asset: "Inter, Plus Jakarta Sans & JetBrains Mono fonts",
    source: "Self-hosted via @fontsource/* npm packages (zero Google Fonts CDN calls)",
    licence: "SIL Open Font License 1.1 (OFL-1.1)",
  },
  {
    asset: "Product category & UI icons",
    source: "lucide-react",
    licence: "ISC License",
  },
  {
    asset: "Grocery Saver SVG favicon",
    source: "First-party TerreneTech vector graphic (/public/favicon.svg)",
    licence: "Owned by TerreneTech",
  },
  {
    asset: "UI primitives & styling",
    source: "React, Tailwind CSS, Radix UI / shadcn-ui, TanStack Query",
    licence: "MIT License",
  },
  {
    asset: "Backend API framework & utilities",
    source: "FastAPI, Pydantic, httpx, BeautifulSoup4, Uvicorn",
    licence: "MIT / BSD-3-Clause Licenses",
  },
] as const;

const Licences = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-4xl space-y-8 focus:outline-none"
      >
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Asset Provenance &amp; Open Source
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            Licences &amp; Asset Attributions
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Every font, icon, image, and software package bundled in Grocery Saver is
            first-party or appropriately licensed. No unpermissioned scraped retailer images
            or Google Image assets are displayed.
          </p>
        </div>

        <div className="overflow-x-auto border border-border rounded-xl bg-card">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-secondary/60 border-b border-border text-foreground">
                <th className="p-3.5 font-semibold">Asset / Component</th>
                <th className="p-3.5 font-semibold">Source</th>
                <th className="p-3.5 font-semibold">Licence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-muted-foreground">
              {ASSET_INVENTORY.map((row) => (
                <tr key={row.asset}>
                  <td className="p-3.5 font-medium text-foreground">{row.asset}</td>
                  <td className="p-3.5">{row.source}</td>
                  <td className="p-3.5 font-medium text-foreground">{row.licence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Licences;
