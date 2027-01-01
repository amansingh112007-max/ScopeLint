import { z } from "zod";

export const levels = ["High", "Medium", "Low"] as const;
export const kinds = [
  "Supported",
  "Ambiguous",
  "Gap",
  "Excluded",
  "Conflict",
  "Unsupported",
] as const;
export const candidate = z.object({
  title: z.string().trim().min(1).max(140),
  quote: z.string().max(650),
  kind: z.enum(kinds),
  risk: z.enum(levels),
  question: z.string().max(400),
});
export type Candidate = z.infer<typeof candidate>;
export const itemSchema = candidate.extend({
  id: z.string().max(60),
  pos: z.number().int().min(-1),
  opposing: z.string().max(650).optional(),
  verified: z.boolean(),
  approved: z.boolean(),
  answer: z.string().max(650),
  dismissed: z.boolean(),
  reason: z.string().max(300).optional(),
  gemini: z.boolean().optional(),
});
const amount = z.number().positive().max(1e9).optional();
export const projectSchema = z.object({
  estimates: z
    .object({ rate: amount, hours: amount, weekly: amount })
    .optional(),
  baseline: z
    .object({
      version: z.number().int().positive(),
      budget: z.string().max(90),
      duration: z.string().max(90),
      features: z
        .array(
          z.object({
            title: z.string().max(140),
            kind: z.enum(kinds),
            quote: z.string().max(160),
            approved: z.boolean(),
            answer: z.string().max(160),
          }),
        )
        .max(120),
    })
    .optional(),
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  source: z.string().min(1).max(20000),
  filename: z.string().max(160),
  version: z.number().int().positive(),
  demo: z.boolean(),
  ai: z.boolean(),
  fallback: z.boolean().optional(),
  model: z
    .string()
    .regex(/^[a-zA-Z0-9._-]{1,96}$/)
    .optional(),
  items: z.array(itemSchema).max(120),
});
export type Item = z.infer<typeof itemSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Kind = Item["kind"];
export type Risk = Item["risk"];
export const cafe =
  "Hi! I’m looking to build a simple ordering app for my café.\n\nCustomers should be able to browse the menu, customize their drinks, and pay online.\n\nI’d also like to track orders easily and send customers a notification when their order is ready.\n\nThe app should work on both iOS and Android. Thanks!";
export const examples = [
  ["Café ordering app", cafe],
  [
    "Clinic appointments",
    "Patients should book appointments online. We need automatic reminders and a secure login for staff. Doctors should see their schedules. We do not need online payments.\nUpdate: Patients must pay online before booking.",
  ],
  [
    "Campus festival",
    "Build a college event portal. Students need to register for events and receive QR tickets. Organizers should scan tickets at the entrance. We also need a simple dashboard and CSV exports.",
  ],
  [
    "Storefront redesign",
    "I want an online store with product search, a shopping cart and a wishlist. Customers need guest checkout. We only accept cash on delivery. It should be fast.",
  ],
];
type Rule = [string, RegExp, Risk, string?];
const rules: Rule[] = [
  [
    "Online payments",
    /\b(?:pay(?:ing)? online|online (?:payments?|checkout)|accept (?:cards?|payments?)|payment (?:gateway|integration|processing)|stripe|razorpay|paypal|upi|card payments?|digital payments?|payments? online)\b/i,
    "High",
  ],
  [
    "Menu browsing",
    /\b(?:(?:browse|view|see|explore|show|display) (?:the |our |a )?(?:café |food |drink )?menu|menus?)\b/i,
    "Medium",
  ],
  [
    "Order tracking",
    /\b(?:track(?:ing)? (?:their |the |my |customer |all )?orders?(?: easily)?|order tracking|order status|(?<!delivery )(?<!location )(?<!live )tracking(?! orders))\b/i,
    "High",
    "Who needs to track orders, and which status updates should they see?",
  ],
  [
    "Order pickup",
    /\b(?:pick[ -]?up|collect(?:ion)? at|takeaway|dine[ -]?in)\b/i,
    "High",
  ],
  ["Home delivery", /\b(?:(?:home )?deliver(?:y|ies|ed|ing)?)\b/i, "High"],
  [
    "Restaurant browsing",
    /\b(?:browse|search|explore|find|view) (?:local |nearby )?restaurants?\b/i,
    "Medium",
  ],
  [
    "Food ordering",
    /\b(?:order food|food ordering|place (?:food |an )?orders?)\b/i,
    "High",
  ],
  [
    "Restaurant management",
    /\b(?:restaurant management(?: system)?|manage restaurants?)\b/i,
    "High",
  ],
  [
    "Delivery tracking",
    /\b(?:track (?:their )?deliveries(?: in real[ -]time)?|(?:live |real[ -]time )?delivery tracking)\b/i,
    "High",
  ],
  [
    "Security requirements",
    /\b(?:secure|security|securely)\b/i,
    "High",
    "Which data needs protection and how should access be verified?",
  ],

  [
    "Drink customization",
    /\b(?:customi[sz]e (?:their |the )?(?:drinks?|beverages?|coffee)|drink customi[sz]ation)\b/i,
    "Medium",
  ],
  [
    "Customer notifications",
    /\b(?:send [^,.\n]{0,36}?(?:notification|alert|update)s?(?: when [^.,\n]{1,56})?|notifications?|notify [^,.\n]{1,55}|alerts?|push messages?|automatic reminders?|reminders?)\b/i,
    "Medium",
  ],
  [
    "Mobile platforms",
    /\b(?:both iOS and Android|android and ios|ios(?: and android)?|android|mobile[- ]friendly|mobile devices?|responsive)\b/i,
    "Medium",
  ],
  ["Cash on delivery", /\bcash on delivery\b/i, "High"],
  ["Refunds", /\brefunds?\b/i, "High"],
  [
    "Account access",
    /\b(?:log[ -]?in|sign[ -]?in|oauth|authentication|accounts?|sign[ -]?up|register users?)\b/i,
    "High",
  ],
  ["Guest checkout", /\bguest checkout\b/i, "High"],
  [
    "Product search",
    /\b(?:product search|search(?: for products)?|filters?)\b/i,
    "Medium",
  ],
  ["Shopping cart", /\b(?:shopping )?(?:cart|basket)\b/i, "Medium"],
  ["Wishlist", /\bwish[ -]?list\b/i, "Low"],
  ["Customer reviews", /\b(?:reviews?|ratings?)\b/i, "Medium"],
  [
    "Appointment booking",
    /\b(?:book(?:ing)? (?:an )?appointments?(?: online)?|appointment(?:s| scheduling| booking)?|bookings?|reservations?|scheduling)\b/i,
    "High",
  ],
  [
    "Calendar and schedules",
    /\b(?:calendar|schedules?|time slots?)\b/i,
    "Medium",
  ],
  [
    "Event registration",
    /\b(?:register for (?:the )?events?|event registration|registration|register|rsvp)\b/i,
    "High",
  ],
  ["Ticketing", /\b(?:qr tickets?|e-tickets?|tickets?|qr codes?)\b/i, "Medium"],
  [
    "Attendance check-in",
    /\b(?:scan tickets?|check[ -]?in|attendance)\b/i,
    "High",
  ],
  [
    "Reporting dashboard",
    /\b(?:(?:admin|simple|analytics) )?(?:dashboard|analytics|reports?|admin panel)\b/i,
    "Medium",
  ],
  [
    "Data export",
    /\b(?:(?:csv|pdf|excel) exports?|export[s]?|download reports?)\b/i,
    "Medium",
  ],
  ["File uploads", /\b(?:uploads?|attachments?)\b/i, "High"],
  ["Messaging", /\b(?:live chat|chat|messaging|messages?)\b/i, "Medium"],
  [
    "Location tracking",
    /\b(?:live maps?|gps|geolocation|location tracking|live tracking)\b/i,
    "High",
  ],
  ["Inventory management", /\b(?:inventory|stock management)\b/i, "High"],
  [
    "Subscriptions",
    /\b(?:subscriptions?|memberships?|recurring billing)\b/i,
    "High",
  ],
  ["Discounts", /\b(?:coupons?|discounts?|promo codes?)\b/i, "Medium"],
  [
    "Language support",
    /\b(?:multilingual|languages?|translations?)\b/i,
    "Medium",
  ],
  [
    "Performance target",
    /\b(?:fast|quick|instant|speedy|high performance|scalable)\b/i,
    "Medium",
    "Which operations have a response time or traffic target, and what is the target?",
  ],
  [
    "Visual style",
    /\b(?:modern|clean|beautiful|sleek|professional|attractive|user[- ]friendly|intuitive)\b/i,
    "Low",
    "Which reference designs or specific usability criteria should guide the interface?",
  ],
];
const negative =
  /\b(?:no(?!t only)|not(?! only)|never|exclude[ds]?|excluding|without|avoid|remove[ds]?|skip|don['’]?t|won['’]?t|can['’]?t|cannot|isn['’]?t|doesn['’]?t|shouldn['’]?t|mustn['’]?t|disabled|out of scope|unnecessary)\b/i;
const tentative =
  /\b(?:maybe|might|possibly|unsure|perhaps|optional|later|eventually|easily|somehow|simple|secure|basic|if possible|ideally)\b/i;
function polarity(s: string, at: number, len: number) {
  const before = s
    .slice(0, at)
    .split(
      /(?:[.;!?\n]|\b(?:but|however|instead|yet|though|and (?:we|i|users|customers))\b)/i,
    )
    .pop()!;
  return (
    negative.test(before) ||
    /^\s*(?:(?:is|are|will be|should be|can be|must be)\s+)?(?:not |unnecessary|excluded|out of scope|disabled|isn't|aren't)/i.test(
      s.slice(at + len),
    )
  );
}
export function segments(source: string) {
  return Array.from(source.matchAll(/[^.!?;\n]{1,600}[.!?;]?/g), (m) => ({
    s: m[0].trim(),
    at: m.index! + m[0].length - m[0].trimStart().length,
  })).filter((x) => x.s);
}
export function passage(source: string, it: Pick<Item, "pos" | "quote">) {
  if (!it.quote || it.pos < 0 || !source.startsWith(it.quote, it.pos))
    return "";
  const seg = segments(source).find(
    (x) => x.at <= it.pos && x.at + x.s.length > it.pos,
  );
  return seg?.s.includes(it.quote) ? seg.s : it.quote;
}
export const supported = (i: Item) =>
  i.kind === "Supported" || i.kind === "Excluded";
export const resolved = (i: Item) =>
  supported(i) ? i.verified : !!i.answer.trim();
export const blocked = (i: Item) =>
  !i.dismissed &&
  !resolved(i) &&
  (i.kind === "Conflict" ||
    i.kind === "Unsupported" ||
    (i.kind === "Gap" && i.risk === "High"));
export function make(c: Candidate, pos: number, id: string): Item {
  return {
    ...c,
    id,
    pos,
    verified: false,
    approved: false,
    dismissed: false,
    answer: "",
  };
}
const aliases: [RegExp, string][] = [
  [
    /\b(?:track(?:ing)? (?:of )?(?:food )?deliveries|delivery tracking)\b/i,
    "Delivery tracking",
  ],
  [
    /\b(?:brows(?:e|ing) restaurants?|restaurant (?:discovery|browsing|listing))\b/i,
    "Restaurant browsing",
  ],
  [/\b(?:order food|food ordering|order placement)\b/i, "Food ordering"],
  [
    /\b(?:online payment|online checkout|payments? online)\b/i,
    "Online payments",
  ],
  [
    /\b(?:ease of use|usability|user friendliness|visual design)\b/i,
    "Visual style",
  ],
  [
    /\b(?:application |app )?(?:performance|response speed)\b/i,
    "Performance target",
  ],
  [/\b(?:ios|android|mobile platform|cross.platform)\b/i, "Mobile platforms"],
];
export function featureTitle(title: string) {
  const normalized = title.trim().toLowerCase();
  return (
    rules.find(([name]) => name.toLowerCase() === normalized)?.[0] ||
    aliases.find(([re]) => re.test(normalized))?.[1] ||
    rules.find(([, re]) => re.test(normalized))?.[0] ||
    normalized
  );
}
export function checkClaim(
  source: string,
  c: Candidate,
  id: string,
  selectedAt?: number,
) {
  const pos = !c.quote
    ? -1
    : selectedAt !== undefined &&
        selectedAt >= 0 &&
        source.startsWith(c.quote, selectedAt)
      ? selectedAt
      : source.indexOf(c.quote);
  const i = make(c, pos, id);
  if (c.kind === "Gap") {
    if (pos < 0) i.quote = "";
    return i;
  }
  if (pos < 0)
    return {
      ...i,
      quote: "",
      kind: "Unsupported" as Kind,
      question: "What evidence confirms “" + c.title + "”?",
    };
  const context = passage(source, i);
  const segment = segments(source).find(
    (x) => x.at <= pos && pos < x.at + x.s.length,
  );
  const clause = segment?.s === context ? pos - segment.at : 0;
  const rule = rules.find(([t]) => t === featureTitle(c.title));
  const match = rule?.[1].exec(c.quote);
  const neg =
    polarity(
      context,
      clause + (match?.index ?? 0),
      match?.[0].length ?? c.quote.length,
    ) ||
    (!match && negative.test(c.quote));
  const ignored = new Set([
    "the",
    "app",
    "client",
    "should",
    "would",
    "want",
    "users",
    "need",
    "customers",
    "support",
    "must",
    "with",
    "their",
    "have",
    "this",
    "that",
    "user",
    "online",
  ]);
  const words = (s: string) =>
    s
      .toLowerCase()
      .match(/[\p{L}\p{N}]{3,}/gu)
      ?.filter((x) => !ignored.has(x))
      .map((x) => x.replace(/(?:ing|s)$/, "")) || [];
  const claims = words(c.title);
  const unrelated = rule
    ? !rule[1].test(c.quote)
    : claims.length > 0 && !claims.some((x) => words(c.quote).includes(x));
  const specifics = (text: string) =>
    text
      .toLowerCase()
      .match(
        /\b(?:stripe|razorpay|paypal|blockchain|firebase|twilio|aws|android|ios|gps|upi|oauth|sms)\b|\d+(?:\.\d+)?%?/gi,
      ) ?? [];
  const evidence = new Set(specifics(c.quote));
  if (
    unrelated ||
    specifics(c.title).some((token) => !evidence.has(token)) ||
    ((c.kind === "Supported" || c.kind === "Excluded") &&
      neg !== (c.kind === "Excluded"))
  ) {
    i.kind = "Unsupported";
    i.question =
      "The source may contradict this claim. What should the brief say?";
  }
  return i;
}
export function analyze(source: string, extra: Candidate[] = []) {
  const items: Item[] = [];
  const parts = segments(source);
  const hit = new Set<number>();
  function add(c: Candidate, pos = -1) {
    const i = make(c, pos, "r" + items.length);
    items.push(i);
    return i;
  }
  for (const [label, re, risk, prompt] of rules) {
    const seen: {
      s: string;
      at: number;
      quote: string;
      pos: number;
      neg: boolean;
    }[] = [];
    for (const { s, at } of parts) {
      for (const m of s.matchAll(new RegExp(re.source, "ig"))) {
        if (
          label === "Home delivery" &&
          (/cash on $/i.test(s.slice(0, m.index)) ||
            /^(?:delivery (?:date|deadline|timeframe|timeline|schedule|within|in \d+)|deliver (?:the )?(?:project|app|website|within|by|in ))/i.test(
              s.slice(m.index),
            ))
        )
          continue;
        if (label === "Ticketing" && /scan $/i.test(s.slice(0, m.index)))
          continue;
        hit.add(at);
        seen.push({
          s,
          at,
          quote: m[0],
          pos: at + m.index!,
          neg: polarity(s, m.index!, m[0].length),
        });
      }
    }
    if (!seen.length) continue;
    const first = seen[0];
    const other = seen.find((x) => x.neg !== first.neg);
    const split = /[,;]|\b(?:and|but|also|however)\b/i;
    const offset = first.pos - first.at;
    const local =
      first.s.slice(0, offset).split(split).pop()! +
      first.quote +
      first.s.slice(offset + first.quote.length).split(split)[0];
    const conditional =
      first.s.endsWith("?") || tentative.test(local) || !!prompt;
    const kind = other
      ? "Conflict"
      : first.neg
        ? "Excluded"
        : conditional
          ? "Ambiguous"
          : "Supported";
    const question = other
      ? "The messages disagree. What is the final decision on " +
        label.toLowerCase() +
        "?"
      : kind === "Ambiguous"
        ? prompt ||
          "What exactly should " +
            label.toLowerCase() +
            " include for this release?"
        : "";
    const i = add(
      {
        title: label,
        kind,
        risk: other ? "High" : risk,
        question,
        quote: first.quote,
      },
      first.pos,
    );
    if (other) i.opposing = other.s;
    if (
      other &&
      label === "Online payments" &&
      /initially|phase (?:one|1)|first release|launch/i.test(other.s)
    ) {
      i.question =
        "Should online payments be deferred until after launch? How will customers pay in the first release?";
    }
  }
  function gap(
    title: string,
    question: string,
    quote: string,
    risk: Risk = "High",
  ) {
    add(
      { kind: "Gap", title, question, risk, quote },
      quote ? source.indexOf(quote) : -1,
    );
  }
  const delivery = items.find(
    (i) => i.title === "Home delivery" && i.kind === "Supported",
  );
  const pickupOnly = parts.find(({ s }) =>
    /\bpick[ -]?up only\b|\bonly pick[ -]?up\b/i.test(s),
  );
  if (delivery && pickupOnly) {
    delivery.kind = "Conflict";
    delivery.opposing = pickupOnly.s;
    delivery.question =
      "Is delivery included in this release, or is it pickup only?";
  }
  const has = (t: string) =>
    items.find((i) => i.title === t && i.kind !== "Excluded");
  const order = source.match(
    /\b(?:ordering (?:app|system|website)|food orders?|orders?|café|cafe|restaurant)\b/i,
  );
  if (
    order &&
    !/\b(?:pick[ -]?up|takeaway|dine[ -]?in|delivery|deliver|shipping|collection)\b/i.test(
      source,
    )
  )
    gap(
      "Order fulfillment",
      "Should customers pick up orders, request delivery, or have both options?",
      order[0],
    );
  if (
    has("Online payments")?.kind === "Supported" &&
    !/stripe|paypal|razorpay|provider|gateway|upi|cash only/i.test(source)
  )
    gap(
      "Payment provider",
      "Which payment provider and methods should checkout support?",
      has("Online payments")!.quote,
    );
  if (
    has("Online payments")?.kind === "Supported" &&
    !/refund|cancell?ation/i.test(source)
  )
    gap(
      "Refund policy",
      "Can customers cancel a paid order, and who can issue a refund?",
      has("Online payments")!.quote,
      "Medium",
    );
  if (
    has("Appointment booking") &&
    !/availability|time slots?|double.book/i.test(source)
  )
    gap(
      "Appointment availability",
      "Who sets availability, and how should overlapping bookings be handled?",
      has("Appointment booking")!.quote,
    );
  if (
    has("Event registration") &&
    !/capacity|limit|maximum|waitlist/i.test(source)
  )
    gap(
      "Registration capacity",
      "Is there a limit per event? What happens when it fills up?",
      has("Event registration")!.quote,
    );
  const roles = source.match(
    /\b(?:admin|staff|organizers?|patients?|doctors?|dashboard|managers?|employees?|accounts?)\b/i,
  );
  if (roles && !/permissions?|roles?|access control/i.test(source))
    gap(
      "Access permissions",
      "Which roles can view or change each type of record?",
      roles[0],
    );
  if (has("Shopping cart") && !/checkout|pay|delivery/i.test(source))
    gap(
      "Checkout process",
      "How should customers place and pay for orders?",
      has("Shopping cart")!.quote,
    );
  if (has("File uploads") && !/file types?|formats?|size limit/i.test(source))
    gap(
      "Upload restrictions",
      "Which file types and sizes should be allowed, and who can access them?",
      has("File uploads")!.quote,
    );
  if (
    has("Delivery tracking") &&
    !/delivery (?:partners?|agents?)|drivers?|couriers?/i.test(source)
  )
    gap(
      "Delivery operations",
      "Who assigns drivers and supplies live delivery updates?",
      has("Delivery tracking")!.quote,
    );
  for (const c of extra) {
    const i = checkClaim(source, c, "a" + items.length);
    // Merge only when the evidence overlaps and the feature itself matches.
    // Keep conflicts and uncertainties even when a model emits one side.
    const canonical = featureTitle(c.title);
    const existing = items.find(
      (j) =>
        j.title === canonical &&
        j.kind !== "Gap" &&
        j.quote &&
        i.quote &&
        (i.quote.includes(j.quote) ||
          j.quote.includes(i.quote) ||
          j.opposing?.includes(i.quote)),
    );
    if (existing && i.kind !== "Unsupported" && i.kind !== "Gap") {
      existing.gemini = true;
      if (
        i.kind === "Ambiguous" &&
        existing.kind === "Supported" &&
        i.question
      ) {
        existing.kind = "Ambiguous";
        existing.question = i.question;
      }
      continue;
    }
    const same = items.find(
      (j) =>
        j.title.toLowerCase() === i.title.toLowerCase() ||
        (i.kind === j.kind &&
          supported(i) &&
          i.quote &&
          i.quote === j.quote &&
          featureTitle(i.title) === featureTitle(j.title)),
    );
    if (same) {
      if (
        same.kind === i.kind &&
        (i.kind === "Gap" ||
          (i.quote &&
            same.quote &&
            (i.quote.includes(same.quote) || same.quote.includes(i.quote))))
      ) {
        same.gemini = true;
        if (!supported(same) && i.question && same.kind !== "Conflict")
          same.question = i.question;
      }
      continue;
    }
    i.gemini = true;
    if (i.pos >= 0 && supported(i)) {
      const seg = parts.find((x) => x.at <= i.pos && x.at + x.s.length > i.pos);
      if (seg) hit.add(seg.at);
    }
    if (!supported(i) && !i.question)
      i.question = "What decision should be recorded for " + i.title + "?";
    items.push(i);
  }
  for (const { s, at } of parts) {
    if (items.length >= 90) break;
    if (
      hit.has(at) ||
      /^(?:(?:our|the|project) )?(?:budget|deadline|timeline)\b/i.test(s) ||
      s.length < 4 ||
      (/^(hi|hello|thanks?|regards|dear|hey)\b/i.test(s) && s.length < 24)
    )
      continue;
    if (
      items.length &&
      /\b(?:need|build|looking|want)\b.*\b(?:app|portal|website|platform|system|store)\b/i.test(
        s,
      ) &&
      !/\b(?:with|that|where|which)\b/i.test(s)
    )
      continue;
    if (
      !/need|please|should|must|would|want|could|require|can |allow|enable|provide|create|build|manage|support|include|add |let |able to|^[-*•]|not |no |\?/i.test(
        s,
      ) &&
      items.length
    )
      continue;
    const unclear =
      tentative.test(s) ||
      s.endsWith("?") ||
      !/\b(?:must|need|should|want|allow|require|include|enable|can|build|create|add)\b/i.test(
        s,
      );
    const kind = negative.test(s)
      ? "Excluded"
      : unclear
        ? "Ambiguous"
        : "Supported";
    add(
      {
        title: s.replace(/^[-*•\s]+/, "").slice(0, 108) || "Review request",
        quote: s,
        kind,
        risk: "Medium",
        question:
          kind === "Ambiguous"
            ? "What behavior and acceptance criteria should we agree on for “" +
              s.slice(0, 110) +
              "”?"
            : "",
      },
      at,
    );
  }
  if (!items.length)
    gap(
      "Project scope",
      "What is the main outcome and who will use the product?",
      "",
    );
  return items;
}
export function sample(): Project {
  const items = analyze(cafe);
  for (const i of items)
    if (supported(i) && i.title !== "Online payments") i.verified = true;
  return {
    name: examples[0][0],
    source: cafe,
    filename: "Client message",
    id: "00000000-0000-4000-8000-000000000001",
    demo: true,
    ai: false,
    version: 1,
    items,
  };
}
export function score(all: Item[]) {
  const items = all.filter((i) => !i.dismissed);
  const req = items.filter((i) => supported(i) || i.kind === "Unsupported");
  const critical = items.filter(
    (i) => i.kind === "Conflict" || (i.kind === "Gap" && i.risk === "High"),
  );
  const unclear = items.filter((i) => i.kind === "Ambiguous");
  const measures: [string, number, Item[], (i: Item) => boolean][] = [
    ["Requirement coverage", 30, req, resolved],
    ["Critical gaps", 35, critical, resolved],
    ["Ambiguities", 20, unclear, resolved],
    ["Client confirmation", 15, items, (i) => i.approved && resolved(i)],
  ];
  const rows = measures.map(([label, weight, set, fn]) => ({
    label,
    weight,
    total: set.length,
    done: set.filter(fn).length,
  }));
  const total = rows.reduce((n, r) => n + (r.total ? r.weight : 0), 0);
  const value = total
    ? Math.round(
        (rows.reduce(
          (n, r) => n + (r.total ? (r.weight * r.done) / r.total : 0),
          0,
        ) *
          100) /
          total,
      )
    : null;
  return {
    value,
    rows,
    blockers: items.filter(blocked),
    ready: !!items.length && items.every((i) => resolved(i) && i.approved),
  };
}
export function questions(items: Item[]) {
  return items
    .filter((i) => !i.dismissed && !supported(i))
    .sort(
      (a, b) =>
        Number(resolved(a)) - Number(resolved(b)) ||
        levels.indexOf(a.risk) - levels.indexOf(b.risk),
    );
}
