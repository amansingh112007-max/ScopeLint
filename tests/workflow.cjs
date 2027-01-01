const { JSDOM } = require("jsdom");
const assert = require("node:assert/strict");
const dom = new JSDOM('<div id="root"></div>', { url: "https://test.invalid" });
const w = dom.window;
Object.assign(global, {
  window: w,
  document: w.document,
  HTMLElement: w.HTMLElement,
  sessionStorage: w.sessionStorage,
  fetch: async () => Response.json({ ai: false }),
});
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
w.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const React = require("react");
const { createRoot } = require("react-dom/client");
const App = require("../app/page.tsx").default;
const tick = () => new Promise((res) => setTimeout(res, 40));
const click = async (str) => {
  const btn = [...document.querySelectorAll("button")].find(
    (e) => e.textContent.trim() === str || e.getAttribute("aria-label") === str,
  );
  if (!btn)
    throw Error(
      "Button missing " + str + " " + document.body.textContent.slice(-500),
    );
  btn.click();
  await tick();
};
async function enter(sel, str) {
  const el = document.querySelector(sel);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(
    el,
    str,
  );
  el.dispatchEvent(new w.Event("input", { bubbles: true }));
  await tick();
}

const key = "fake-gemini-key-for-stub-test";
const calls = [];
const project = "Customers can pay online and earn reward points.";
const apiRoutes = require("../worker/api.ts");
const db = new (require("node:sqlite").DatabaseSync)(":memory:");
db.exec(
  require("fs").readFileSync("drizzle/0000_smart_agent_zero.sql", "utf-8"),
);
const DB = {
  prepare(sql) {
    let stmt = db.prepare(sql);
    return {
      bind(...args) {
        return {
          first(col) {
            return stmt.get(...args)?.[col];
          },
          all() {
            return { results: stmt.all(...args) };
          },
          run() {
            return { meta: stmt.run(...args) };
          },
        };
      },
    };
  },
};
let fail = false,
  markdown = "";
global.fetch = async (url, options) => {
  if (url.startsWith("/api/")) {
    const req = new Request("https://test.invalid" + url, {
      ...options,
      headers: {
        ...options.headers,
        "oai-authenticated-user-id": "reviewer",
        origin: "https://test.invalid",
      },
    });
    return apiRoutes.api(req, { DB });
  }
  assert.ok(url.startsWith("https://generativelanguage.googleapis.com/"));
  calls.push(JSON.parse(options.body).contents[0].parts[0].text);
  assert.equal(options.headers["x-goog-api-key"], key);
  if (fail) return Response.json({}, { status: 429 });
  const a = {
    title: "Online payments",
    kind: "Supported",
    quote: "pay online",
    risk: "High",
    question: "",
  };
  const noDelivery = {
    ...a,
    kind: "Excluded",
    title: "Home delivery",
    quote: "We do not offer home delivery.",
  };
  const b = { ...a, title: "Reward points", quote: "earn reward points" };
  return Response.json({
    modelVersion: "gemini-test",
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify(
                calls.length === 1
                  ? [a]
                  : calls.at(-1).includes("We do not offer home delivery.")
                    ? [a, noDelivery]
                    : [a, b],
              ),
            },
          ],
        },
      },
    ],
  });
};
Object.defineProperty(navigator, "clipboard", {
  value: {
    writeText: (s) => {
      markdown = s;
    },
  },
});
async function test() {
  const root = createRoot(document.getElementById("root"));
  root.render(React.createElement(App));
  await tick();
  await tick();
  assert.equal(document.querySelectorAll(".workflow li").length, 3);
  assert.equal(document.querySelectorAll(".showcase main button").length, 2);
  assert.ok(!document.querySelector(".signal, .playground, .constellation"));
  await click("Start Analysis");
  assert.ok(document.querySelector("dialog[open]"));
  const fileInput = document.querySelector("dialog input[type=file]");
  assert.equal(fileInput.accept, ".txt,.pdf");
  Object.defineProperty(fileInput, "files", {
    value: [new File([project], "sample.txt")],
  });
  fileInput.dispatchEvent(new w.Event("change", { bubbles: true }));
  await tick();
  assert.equal(document.querySelector("dialog textarea").value, project);
  await click("Analyze request");
  assert.equal(document.querySelector(".sourceScroll").textContent, project);
  await click("ScopeLint home");
  await click("Try Sample");
  assert.equal(w.location.hash, "#workspace");
  assert.deepEqual(
    [...document.querySelectorAll(".studio-nav nav button")].map((x) =>
      x.getAttribute("aria-label"),
    ),
    ["Analysis", "Clarification Questions", "Specification Preview"],
  );
  assert.equal(document.querySelector(".planning").open, false);
  assert.ok(!document.querySelector(".connect"));
  await click("Settings");
  await click("Keyboard shortcuts");
  assert.ok(document.querySelector("kbd"));
  await click("Close");
  await click("Focus mode");
  assert.equal(document.querySelectorAll(".finding").length, 1);
  await click("Next finding");
  assert.ok(
    document.querySelector(".selected").textContent.includes("Menu browsing"),
  );
  await click("Exit focus mode");
  await click("Hide highlights");
  assert.equal(document.querySelectorAll(".annotation").length, 0);
  const text = document.querySelector(".sourceScroll p").firstChild;
  const start = text.textContent.indexOf("ordering app");
  const r = document.createRange();
  r.setStart(text, start);
  r.setEnd(text, start + "ordering app".length);
  window.getSelection().removeAllRanges();
  window.getSelection().addRange(r);
  text.parentElement.dispatchEvent(
    new window.Event("pointerup", { bubbles: true }),
  );
  await tick();
  await click("Create finding from selection");
  assert.equal(document.querySelector("dialog textarea").value, "ordering app");
  await enter("dialog input", "Ordering app");
  await click("Add finding");
  assert.ok(
    document
      .querySelector(".selected .itemTitle")
      .textContent.includes("Ordering app"),
  );
  window.getSelection().removeAllRanges();
  await click("Undo last change");
  await click("Show highlights");
  await click("Clarification Questions");
  await click("Clear selection");
  document.querySelector(".question input").click();
  await tick();
  await click("Copy selected (1)");
  assert.ok(markdown.startsWith("1. ") && !markdown.includes("2. "));
  await click("Analysis");
  await click("Review Menu browsing");
  assert.equal(document.querySelector("mark").textContent, "browse the menu");
  await click("Unverify");
  await click("Undo last change");
  assert.equal(document.querySelector(".ring").textContent, "24%");
  await click("Review next blocker");
  assert.ok(
    document
      .querySelector(".selected")
      .textContent.includes("Order fulfillment"),
  );
  await click("Settings");
  await click("New project");
  await enter("dialog input", "Rewards app");
  await enter("dialog textarea", project);
  await click("Connect Gemini for AI review");
  await enter("input[type=password]", key);
  await click("Test connection");
  assert.ok(document.body.textContent.includes("Live test passed"));
  assert.equal(calls.length, 1);
  assert.ok(!calls[0].includes(project));
  await click("Review current request");
  assert.equal(document.querySelector("dialog textarea").value, project);
  await click("Analyze with Gemini");
  assert.equal(calls[1], project);
  assert.ok(
    document.querySelector("main").textContent.includes("Reward points"),
  );
  assert.ok(
    document
      .querySelector("main")
      .textContent.includes("Gemini + local analysis"),
  );
  assert.ok(!sessionStorage.getItem("scope-tab-v1").includes(key));
  await click("Review Reward points");
  await click("Verify");
  await click("Save project");
  document.querySelector("dialog .primary").click();
  await tick();
  assert.ok(document.querySelector(".save").textContent.includes("Saved"));
  assert.ok(!db.prepare("select body from projects").get().body.includes(key));
  await click("Export specification");
  await click("Copy Markdown");
  assert.ok(markdown.includes("### Reward points"));
  assert.ok(!markdown.includes(key));
  fail = true;
  await click("Settings");
  await click("New project");
  await click("Campus");
  await click("Analyze with Gemini");
  assert.ok(document.querySelector(".toast").textContent.includes("quota"));
  assert.ok(
    document.querySelector("main").textContent.includes("Local analysis"),
  );
  assert.match(
    document.querySelector(".fallbackMode").textContent,
    /Gemini fallback/,
  );
  await click("Settings");
  await click("Gemini connected");
  await click("Disconnect");
  await click("Settings");
  assert.equal(
    document.querySelector(".connect").textContent,
    "Connect Gemini",
  );
  await click("Close");
  await click("Settings");
  await click("New project");
  await click("Clinic");
  await click("Analyze request");
  assert.equal(calls.length, 3);
  assert.ok(document.querySelector("main").textContent.includes("Conflict"));
  await click("ScopeLint home");
  const count = calls.length;
  await click("Open workspace");
  await click("Settings");
  await click("Sample requests");
  document.querySelectorAll(".sampleChoice")[1].click();
  await tick();
  assert.match(document.querySelector(".findings").textContent, /Conflict/);
  await click("Edit");
  await enter("dialog textarea", project);
  await click("Analyze request");
  assert.ok(document.querySelectorAll(".finding").length);
  assert.equal(document.querySelector(".sourceScroll").textContent, project);
  assert.equal(calls.length, count);
  const editFinding = [
    ...document.querySelectorAll(".finding.selected button"),
  ].find((b) => b.textContent.trim() === "Edit");
  editFinding.click();
  await tick();
  const risk = document.querySelectorAll("dialog select")[1];
  assert.deepEqual(
    [...risk.options].map((o) => o.text),
    ["High", "Medium", "Low"],
  );
  const updatedRisk = risk.value === "High" ? "Medium" : "High";
  risk.value = updatedRisk;
  risk.dispatchEvent(new w.Event("change", { bubbles: true }));
  await tick();
  await enter('dialog input[maxlength="300"]', "Client requested review");
  await click("Save changes");
  assert.ok(
    document.querySelector(".selected .risk").textContent.includes(updatedRisk),
  );
  await click("Dismiss");
  assert.ok(!document.querySelector(".finding.selected"));
  await click("Undo last change");
  await click("Settings");
  await click("Privacy and security");
  assert.match(document.querySelector("dialog").textContent, /Local analysis/);
  await click("Close");
  await click("Specification Preview");
  assert.ok(document.querySelector("main .brief"));
  assert.equal(document.querySelector("main .briefPlanning").open, false);
  assert.ok(
    document.querySelector(".print .brief").textContent.includes("Feasibility"),
  );
  assert.ok(document.querySelector(".ring"));
  let download;
  w.HTMLAnchorElement.prototype.click = function () {
    download = this;
  };
  await click("Export specification");
  await click("Download Markdown");
  assert.match(download.download, /\.md$/);
  const doc = await require("node:buffer")
    .resolveObjectURL(download.href)
    .text();
  assert.match(doc, /^# /);
  assert.ok(doc.includes("Feasibility"));
  let printed = false;
  w.print = () => {
    printed = true;
  };
  await click("Export specification");
  await click("Print / Save as PDF");
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.ok(printed);
  root.unmount();
  assert.equal(w.location.hash, "#workspace");
  createRoot(document.getElementById("root")).render(React.createElement(App));
  await tick();
  await tick();
  assert.equal(document.querySelector(".sourceScroll").textContent, project);
  const savedRows = () =>
    db.prepare("select id,body from projects order by id").all();
  const originalRows = savedRows();
  const drafts = sessionStorage.getItem("scope-tab-v1");
  await click("ScopeLint home");
  w.location.hash = "gemini";
  await tick();
  assert.equal(w.location.hash, "#workspace");
  assert.ok(document.querySelector("input[type=password]"));
  assert.equal(calls.length, count);
  await enter("input[type=password]", key);
  await click("Run full test");
  assert.match(
    document.querySelector("dialog [role=alert]").textContent,
    /quota/,
  );
  assert.ok(!document.querySelector(".check-report"));
  fail = false;
  await click("Run full test");
  assert.match(
    document.querySelector("dialog").textContent,
    /Full test passed/,
  );
  assert.equal(document.querySelectorAll(".check-report li").length, 5);
  assert.deepEqual(savedRows(), originalRows);
  assert.deepEqual(
    JSON.parse(sessionStorage.getItem("scope-tab-v1")),
    JSON.parse(drafts),
  );
  await click("Disconnect");
  await click("Settings");
  await click("New project");
  await enter("dialog input", "Planning review");
  await enter(
    "dialog textarea",
    "No online payments. Budget ₹50,000 within two weeks.",
  );
  await click("Analyze request");
  document.querySelector(".planning summary").click();
  await tick();
  for (const [idx, value] of ["120", "40", "600"].entries())
    await enter(".planInputs label:nth-child(" + (idx + 1) + ") input", value);
  assert.match(
    document.querySelector(".planning").textContent,
    /Over budget by ₹22,000/,
  );
  await click("Edit request");
  await enter(
    "dialog textarea",
    "Customers can pay online. Add live chat. Budget ₹60,000 within three weeks.",
  );
  await click("Analyze request");
  assert.match(
    document.querySelector(".planning").textContent,
    /Reintroduced · Online payments/,
  );
  await click("Save project");
  document.querySelector("dialog .primary").click();
  await tick();
  const revised = db
    .prepare("SELECT body FROM projects")
    .all()
    .map((r) => JSON.parse(r.body))
    .find((p) => p.baseline);
  assert.equal(revised.baseline.version, 1);
  assert.equal(revised.estimates.hours, 120);
  await click("Export specification");
  await click("Copy Markdown");
  assert.match(markdown, /Scope changes since v1/);
  assert.match(markdown, /Added · Messaging/);
  await click("Settings");
  await click("Projects");
  const stored = [...document.querySelectorAll(".projectLine .choice")].find(
    (b) =>
      b.textContent.startsWith("Planning review") &&
      !b.textContent.includes("· v"),
  );
  assert.ok(stored);
  stored.click();
  await tick();
  assert.equal(document.querySelector(".planning").open, false);
  assert.equal(document.querySelector(".planInputs input").value, "120");
  await click("Clarification Questions");
  const previousScore = document.querySelector(".ring").textContent;
  await click("Record answer");
  await enter("dialog textarea", "Use the client's existing payment gateway.");
  await click("Save answer");
  await click("Record approval");
  await click("Client approved");
  assert.notEqual(document.querySelector(".ring").textContent, previousScore);
  await click("Specification Preview");
  assert.match(
    document.querySelector("main .brief").textContent,
    /existing payment gateway/,
  );
  await click("ScopeLint home");
  assert.equal(w.location.hash, "#overview");
  assert.ok(document.querySelector(".showcase"));
  console.log(
    "Full simulated user flow passed. React, Worker, SQLite, fake provider, local fallback, clipboard export and disconnect.",
  );
}
test()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
