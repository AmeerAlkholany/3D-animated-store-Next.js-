export type Category = "desk" | "floor" | "pendant" | "wall" | "portable";

export type Product = {
  slug: string;
  name: string;
  category: Category;
  priceCents: number;
  /** Stage and 3D tint for this piece. */
  color: string;
  finish: string;
  height: string;
  bulb: string;
  summary: string;
  detail: string;
  /** Silhouette used by the drawn glyph. */
  glyph: "upright" | "hanging" | "wall";
  /** Stem length as a fraction of the glyph, 0.2 to 0.8. */
  stem: number;
};

export const products: Product[] = [
  {
    slug: "arc-desk-lamp",
    name: "Arc Desk Lamp",
    category: "desk",
    priceCents: 18900,
    color: "#c9762f",
    finish: "Brushed copper, black steel",
    height: "54 cm",
    bulb: "E14, 5 W warm LED included",
    summary:
      "A single bent arm over a weighted base, so the head travels where the work is.",
    detail:
      "The arm pivots through 140° and holds its position without a knob. Cable runs inside the arm; the switch sits on the base where a hand falls.",
    glyph: "upright",
    stem: 0.62,
  },
  {
    slug: "dusk-pendant",
    name: "Dusk Pendant",
    category: "pendant",
    priceCents: 24000,
    color: "#b98c4e",
    finish: "Brushed brass, opal glass",
    height: "28 cm shade, 2.4 m cord",
    bulb: "E27, 7 W dimmable",
    summary:
      "Brass outside, opal inside. Switched on, it lights downward without showing its source.",
    detail:
      "Hung at 70 cm above a table it draws a soft circle 90 cm wide. The cord shortens on site without tools.",
    glyph: "hanging",
    stem: 0.55,
  },
  {
    slug: "ember-floor-lamp",
    name: "Ember Floor Lamp",
    category: "floor",
    priceCents: 42000,
    color: "#a4552a",
    finish: "Brushed brass, terracotta enamel",
    height: "162 cm",
    bulb: "E27, 9 W warm LED included",
    summary:
      "A tall column that throws light at the ceiling, so the room is lit without a glare.",
    detail:
      "The shade sits deep enough to hide the bulb from a sofa. A dimmer in the cord takes it down for evenings.",
    glyph: "upright",
    stem: 0.78,
  },
  {
    slug: "halo-table-lamp",
    name: "Halo Table Lamp",
    category: "desk",
    priceCents: 16500,
    color: "#b8b2a4",
    finish: "Stoneware, linen cord",
    height: "38 cm",
    bulb: "E14, 4 W warm LED included",
    summary:
      "A thrown stoneware body under a linen shade. Every one closes slightly differently.",
    detail:
      "Made in a small pottery near Caldas da Rainha. The linen is unbleached and will soften over a few years of use.",
    glyph: "upright",
    stem: 0.42,
  },
  {
    slug: "line-sconce",
    name: "Line Sconce",
    category: "wall",
    priceCents: 21000,
    color: "#6e7a72",
    finish: "Powder-coated aluminium",
    height: "46 cm",
    bulb: "Integrated 6 W LED, 2700 K",
    summary:
      "A 46 cm bar that washes a wall in one direction. Corridor, stairwell, above a bed.",
    detail:
      "Hardwired or plugged, your choice — both bring cables out at the same point. Tilts 20° either way before it leaves the wall.",
    glyph: "wall",
    stem: 0.5,
  },
  {
    slug: "lantern-portable",
    name: "Lantern Portable",
    category: "portable",
    priceCents: 9800,
    color: "#c4a57a",
    finish: "Oak, opal glass",
    height: "22 cm",
    bulb: "Integrated, 40 hours per charge",
    summary:
      "Carries to the table, the balcony, the bath. Charges on a brass disc, not a cable.",
    detail:
      "Rated IP44, so a wet evening outside is fine. Three brightnesses, the dimmest of which is genuinely dim.",
    glyph: "upright",
    stem: 0.3,
  },
  {
    slug: "column-floor-lamp",
    name: "Column Floor Lamp",
    category: "floor",
    priceCents: 38000,
    color: "#8a6a4b",
    finish: "Hand-turned oak, linen shade",
    height: "148 cm",
    bulb: "E27, 7 W dimmable",
    summary:
      "The base is one piece of oak, turned on a lathe, with the grain left to do what it does.",
    detail:
      "Oiled rather than lacquered — it will darken with handling. The shade is the same unbleached linen as the Halo.",
    glyph: "upright",
    stem: 0.7,
  },
  {
    slug: "moon-pendant",
    name: "Moon Pendant",
    category: "pendant",
    priceCents: 31000,
    color: "#9aa3a8",
    finish: "Hand-blown opal glass, brass canopy",
    height: "42 cm diameter",
    bulb: "E27, 7 W dimmable",
    summary:
      "A glass sphere that shows no filament at all. Made in Murano, one at a time.",
    detail:
      "Each sphere carries small variations in the glass — no two are identical, and we do not try to make them so.",
    glyph: "hanging",
    stem: 0.62,
  },
];

export const categories: { id: Category | "all"; label: string }[] = [
  { id: "all", label: "All eight" },
  { id: "desk", label: "Desk" },
  { id: "floor", label: "Floor" },
  { id: "pendant", label: "Pendant" },
  { id: "wall", label: "Wall" },
  { id: "portable", label: "Portable" },
];

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function productsInCategory(category: string | undefined): Product[] {
  if (!category || category === "all") return products;
  return products.filter((product) => product.category === category);
}

const priceFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export function formatPrice(cents: number): string {
  return priceFormatter.format(cents / 100);
}
