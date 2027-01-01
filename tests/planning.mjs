import test from "node:test";
import assert from "node:assert/strict";
import { sample, analyze, projectSchema, checkClaim } from "../lib/engine.ts";
import { plan, compare, constraints, snapshot } from "../lib/planning.ts";
import { markdown } from "../lib/brief.ts";
const food =
  "I need a modern food delivery app similar to Swiggy. Customers should browse restaurants, order food, make online payments and track deliveries in real time. The app should be fast, secure and user-friendly. We need an admin dashboard and restaurant management system. We don't need online payments initially. The application should support Android and iOS. Our budget is ₹50,000 and we need everything completed within two weeks.";
const draft = (source) => ({ ...sample(), source, items: analyze(source) });
const claim = {
  title: "Online checkout",
  kind: "Supported",
  risk: "High",
  question: "",
  quote: "make online payments",
};
test("Food delivery keeps a single conflict despite repeated model suggestions", () => {
  const items = analyze(food, [
    claim,
    claim,
    { ...claim, title: "Online payment" },
  ]);
  const flags = items.filter((i) => i.kind === "Conflict");
  assert.equal(flags.length, 1);
  assert.equal(flags[0].title, "Online payments");
  assert.ok(flags[0].gemini);
  assert.ok(
    !items.some((i) =>
      /Payment provider|Refund policy|^Our budget/.test(i.title),
    ),
  );
  for (const name of [
    "Restaurant management",
    "Food ordering",
    "Delivery tracking",
    "Restaurant browsing",
  ])
    assert.ok(
      items.some((i) => i.title === name && i.kind === "Supported"),
      name,
    );
});
test("Provider and numeric claims need evidence", () => {
  for (const title of [
    "Stripe online payments",
    "Online payments for 50 accounts",
  ])
    assert.equal(
      checkClaim(food, { ...claim, title }, "x").kind,
      "Unsupported",
    );
  assert.equal(checkClaim(food, claim, "y").kind, "Supported");
});
test("Labor and capacity use the supplied estimates", () => {
  const p = {
    ...draft(food),
    estimates: { hours: 120, weekly: 40, rate: 600 },
  };
  assert.equal(plan(p).status, "Over budget and capacity");
  assert.match(markdown(p), /Over budget by ₹22,000/);
  assert.match(markdown(p), /Short by 40 hours/);
  assert.equal(
    plan({ ...p, estimates: undefined }).status,
    "Resolve conflicts",
  );
});
test("Avoid mistaking fees, subscriptions and competing estimates for constraints", () => {
  const x = constraints(
    "Charge $5 per order. 7 day free trial. Budget INR 1.5 lakh. Launch within 14 days.",
  );
  assert.equal(x.value, 150000);
  assert.equal(x.weeks, 2);
  assert.equal(constraints("Budget $500 or $600").budget, "");
  assert.equal(constraints("2 weeks or 3 months").duration, "");
  assert.equal(
    plan(draft("Customers can browse restaurants.")).status,
    "Needs estimates",
  );
});
test("Version comparison preserves prior approval and detects reintroduced work", () => {
  const base = draft(
    "Customers can browse the menu. No online payments. Budget ₹50,000 within two weeks.",
  );
  base.items.find((i) => i.title === "Online payments").approved = true;
  const baseline = snapshot(base);
  assert.deepEqual(compare({ ...base, baseline }), []);
  const p = {
    ...draft(
      "Customers can pay online. Add live chat. Budget ₹60,000 within three weeks.",
    ),
    version: 2,
    baseline,
    estimates: { hours: 100, weekly: 40, rate: 600 },
  };
  const changes = compare(
    projectSchema.parse(JSON.parse(JSON.stringify(p))),
  ).join("\n");
  for (const label of [
    "Previously approved · Reintroduced · Online payments",
    "Missing from revision · Menu browsing",
    "Added · Messaging",
    "Budget changed",
    "Timeline changed",
  ])
    assert.ok(changes.includes(label), changes);
  assert.equal(plan(p).status, "Within entered limits");
  assert.match(markdown(p), /Scope changes since v1/);
  assert.ok(
    !projectSchema.safeParse({ ...p, estimates: { weekly: -1 } }).success,
  );
});
test("Platform expansion and changed throughput remain visible even when feature titles match", () => {
  const old = draft(
    "Support Android. Customers can pay online for up to 50 orders per day.",
  );
  const p = {
    ...draft(
      "Support Android and iOS. Customers can pay online for up to 500 orders per day.",
    ),
    baseline: snapshot(old),
  };
  const diff = compare(p).join(" ");
  assert.match(diff, /Android and iOS/);
  assert.match(diff, /500 orders/);
});
