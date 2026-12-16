import {
  Apple,
  Carrot,
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Drumstick,
  Egg,
  Fish,
  Milk,
  Package,
  Wheat,
} from "lucide-react";

interface ProductCategoryIconProps {
  name: string;
  className?: string;
}

export function ProductCategoryIcon({
  name,
  className = "h-4 w-4",
}: ProductCategoryIconProps) {
  const lower = name.toLowerCase();

  if (/\b(milk|yogurt|yoghurt|cream|cheese|cheddar|butter|dairy)\b/.test(lower)) {
    return <Milk className={className} aria-hidden="true" />;
  }
  if (/\b(bread|loaf|bagel|croissant|bakery|bap|roll|pitta|sourdough|baguette)\b/.test(lower)) {
    return <Croissant className={className} aria-hidden="true" />;
  }
  if (/\b(egg|eggs)\b/.test(lower)) {
    return <Egg className={className} aria-hidden="true" />;
  }
  if (/\b(chicken|beef|pork|lamb|turkey|bacon|sausage|mince|steak|meat)\b/.test(lower)) {
    return <Drumstick className={className} aria-hidden="true" />;
  }
  if (/\b(fish|salmon|tuna|cod|prawn|haddock|mackerel|seafood)\b/.test(lower)) {
    return <Fish className={className} aria-hidden="true" />;
  }
  if (/\b(apple|banana|orange|berry|berries|grape|pear|lemon|fruit|persimmon|mango)\b/.test(lower)) {
    return <Apple className={className} aria-hidden="true" />;
  }
  if (/\b(carrot|potato|onion|tomato|pepper|broccoli|lettuce|cucumber|veg|spinach|pea|garlic)\b/.test(lower)) {
    return <Carrot className={className} aria-hidden="true" />;
  }
  if (/\b(coffee|tea|espresso|latte|cocoa)\b/.test(lower)) {
    return <Coffee className={className} aria-hidden="true" />;
  }
  if (/\b(cola|coke|pepsi|juice|water|soda|drink|lemonade|squash)\b/.test(lower)) {
    return <CupSoda className={className} aria-hidden="true" />;
  }
  if (/\b(chocolate|biscuit|cookie|crisp|snack|cake|bar|sweet)\b/.test(lower)) {
    return <Cookie className={className} aria-hidden="true" />;
  }
  if (/\b(pasta|spaghetti|penne|fusilli|rice|flour|oat|cereal|noodle|grain)\b/.test(lower)) {
    return <Wheat className={className} aria-hidden="true" />;
  }

  return <Package className={className} aria-hidden="true" />;
}
