// Yearly plans — Tom, 2026-12-22: a permanent yearly option at "2 months
// free", Basic $59.90/yr and Premium $199.90/yr, beside the monthly prices.
//
// The code ships BEFORE the two yearly Stripe prices exist. So the rule that
// matters most is the rollout one: with STRIPE_PRICE_BASIC_YEARLY and
// STRIPE_PRICE_PREMIUM_YEARLY unset, the site behaves exactly as it did —
// no yearly toggle, checkout refuses "yearly" rather than selling monthly in
// its place, and the webhook keeps mapping monthly subscribers without a
// throw. Once both are set, a yearly subscriber is the same tier as a monthly
// one, because every gate reads the tier.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  created: [] as Record<string, unknown>[],
  event: null as unknown,
  liveSub: null as unknown
}));

// The real price logic, a fake Stripe client.
vi.mock("@/lib/stripe", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/stripe")>();
  return {
    ...real,
    stripe: {
      checkout: {
        sessions: {
          create: async (args: Record<string, unknown>) => {
            h.created.push(args);
            return { id: "cs_test_yearly", url: "https://checkout.stripe.com/c/pay/cs_test_yearly" };
          }
        }
      },
      customers: { create: async () => ({ id: "cus_test" }) },
      webhooks: { constructEvent: () => h.event },
      subscriptions: { retrieve: async () => h.liveSub }
    }
  };
});

// One profile row, serving both the checkout route's read and the webhook's write.
let row: Record<string, unknown>;
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: row }) })
      }),
      update: (fields: Record<string, unknown>) => ({
        eq: async () => {
          Object.assign(row, fields);
          return { data: null, error: null, count: 1 };
        }
      })
    })
  }
}));

vi.mock("@/lib/authServer", () => ({
  getUserFromRequest: async () => ({ id: "user_1", email: "someone@example.com" })
}));

import {
  priceForPlan,
  tierForPrice,
  yearlyAvailable,
  yearlyPriceFor,
  YearlyUnavailableError
} from "@/lib/stripe";

const saved = new Map<string, string | undefined>();
function setEnv(name: string, value: string | undefined) {
  if (!saved.has(name)) saved.set(name, process.env[name]);
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

// Production as it is TODAY: monthly prices live, yearly not yet created.
function productionToday() {
  setEnv("VERCEL_ENV", "production");
  setEnv("STRIPE_SECRET_KEY", "sk_live_pretend");
  setEnv("STRIPE_WEBHOOK_SECRET", "whsec_pretend");
  setEnv("STRIPE_PRICE_ID", undefined);
  setEnv("STRIPE_PRICE_BASIC", "price_live_basic");
  setEnv("STRIPE_PRICE_PREMIUM", "price_live_premium");
  setEnv("STRIPE_PRICE_BASIC_YEARLY", undefined);
  setEnv("STRIPE_PRICE_PREMIUM_YEARLY", undefined);
}

// Production after Tom sets the two new env vars.
function productionWithYearly() {
  productionToday();
  setEnv("STRIPE_PRICE_BASIC_YEARLY", "price_live_basic_yearly");
  setEnv("STRIPE_PRICE_PREMIUM_YEARLY", "price_live_premium_yearly");
}

beforeEach(() => {
  h.created.length = 0;
  row = { id: "user_1", stripe_customer_id: "cus_test", plan: "free", tier: null };
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const [name, value] of saved) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  saved.clear();
});

describe("yearly is hidden until both yearly prices are set", () => {
  it("is unavailable in production with the yearly vars unset", () => {
    productionToday();
    expect(yearlyAvailable()).toBe(false);
    expect(yearlyPriceFor("basic")).toBeNull();
    expect(yearlyPriceFor("premium")).toBeNull();
  });

  it("is unavailable outside production too — there are no test-mode yearly fallbacks", () => {
    setEnv("VERCEL_ENV", "preview");
    setEnv("STRIPE_PRICE_BASIC_YEARLY", undefined);
    setEnv("STRIPE_PRICE_PREMIUM_YEARLY", undefined);
    expect(yearlyAvailable()).toBe(false);
  });

  it("needs both: one yearly price alone does not turn the toggle on", () => {
    productionToday();
    setEnv("STRIPE_PRICE_BASIC_YEARLY", "price_live_basic_yearly");
    expect(yearlyAvailable()).toBe(false);
  });

  it("treats a blank var as unset", () => {
    productionToday();
    setEnv("STRIPE_PRICE_BASIC_YEARLY", "  ");
    setEnv("STRIPE_PRICE_PREMIUM_YEARLY", "price_live_premium_yearly");
    expect(yearlyAvailable()).toBe(false);
  });

  it("refuses a monthly id pasted into the yearly slot", () => {
    productionWithYearly();
    setEnv("STRIPE_PRICE_PREMIUM_YEARLY", "price_live_premium");
    expect(yearlyPriceFor("premium")).toBeNull();
    expect(yearlyAvailable()).toBe(false);
  });

  it("is available once both are set", () => {
    productionWithYearly();
    expect(yearlyAvailable()).toBe(true);
  });
});

describe("priceForPlan per interval", () => {
  it("monthly is the default and unchanged", () => {
    productionWithYearly();
    expect(priceForPlan("basic")).toBe("price_live_basic");
    expect(priceForPlan("premium", "monthly")).toBe("price_live_premium");
  });

  it("yearly picks the yearly price", () => {
    productionWithYearly();
    expect(priceForPlan("basic", "yearly")).toBe("price_live_basic_yearly");
    expect(priceForPlan("premium", "yearly")).toBe("price_live_premium_yearly");
  });

  it("yearly with the vars unset throws — it never falls back to the monthly price", () => {
    productionToday();
    expect(() => priceForPlan("basic", "yearly")).toThrow(YearlyUnavailableError);
  });

  it("yearly still refuses a test-mode key in production", () => {
    productionWithYearly();
    setEnv("STRIPE_SECRET_KEY", "sk_test_pretend");
    expect(() => priceForPlan("premium", "yearly")).toThrow(/test-mode key in production/);
  });
});

describe("tierForPrice maps all four prices", () => {
  it("monthly and yearly Basic are basic; monthly and yearly Premium are premium", () => {
    productionWithYearly();
    expect(tierForPrice("price_live_basic")).toBe("basic");
    expect(tierForPrice("price_live_basic_yearly")).toBe("basic");
    expect(tierForPrice("price_live_premium")).toBe("premium");
    expect(tierForPrice("price_live_premium_yearly")).toBe("premium");
    expect(tierForPrice("price_something_else")).toBeNull();
  });

  it("does not throw for monthly subscribers while the yearly vars are unset", () => {
    productionToday();
    expect(tierForPrice("price_live_basic")).toBe("basic");
    expect(tierForPrice("price_live_premium")).toBe("premium");
    expect(tierForPrice("price_unknown")).toBeNull();
  });
});

async function checkout(body: unknown) {
  const { POST } = await import("@/app/api/stripe/checkout/route");
  return POST(
    new NextRequest("https://taoslite.com/api/stripe/checkout", {
      method: "POST",
      headers: { origin: "https://taoslite.com", "content-type": "application/json" },
      body: JSON.stringify(body)
    })
  );
}

describe("the checkout route picks the price per interval", () => {
  it("no interval → the monthly price", async () => {
    productionWithYearly();
    const res = await checkout({ plan: "basic" });
    expect(res.status).toBe(200);
    expect(h.created[0].line_items).toEqual([{ price: "price_live_basic", quantity: 1 }]);
  });

  it.each([
    ["basic", "price_live_basic_yearly"],
    ["premium", "price_live_premium_yearly"]
  ])("interval yearly, plan %s → %s", async (plan, price) => {
    productionWithYearly();
    const res = await checkout({ plan, interval: "yearly" });
    expect(res.status).toBe(200);
    expect(h.created[0].mode).toBe("subscription");
    expect(h.created[0].line_items).toEqual([{ price, quantity: 1 }]);
  });

  it("an unknown interval is monthly, not an error", async () => {
    productionWithYearly();
    await checkout({ plan: "premium", interval: "weekly" });
    expect(h.created[0].line_items).toEqual([{ price: "price_live_premium", quantity: 1 }]);
  });

  it("yearly while the yearly vars are unset → 400, and no checkout session at all", async () => {
    productionToday();
    const res = await checkout({ plan: "premium", interval: "yearly" });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "yearly_unavailable" });
    expect(h.created).toHaveLength(0);
  });

  it("monthly checkout works exactly as before with the yearly vars unset", async () => {
    productionToday();
    const res = await checkout({ plan: "premium" });
    expect(res.status).toBe(200);
    expect(h.created[0].line_items).toEqual([{ price: "price_live_premium", quantity: 1 }]);
  });
});

describe("GET /api/stripe/plans tells the paywall, without the price ids", () => {
  it("says no while the yearly vars are unset", async () => {
    productionToday();
    const { GET } = await import("@/app/api/stripe/plans/route");
    expect(await (await GET()).json()).toEqual({ yearly: false });
  });

  it("says yes once both are set, and leaks no price id", async () => {
    productionWithYearly();
    const { GET } = await import("@/app/api/stripe/plans/route");
    const text = await (await GET()).text();
    expect(JSON.parse(text)).toEqual({ yearly: true });
    expect(text).not.toContain("price_");
  });
});

function subscription(priceId: string) {
  return {
    id: "sub_test",
    object: "subscription",
    status: "active",
    customer: "cus_test",
    items: { data: [{ current_period_end: 1790125349, price: { id: priceId } }] }
  };
}

async function deliver(priceId: string) {
  const { POST } = await import("@/app/api/stripe/webhook/route");
  h.liveSub = subscription(priceId);
  h.event = { type: "customer.subscription.updated", data: { object: h.liveSub } };
  return POST(
    new NextRequest("https://taoslite.com/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=pretend" },
      body: "{}"
    })
  );
}

describe("the webhook with the real tier mapping", () => {
  it("grants a monthly subscriber their tier while the yearly vars are unset", async () => {
    productionToday();
    const res = await deliver("price_live_basic");
    // `handled: false` is what the route answers when processing threw.
    expect(await res.json()).toEqual({ received: true });
    expect(row.tier).toBe("basic");
    expect(row.plan).toBe("pro");
  });

  it.each([
    ["price_live_basic_yearly", "basic"],
    ["price_live_premium_yearly", "premium"]
  ])("grants a yearly subscriber (%s) the same tier as monthly: %s", async (priceId, tier) => {
    productionWithYearly();
    const res = await deliver(priceId);
    expect(await res.json()).toEqual({ received: true });
    expect(row.tier).toBe(tier);
    expect(row.plan).toBe("pro");
  });
});
