import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  sample,
  score,
  analyze,
  checkClaim,
  questions,
  projectSchema,
  passage,
  examples,
  make,
} from "../lib/engine.ts";
import { markdown } from "../lib/brief.ts";
import { redact, readFile } from "../lib/file.ts";
import { api } from "../worker/api.ts";

const original =
  "Need a simple food ordering app for my cafe. People should pay online and I want to track orders easily.";
const check = [
  [original, "Online payments", "Supported"],
  [original, "Order tracking", "Ambiguous"],
  [original, "Order fulfillment", "Gap"],
  ["We do not need online payments.", "Online payments", "Excluded"],
  ["Online payments are not required.", "Online payments", "Excluded"],
  [
    "We don’t need online payments, but customers require accounts.",
    "Account access",
    "Supported",
  ],
  [
    "No delivery. Customers now want home delivery.",
    "Home delivery",
    "Conflict",
  ],
  ["Pickup only, no delivery.", "Home delivery", "Excluded"],
  ["Pickup only. We now want delivery.", "Home delivery", "Conflict"],
  [examples[1][1], "Online payments", "Conflict"],
  [examples[1][1], "Appointment availability", "Gap"],
  [examples[2][1], "Registration capacity", "Gap"],
  [examples[3][1], "Cash on delivery", "Supported"],
  ["Customers can upload documents.", "Upload restrictions", "Gap"],
  ["Use a modern design.", "Visual style", "Ambiguous"],
  [
    "Patients can book appointments online.",
    "Appointment booking",
    "Supported",
  ],
];
for (const [text, title, kind] of check)
  test(title + " " + kind + " " + text.slice(0, 16), () => {
    const findings = analyze(text);
    const i = findings.find((i) => i.title === title);
    assert.equal(i?.kind, kind);
    if (kind === "Conflict") assert.ok(i.opposing);
    for (const j of findings)
      if (j.quote) assert.ok(passage(text, j).includes(j.quote));
    const output = markdown({ ...sample(), source: text, items: findings });
    assert.ok(output.includes(title));
  });
const claim = (title, quote) => ({
  title,
  quote,
  kind: "Supported",
  risk: "High",
  question: "",
});
test("Missing evidence", () =>
  assert.equal(
    checkClaim(original, claim("Live map", "GPS map"), "1").kind,
    "Unsupported",
  ));
test("Unrelated evidence", () =>
  assert.equal(
    checkClaim(original, claim("Live map", "pay online"), "1").kind,
    "Unsupported",
  ));
test("Negated quote", () =>
  assert.equal(
    checkClaim(
      "No online payments.",
      claim("Online payments", "online payments"),
      "1",
    ).kind,
    "Unsupported",
  ));
test("Positive quote", () =>
  assert.equal(
    checkClaim(original, claim("Online payments", "pay online"), "1").kind,
    "Supported",
  ));
test("Questions ordered", () =>
  assert.equal(questions(analyze(original))[0].risk, "High"));
test("No coverage without user review", () =>
  assert.equal(score(analyze(original)).value, 0));
test("Unscored", () => assert.equal(score([]).value, null));
test("Sample and approval gate", () => {
  const p = sample();
  assert.equal(projectSchema.safeParse(p).success, true);
  assert.equal(score(p.items).blockers.length, 2);
  assert.equal(score(p.items).ready, false);
});
test("Reweight unavailable categories", () => {
  const req = make(claim("Pay online", "pay online"), 0, "a");
  req.verified = true;
  assert.equal(score([req]).value, 67);
  req.approved = true;
  assert.equal(score([req]).value, 100);
  assert.ok(score([req]).ready);
});
test("Dismissals omitted", () => {
  const p = sample();
  p.items[0].dismissed = true;
  assert.ok(!markdown(p).includes("### Online payments"));
});
test("Markdown escapes user tags", () => {
  const p = sample();
  p.name = "<b>Test</b>";
  assert.ok(!markdown(p).includes("<b>"));
});
test("Mask common data", () => {
  const x = redact("mail a@test.com or +91 9988776655 token=abc123");
  assert.equal(x, "mail [email] or [number] token: [hidden]");
});
test("TXT", async () =>
  assert.equal(await readFile(new File(["read me"], "scope.txt")), "read me"));
test("Reject wrong signature", async () =>
  assert.rejects(readFile(new File(["read me"], "scope.pdf"))));
test("Reject binary", async () =>
  assert.rejects(readFile(new File(["ab\0c"], "scope.txt"))));
test("Size cap", async () =>
  assert.rejects(readFile(new File(["x".repeat(3000001)], "scope.pdf"))));
test("Extension cap", async () =>
  assert.rejects(readFile(new File(["abc"], "scope.docx"))));
const database = new DatabaseSync(":memory:");
database.exec(readFileSync("./drizzle/0000_smart_agent_zero.sql", "utf8"));
const env = {
  DB: {
    prepare(sql) {
      const query = database.prepare(sql);
      return {
        bind(...args) {
          return {
            run() {
              return { meta: query.run(...args) };
            },
            all() {
              return { results: query.all(...args) };
            },
            first(col) {
              return query.get(...args)?.[col];
            },
          };
        },
      };
    },
  },
};
const base = "https://scope.example";
function request(path, owner, data, origin = base) {
  const headers = {
    "X-ScopeLint": "workspace",
    "Content-Type": "application/json",
    origin,
  };
  if (owner) headers["oai-authenticated-user-id"] = owner;
  return api(
    new Request(base + "/api/" + path, {
      headers,
      method: data ? "POST" : "GET",
      body: JSON.stringify(data),
    }),
    env,
  );
}
test("Private records and deletion", async () => {
  const p = sample();
  assert.equal((await request("projects", "a", p)).status, 200);
  assert.equal((await request("projects?id=" + p.id, "b")).status, 404);
  await request("remove", "b", { id: p.id });
  assert.equal(
    (await (await request("projects?id=" + p.id, "a")).json()).name,
    p.name,
  );
  await request("remove", "a", { id: p.id });
  assert.equal((await request("projects?id=" + p.id, "a")).status, 404);
});
test("Anonymous access denied", async () =>
  assert.equal((await request("projects", null)).status, 401));
test("Origin check", async () =>
  assert.equal(
    (await request("projects", "a", sample(), "https://else.example")).status,
    403,
  ));
test("Invalid input rejected", async () =>
  assert.equal((await request("projects", "a", { name: 123 })).status, 400));
test("Oversized JSON rejected", async () =>
  assert.equal(
    (await request("projects", "a", { data: "x".repeat(240001) })).status,
    400,
  ));
test("Reject inconsistent source position", async () => {
  const p = sample();
  p.items[0].pos = 0;
  assert.equal((await request("projects", "a", p)).status, 400);
});
test("AI opt-in required and quota enforced", async () => {
  env.GEMINI_API_KEY = "test-only";
  assert.equal(
    (await request("analyze", "a", { source: original })).status,
    400,
  );
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify([
                    claim("Online payments", "pay online"),
                  ]),
                },
              ],
            },
          },
        ],
      });
    for (let i = 0; i < 20; i++)
      assert.equal(
        (await request("analyze", "a", { source: original, consent: true }))
          .status,
        200,
      );
    assert.equal(
      (await request("analyze", "a", { source: original, consent: true }))
        .status,
      429,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

const fakeKey = "mock-tab-value-no-real-credentials";
const payload = { sessionKey: fakeKey, consent: true };
const probeData = [
  {
    kind: "Supported",
    risk: "High",
    quote: "pay online",
    title: "Online payments",
    question: "",
  },
];
function gemReply(text, finishReason = "STOP") {
  return Response.json({
    modelVersion: "gemini-test",
    candidates: [
      {
        finishReason,
        content: { parts: [{ thought: true, text: "internal" }, { text }] },
      },
    ],
  });
}
async function stubGem(fn, run) {
  const save = globalThis.fetch;
  delete env.GEMINI_API_KEY;
  try {
    globalThis.fetch = fn;
    await run();
  } finally {
    globalThis.fetch = save;
  }
}
test("Tab key connection only uses fixed sample, no project text or key echo", async () => {
  await stubGem(
    async (url, opts) => {
      assert.equal(
        url,
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      );
      assert.equal(opts.headers["x-goog-api-key"], fakeKey);
      assert.ok(
        !opts.body.includes("private@example.org") &&
          !opts.body.includes(fakeKey),
      );
      assert.equal(
        JSON.parse(opts.body).contents[0].parts[0].text,
        "Customers must pay online. We do not offer home delivery.",
      );
      return gemReply(JSON.stringify(probeData));
    },
    async () => {
      const r = await request("gemini-test", "reviewer", {
        ...payload,
        source: "private@example.org",
      });
      assert.equal(r.status, 200);
      assert.deepEqual(await r.json(), {
        model: "gemini-test",
        quote: "pay online",
        count: 1,
      });
    },
  );
});
test("No key, no connection", async () => {
  assert.equal(
    (await request("gemini-test", "reviewer", { consent: true })).status,
    400,
  );
});
test("Probe needs consent", async () => {
  assert.equal(
    (await request("gemini-test", "reviewer", { sessionKey: fakeKey })).status,
    400,
  );
});
test("Cross-origin probe rejected", async () => {
  assert.equal(
    (await request("gemini-test", "reviewer", payload, "https://other.example"))
      .status,
    403,
  );
});
test("Key never included in project serialization", async () => {
  const p = { ...sample(), sessionKey: fakeKey };
  await request("projects", "reviewer", p);
  const response = await request("projects?id=" + p.id, "reviewer");
  assert.equal(response.status, 200);
  assert.ok(!(await response.text()).includes(fakeKey));
});
for (const [code, reply] of [
  [
    "access",
    () =>
      Response.json({ error: "upstream secret " + fakeKey }, { status: 403 }),
  ],
  ["quota", () => Response.json({}, { status: 429 })],
  [
    "key",
    () =>
      Response.json(
        { error: { message: "Invalid API key " + fakeKey } },
        { status: 400 },
      ),
  ],
  ["model", () => Response.json({}, { status: 404 })],
  [
    "upstream",
    () => {
      throw Error("no route");
    },
  ],
  [
    "timeout",
    () => {
      throw new DOMException("timeout", "TimeoutError");
    },
  ],
  ["incomplete", () => gemReply("[]", "MAX_TOKENS")],
  ["format", () => gemReply("invalid JSON")],
  ["format", () => gemReply(JSON.stringify([{ title: "missing fields" }]))],
  [
    "format",
    () => gemReply(JSON.stringify([{ ...probeData[0], title: fakeKey }])),
  ],
  ["evidence", () => gemReply("[]")],
  [
    "evidence",
    () =>
      gemReply(
        JSON.stringify([{ ...probeData[0], quote: "we pay online now" }]),
      ),
  ],
])
  test("Provider response handling: " + code, async () => {
    await stubGem(reply, async () => {
      const r = await request("gemini-test", "test-" + code, payload);
      assert.equal(r.ok, false);
      const meta = await r.json();
      assert.equal(meta.code, code);
      assert.ok(!JSON.stringify(meta).includes(fakeKey));
    });
  });
test("Merged AI results require human review, and invented features are flagged", async () => {
  const rows = [
    ...probeData,
    { ...probeData[0], title: "Live map", quote: "show drivers on a map" },
    {
      ...probeData[0],
      title: "Reward points",
      quote: "earn reward points",
      verified: true,
    },
  ];
  await stubGem(
    () => gemReply(JSON.stringify(rows)),
    async () => {
      const source = "Customers should pay online and earn reward points.";
      const r = await request("analyze", "fresh-account", {
        ...payload,
        source,
      });
      assert.equal(r.status, 200);
      const items = analyze(source, await r.json());
      assert.ok(items.find((i) => i.title === "Online payments").gemini);
      assert.equal(
        items.filter((i) => i.title === "Online payments").length,
        1,
      );
      assert.ok(items.every((i) => !i.verified && !i.approved));
      assert.equal(
        items.find((i) => i.title === "Live map").kind,
        "Unsupported",
      );
      const reward = items.find((i) => i.title === "Reward points");
      assert.ok(
        reward.gemini &&
          reward.kind === "Supported" &&
          reward.pos === source.indexOf(reward.quote),
      );
    },
  );
});
test("Selected occurrence keeps the polarity of a repeated quote", () => {
  const source = "We need online payments. We do not need online payments.";
  const second = source.lastIndexOf("online payments");
  const item = checkClaim(
    source,
    claim("Online payments", "online payments"),
    "new",
    second,
  );
  assert.equal(item.pos, second);
  assert.equal(item.kind, "Unsupported");
  assert.equal(passage(source, item), "We do not need online payments.");
});

// Use isolated storage and the production request handler. Only explicit
// opt-in may make a billable request. No provider stubs in the live case.
import { testReview, testSource } from "../lib/live.ts";
const positive = { ...probeData[0], quote: "Customers must pay online." };
const negative = {
  ...positive,
  kind: "Excluded",
  title: "Home delivery",
  quote: "We do not offer home delivery.",
};
async function throughWorker(provider, run, intercept) {
  const saved = globalThis.fetch;
  const owner = crypto.randomUUID();
  const route = (path, body) => request(path, owner, body);
  globalThis.fetch = async (url, opts) => {
    if (!url.startsWith("/api/")) {
      assert.equal(new URL(url).hostname, "generativelanguage.googleapis.com");
      assert.equal(JSON.parse(opts.body).contents[0].parts[0].text, testSource);
      return provider(url, opts);
    }
    const path = url.slice(5);
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    if (path !== "analyze") assert.equal(body?.sessionKey, undefined);
    return intercept?.(path, body) ?? route(path, body);
  };
  try {
    await run();
  } finally {
    globalThis.fetch = saved;
    assert.equal(
      database
        .prepare("select count(*) as n from projects where owner=?")
        .get(owner).n,
      0,
    );
  }
}
const fixture = () => gemReply(JSON.stringify([positive, negative]));
test("Full review uses the real routes, records a decision and cleans up", async () => {
  const stages = [];
  await throughWorker(fixture, async () => {
    const result = await testReview(fakeKey, (s) => stages.push(s));
    assert.equal(result.model, "gemini-test");
    assert.equal(result.report.length, 5);
    assert.equal(result.quote, positive.quote);
    assert.equal(stages.length, 5);
    assert.ok(!JSON.stringify(result).includes(fakeKey));
  });
});
test("Full review uses configured server key without passing it to client", async () => {
  env.GEMINI_API_KEY = fakeKey;
  try {
    await throughWorker(
      (url, opts) => {
        assert.equal(opts.headers["x-goog-api-key"], fakeKey);
        return fixture();
      },
      async () => {
        const result = await testReview(undefined, () => {});
        assert.equal(result.count, 2);
      },
    );
  } finally {
    delete env.GEMINI_API_KEY;
  }
});
for (const [label, provider, pattern] of [
  ["no requirements", () => gemReply("[]"), /no findings/],
  [
    "missing exclusion",
    () => gemReply(JSON.stringify([positive])),
    /did not correctly quote/,
  ],
  [
    "misread exclusion",
    () =>
      gemReply(JSON.stringify([positive, { ...negative, kind: "Supported" }])),
    /did not correctly quote/,
  ],
  ["quota", () => Response.json({}, { status: 429 }), /quota/],
  ["invalid key", () => Response.json({}, { status: 403 }), /denied access/],
]) {
  test("No local pass on " + label, () =>
    throughWorker(provider, () =>
      assert.rejects(
        testReview(fakeKey, () => {}),
        pattern,
      ),
    ),
  );
}
test("Failed read-back still removes the temporary project", () =>
  throughWorker(
    fixture,
    () =>
      assert.rejects(
        testReview(fakeKey, () => {}),
        /Service unavailable/,
      ),
    (path) =>
      path.startsWith("projects?id=")
        ? Response.json({}, { status: 503 })
        : undefined,
  ));
test("Escaped key in provider content is rejected", async () => {
  const raw = JSON.stringify([{ ...positive, title: fakeKey }]).replace(
    "mock",
    "\\u006dock",
  );
  await throughWorker(
    () => gemReply(raw),
    () =>
      assert.rejects(
        testReview(fakeKey, () => {}),
        /unreadable/,
      ),
  );
});
test(
  "Live Gemini via Worker with synthetic request",
  {
    skip:
      process.env.SCOPELINT_LIVE !== "1"
        ? "Requires explicit live mode and a Gemini key"
        : false,
  },
  async () => {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key)
      throw Error("GEMINI_API_KEY is missing. No Google request was sent.");
    env.GEMINI_API_KEY = key;
    if (process.env.GEMINI_MODEL) env.GEMINI_MODEL = process.env.GEMINI_MODEL;
    try {
      await throughWorker(globalThis.fetch, async () => {
        const proof = await testReview(undefined, (stage) =>
          console.log(stage),
        );
        console.log(proof.model, proof.report);
      });
    } finally {
      delete env.GEMINI_API_KEY;
      delete env.GEMINI_MODEL;
    }
  },
);

test("Direct review does not send personal key or sample text to the quota route", async () => {
  const paths = [];
  await throughWorker(
    (url, opts) => {
      assert.equal(opts.headers["x-goog-api-key"], fakeKey);
      assert.equal(opts.redirect, "error");
      assert.equal(opts.credentials, "omit");
      assert.ok(!url.includes(fakeKey));
      return fixture();
    },
    async () => {
      const result = await testReview(fakeKey, () => {}, true);
      assert.equal(result.report.length, 5);
    },
    (path, body) => {
      paths.push(path);
      if (path === "gemini-direct") assert.deepEqual(body, { consent: true });
      assert.ok(!JSON.stringify(body || {}).includes(fakeKey));
    },
  );
  assert.equal(paths[0], "gemini-direct");
  assert.ok(!paths.includes("analyze"));
});
test("Direct route requires consent, identity and a key-free body", async () => {
  for (const b of [
    {},
    { consent: false },
    payload,
    { consent: true, source: testSource },
  ]) {
    assert.equal((await request("gemini-direct", "user", b)).status, 400);
  }
  assert.equal(
    (await request("gemini-direct", "", { consent: true })).status,
    401,
  );
});
test("Direct calls and proxy calls share the limit", async () => {
  const user = crypto.randomUUID();
  for (let i = 0; i < 20; i++)
    assert.equal(
      (await request("gemini-direct", user, { consent: true })).status,
      200,
    );
  assert.equal((await request("gemini-test", user, payload)).status, 429);
});
for (const [label, provider, direct, expected] of [
  ["Google overloaded", () => Response.json({}, { status: 503 }), true, /503/],
  [
    "Server unreachable",
    () => {
      throw Error("failure");
    },
    false,
    /server could not connect/,
  ],
  [
    "Browser unreachable",
    () => {
      throw Error("failure");
    },
    true,
    /browser couldn’t connect/,
  ],
  [
    "Google timeout",
    () => Response.json({}, { status: 504 }),
    true,
    /HTTP 504/,
  ],
  [
    "Unexpected HTTP status",
    () => Response.json({}, { status: 502 }),
    false,
    /HTTP 502/,
  ],
]) {
  test(
    label + " shows specific guidance without automatic retries",
    async () => {
      let count = 0;
      await throughWorker(
        () => {
          count++;
          return provider();
        },
        () =>
          assert.rejects(
            testReview(fakeKey, () => {}, direct),
            expected,
          ),
      );
      assert.equal(count, 1);
    },
  );
}

test("A slow Google response can outlast the old 24-second abort window", async () => {
  const timeout = AbortSignal.timeout;
  const clock = Date.now;
  const observed = [];
  let now = clock();
  AbortSignal.timeout = (ms) => {
    const controller = new AbortController();
    observed.push({ at: now + ms, ms, controller });
    return controller.signal;
  };
  Date.now = () => now;
  try {
    await throughWorker(
      (_url, opts) => {
        now += 35000;
        for (const item of observed)
          if (item.at <= now)
            item.controller.abort(new DOMException("deadline", "TimeoutError"));
        assert.ok(!opts.signal.aborted);
        const request = JSON.parse(opts.body);
        assert.equal(
          request.generationConfig.thinkingConfig.thinkingLevel,
          "MINIMAL",
        );
        assert.equal(request.generationConfig.maxOutputTokens, 1500);
        return fixture();
      },
      async () => {
        const stages = [];
        const proof = await testReview(fakeKey, (s) => stages.push(s), true);
        assert.equal(proof.report.length, 5);
        assert.match(stages[0], /session and quota/);
        assert.match(stages[1], /gemini-3.5-flash-lite/);
        assert.match(stages[1], /90s/);
        assert.deepEqual(
          observed.slice(0, 2).map((x) => x.ms),
          [28000, 90000],
        );
      },
    );
  } finally {
    AbortSignal.timeout = timeout;
    Date.now = clock;
  }
});
test("Proxy gives Google 75 seconds within a 90-second browser deadline", async () => {
  const timeout = AbortSignal.timeout;
  const observed = [];
  AbortSignal.timeout = (ms) => {
    observed.push(ms);
    return timeout(ms);
  };
  try {
    await throughWorker(fixture, async () => {
      assert.equal((await testReview(fakeKey, () => {})).report.length, 5);
      assert.deepEqual(observed.slice(0, 2), [90000, 75000]);
    });
  } finally {
    AbortSignal.timeout = timeout;
  }
});
test("Local Google deadline reports limit and distinguishes successful scope reservation", async () => {
  await throughWorker(
    () => {
      throw new DOMException("abort", "TimeoutError");
    },
    async () => {
      await assert.rejects(
        testReview(fakeKey, () => {}, true),
        /stopped waiting for Google after 90 seconds \(gemini-3.5-flash-lite\)/,
      );
    },
  );
});
test("Quota service timeout does not call Google or suggest a shorter request", async () => {
  let calls = 0;
  await throughWorker(
    () => {
      calls++;
      return fixture();
    },
    () =>
      assert.rejects(
        testReview(fakeKey, () => {}, true),
        /session and quota check timed out.*Google has not been called/,
      ),
    (path) => {
      if (path === "gemini-direct")
        throw new DOMException("timeout", "TimeoutError");
    },
  );
  assert.equal(calls, 0);
});
