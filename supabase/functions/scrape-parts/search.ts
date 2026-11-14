// Shop search for one part: Firecrawl web search (+ page markdown) -> Claude extracts offers.
// Shared by scrape-parts (per user request) and parts-selftest (fixed query, no user data).
import { CLAUDE_FAST_MODEL, claudeJSON, firecrawlSearch, type FirecrawlWebResult } from "../_shared/util.ts";

export const COUNTRY_NAMES: Record<string, string> = {
  LT: "Lithuania", LV: "Latvia", EE: "Estonia", PL: "Poland", DE: "Germany", US: "United States", GB: "United Kingdom",
};

export type PartInput = {
  name: string; part_number?: string | null; manufacturer?: string | null; search_query?: string | null;
};
export type DeviceInput = { brand?: string | null; model?: string | null };

export type OfferRow = {
  url: string; shop_name: string | null; title: string | null; price: number | null; currency: string;
  availability: "in_stock" | "out_of_stock" | "preorder" | "unknown"; shipping_info: string | null;
  match_score: number; raw: Record<string, unknown>;
};

interface Extracted {
  offers: {
    result_index: number; shop_name: string; title: string; price: number; currency: string;
    availability: "in_stock" | "out_of_stock" | "preorder" | "unknown"; shipping_info: string; match_score: number;
  }[];
  shop_links: { result_index: number; shop_name: string; title: string }[];
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["offers", "shop_links"],
  properties: {
    offers: {
      type: "array",
      description: "Products you can buy, with the price if the page shows one.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["result_index", "shop_name", "title", "price", "currency", "availability", "shipping_info", "match_score"],
        properties: {
          result_index: { type: "integer", description: "Index of the search result this offer comes from" },
          shop_name: { type: "string" },
          title: { type: "string", description: "Product name as the shop shows it" },
          price: { type: "number", description: "Unit price incl. VAT; -1 if not shown" },
          currency: { type: "string", description: "ISO code, e.g. EUR" },
          availability: { type: "string", enum: ["in_stock", "out_of_stock", "preorder", "unknown"] },
          shipping_info: { type: "string", description: "Empty string if not shown" },
          match_score: { type: "number", description: "0..1 how well the product matches the needed part" },
        },
      },
    },
    shop_links: {
      type: "array",
      description: "Shop pages (category or search pages) that sell this kind of part but show no single product. Empty if none.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["result_index", "shop_name", "title"],
        properties: {
          result_index: { type: "integer" },
          shop_name: { type: "string" },
          title: { type: "string" },
        },
      },
    },
  },
};

const SYSTEM = `You find where a technician can buy a replacement part, from web search results with page text.
- offers: real products that can be bought (product pages, or listing pages where a specific product with a price is visible). One entry per product; a listing page may give up to 3 products.
- Generic parts (capacitors, bearings, belts, fuses, relays, filters, motors, impellers, sensors, seals) do not need an exact part number: an equivalent with matching specs is a valid offer.
- match_score: 1.0 exact part number for this device; 0.7-0.9 equivalent with matching specs; 0.4-0.6 same kind of part, specs not confirmed; below 0.4 do not include.
- shop_links: shops that clearly sell this kind of part but the page shows no single product (category or search pages).
- The buyer is in the EU. Only include shops in the EU/EEA, the UK or Switzerland, or that clearly ship to the EU. Skip shops whose prices are only in AUD, ZAR, AED, INR, CAD, NZD and similar, and US-only shops.
- Ignore forums, manuals, articles, videos, marketplaces for used goods without a price, and pages unrelated to the part.
- Never invent prices or products that are not in the page text.`;

const buildQuery = (part: PartInput, dev: DeviceInput) =>
  (part.search_query?.trim() || [part.part_number, part.manufacturer, part.name, dev.brand, dev.model].filter(Boolean).join(" "))
    .slice(0, 200);

/** Search shops for a part. Returns offers (may be empty) and the query used. Throws on Firecrawl/Claude errors. */
export async function findOffers(part: PartInput, dev: DeviceInput, country = "LT"): Promise<{ query: string; offers: OfferRow[] }> {
  const query = buildQuery(part, dev);
  const seen = new Set<string>();
  const results: FirecrawlWebResult[] = [];
  const add = (list: FirecrawlWebResult[]) => {
    for (const r of list) {
      if (!r.url) continue;
      const url = cleanUrl(r.url);
      const key = url.replace(/#.*$/, "");
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ ...r, url });
      }
    }
  };

  // Two searches in parallel: European shops in English + local shops (Lithuanian "kaina" = price)
  const local = country === "LT" ? `${query} kaina` : `${query} price`;
  const [a, b] = await Promise.all([
    firecrawlSearch({ query: `${query} buy price EUR shop Europe`, limit: 6, markdown: true, country, location: COUNTRY_NAMES[country] }),
    firecrawlSearch({ query: local, limit: 5, markdown: true, country, location: COUNTRY_NAMES[country] }).catch(() => []),
  ]);
  add(b);
  add(a);
  if (!results.length) return { query, offers: [] };

  const listing = results.slice(0, 10).map((r, i) =>
    `### result ${i}\nURL: ${r.url}\nTITLE: ${r.title ?? ""}\nDESCRIPTION: ${r.description ?? ""}\nPAGE:\n${(r.markdown ?? "").slice(0, 3500)}`
  ).join("\n\n");
  const prompt = `Needed part: ${part.name}\nPart number: ${part.part_number || "unknown"}\n` +
    `Manufacturer: ${part.manufacturer || "unknown"}\nFor device: ${[dev.brand, dev.model].filter(Boolean).join(" ") || "unknown"}\n` +
    `Buyer location: ${COUNTRY_NAMES[country] ?? country}\n\nSEARCH RESULTS:\n${listing}`;
  const r = await claudeJSON<Extracted>({ system: SYSTEM, user: prompt, schema: SCHEMA, model: CLAUDE_FAST_MODEL(), maxTokens: 6000 });

  const rows: OfferRow[] = [];
  const used = new Set<string>();
  for (const o of r.data.offers) {
    const src = results[o.result_index];
    if (!src || o.match_score < 0.4) continue;
    // a listing page can hold several products; keep one row per URL (unique (part_id, url))
    if (used.has(src.url)) continue;
    used.add(src.url);
    rows.push({
      url: src.url, shop_name: o.shop_name || hostOf(src.url), title: o.title || src.title || null,
      price: o.price >= 0 ? o.price : null, currency: (o.currency || "EUR").toUpperCase().slice(0, 3),
      availability: o.availability, shipping_info: o.shipping_info || null,
      match_score: Math.min(1, Math.max(0, o.match_score)),
      raw: { kind: "offer", query, search_title: src.title ?? null },
    });
  }
  // No product with a price: still show the shops that sell this kind of part
  if (!rows.length) {
    for (const l of r.data.shop_links.slice(0, 4)) {
      const src = results[l.result_index];
      if (!src || used.has(src.url)) continue;
      used.add(src.url);
      rows.push({
        url: src.url, shop_name: l.shop_name || hostOf(src.url), title: l.title || src.title || null, price: null,
        currency: "EUR", availability: "unknown", shipping_info: null, match_score: 0.4,
        raw: { kind: "shop_link", query, search_title: src.title ?? null },
      });
    }
  }
  rows.sort((a, b) => b.match_score - a.match_score || (a.price ?? 1e9) - (b.price ?? 1e9));
  return { query, offers: rows.slice(0, 6) };
}

/** Drop tracking parameters (Google srsltid, utm_*) so links stay short and stable. */
function cleanUrl(u: string) {
  try {
    const x = new URL(u);
    for (const k of [...x.searchParams.keys()]) if (k === "srsltid" || k.startsWith("utm_") || k === "gclid") x.searchParams.delete(k);
    return x.toString();
  } catch {
    return u;
  }
}

function hostOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}
