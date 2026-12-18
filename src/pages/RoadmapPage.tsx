import { useEffect, useState } from "react";
import { ArrowUp, Check, Sparkles, Vote } from "lucide-react";
import { m } from "motion/react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  FeatureVoteItem,
  castFeatureVote,
  fetchFeatureVotes,
} from "@/lib/api";

const VOTED_STORAGE_KEY = "grocery_saver_voted_features_v1";

const FALLBACK_FEATURES: FeatureVoteItem[] = [
  {
    id: "tier2-auto-trolley",
    title: "Auto-Fill Supermarket Trolley (Companion Extension)",
    description:
      "Automatically add your matched basket items directly into Sainsbury's, Tesco, Waitrose, or Ocado trolleys while logged in.",
    category: "Shopping",
    status: "planned",
    votes: 0,
  },
  {
    id: "more-supermarkets",
    title: "More UK Supermarkets (Asda, Morrisons, M&S, Co-op)",
    description: "Expand comparison coverage beyond the current 6 retailers.",
    category: "Coverage",
    status: "planned",
    votes: 0,
  },
  {
    id: "price-drop-alerts",
    title: "Price-Drop Alerts & Historical Price Charts",
    description:
      "Track item prices over time and get notified when staples drop in price.",
    category: "Insights",
    status: "planned",
    votes: 0,
  },
  {
    id: "barcode-scanner",
    title: "Barcode Scanner for In-Store Price Checks",
    description:
      "Scan product barcodes on your phone while shopping to compare instantly.",
    category: "Mobile",
    status: "planned",
    votes: 0,
  },
  {
    id: "meal-plan-basket",
    title: "Weekly Meal Planner to Cheapest Basket",
    description:
      "Pick recipes for the week and auto-build the cheapest combined supermarket list.",
    category: "Planning",
    status: "planned",
    votes: 0,
  },
  {
    id: "loyalty-deals-tracker",
    title: "Clubcard & Nectar Weekly Multi-Buy Optimiser",
    description:
      "Factor in 3-for-2, meal deals, and personalised loyalty offers automatically.",
    category: "Savings",
    status: "planned",
    votes: 0,
  },
  {
    id: "shared-household-lists",
    title: "Shared Household Shopping Lists",
    description:
      "Sync and collaborate on a live comparison basket with family or housemates.",
    category: "Collaboration",
    status: "planned",
    votes: 0,
  },
];

function loadVotedIds(): string[] {
  try {
    const raw = localStorage.getItem(VOTED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveVotedIds(ids: string[]): void {
  try {
    localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

const RoadmapPage = () => {
  const { toast } = useToast();
  const [features, setFeatures] = useState<FeatureVoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [votedIds, setVotedIds] = useState<string[]>(loadVotedIds);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchFeatureVotes(controller.signal)
      .then((res) => {
        setFeatures(res.items);
        setOfflineFallback(false);
      })
      .catch((err) => {
        if ((err as Error).name === "AbortError") return;
        setFeatures(FALLBACK_FEATURES);
        setOfflineFallback(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const categories = [
    "All",
    ...Array.from(new Set(features.map((f) => f.category))),
  ];

  const filtered =
    selectedCategory === "All"
      ? features
      : features.filter((f) => f.category === selectedCategory);

  const sorted = [...filtered].sort((a, b) => b.votes - a.votes);

  const handleVote = async (feature: FeatureVoteItem) => {
    if (votedIds.includes(feature.id)) {
      toast({
        title: "Already voted",
        description: `You already upvoted "${feature.title}".`,
      });
      return;
    }

    setSubmittingId(feature.id);

    // Optimistic update
    setFeatures((prev) =>
      prev.map((item) =>
        item.id === feature.id ? { ...item, votes: item.votes + 1 } : item
      )
    );
    const nextVoted = [...votedIds, feature.id];
    setVotedIds(nextVoted);
    saveVotedIds(nextVoted);

    if (offlineFallback) {
      setSubmittingId(null);
      toast({
        title: "Vote saved locally",
        description: "API is currently offline, so your vote is stored in this browser.",
      });
      return;
    }

    try {
      const res = await castFeatureVote(feature.id);
      setFeatures((prev) =>
        prev.map((item) =>
          item.id === feature.id ? { ...item, votes: res.votes } : item
        )
      );
      toast({
        title: "Vote counted",
        description: `Thanks! "${feature.title}" now has ${res.votes} ${res.votes === 1 ? "vote" : "votes"}.`,
      });
    } catch (err) {
      // Revert optimistic increment on server error (e.g. rate limit)
      setFeatures((prev) =>
        prev.map((item) =>
          item.id === feature.id
            ? { ...item, votes: Math.max(0, item.votes - 1) }
            : item
        )
      );
      setVotedIds((prev) => {
        const next = prev.filter((id) => id !== feature.id);
        saveVotedIds(next);
        return next;
      });
      toast({
        title: "Could not submit vote",
        description:
          err instanceof Error ? err.message : "Please try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 container mx-auto px-4 sm:px-6 lg:px-8 py-10 max-w-4xl space-y-8 focus:outline-none"
      >
        <section className="space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-terracotta-deep">
            <Vote className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Community Roadmap</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-foreground tracking-tight">
            Vote on what we build next.
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-2xl">
            Grocery Saver is built independently by TerreneTech. Upvote the features
            that would save you the most time and money on your weekly UK shop —
            including 1-click Auto-Fill Trolley, additional supermarkets, and price-drop alerts.
          </p>
        </section>

        {/* Category filter strip */}
        {!loading && categories.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter roadmap by category"
            className="flex flex-wrap items-center gap-2"
          >
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors border ${
                    active
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-muted-foreground border-border hover:text-foreground hover:bg-linen"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Feature list */}
        <section className="space-y-3.5" aria-label="Upcoming features">
          {loading ? (
            Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-card border border-border rounded-2xl p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-2.5 flex-1">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-3.5 w-full max-w-lg" />
                </div>
                <Skeleton className="h-14 w-16 rounded-xl shrink-0" />
              </div>
            ))
          ) : (
            sorted.map((feature, index) => {
              const hasVoted = votedIds.includes(feature.id);
              const isSubmitting = submittingId === feature.id;

              return (
                <m.article
                  key={feature.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.2) }}
                  className="bg-card border border-border rounded-2xl p-5 flex items-start sm:items-center justify-between gap-4 hover:border-primary/30 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="secondary"
                        className="bg-linen text-foreground border-0 text-[11px] font-medium"
                      >
                        {feature.category}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="bg-terracotta-soft text-terracotta-deep border border-terracotta/20 text-[11px] font-medium capitalize"
                      >
                        {feature.status}
                      </Badge>
                      {feature.id === "tier2-auto-trolley" && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Tier 2 Upgrade
                        </span>
                      )}
                    </div>
                    <h2 className="font-ui text-base font-semibold text-foreground leading-snug">
                      {feature.title}
                    </h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  <m.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    disabled={isSubmitting}
                    onClick={() => void handleVote(feature)}
                    aria-pressed={hasVoted}
                    aria-label={
                      hasVoted
                        ? `Voted for ${feature.title} (${feature.votes} votes)`
                        : `Upvote ${feature.title} (${feature.votes} votes)`
                    }
                    className={`min-w-[68px] py-2.5 px-3 rounded-xl border flex flex-col items-center justify-center gap-0.5 shrink-0 transition-colors ${
                      hasVoted
                        ? "bg-primary-soft border-primary/40 text-primary"
                        : "bg-cream hover:bg-terracotta-soft hover:border-terracotta/40 hover:text-terracotta-deep border-border text-foreground"
                    }`}
                  >
                    {hasVoted ? (
                      <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                    ) : (
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span className="font-price text-sm font-bold leading-none">
                      {feature.votes}
                    </span>
                    <span className="text-[10px] font-medium opacity-80">
                      {hasVoted ? "Voted" : "Vote"}
                    </span>
                  </m.button>
                </m.article>
              );
            })
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default RoadmapPage;
