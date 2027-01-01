# ScopeLint · Round 2

ScopeLint turns client requests into an editable specification. **Start Analysis** opens the text and file input. **Try Sample** opens the editable café project with four example verifications. **Open workspace** resumes the current draft.

## Two-minute demo

1. Choose **Start Analysis**, select **Clinic** and click **Analyze request**. This uses local English rules. To use Google instead, connect Gemini first and opt in on the input form.
2. In **Analysis**, open **Online payments**. Compare the two passages and click a highlighted phrase to jump to its finding. Use **Verify** for supported requirements. Dismissed findings can be restored through the filter.
3. In **Clarification Questions**, select questions to copy for the client. For the demo, record a sample payment decision. Record approval only when the client has confirmed it.
4. Click **Spec readiness** for a breakdown and remaining blockers. Open **Specification Preview** to check unresolved decisions, then **Export specification** to download Markdown or print to PDF.
5. **Save** stores a copy. **Settings** contains projects, sample requests, keyboard shortcuts, Gemini configuration and privacy controls. Saved projects reopen as working copies. Use the ScopeLint logo to go home.

The workspace labels a successful Gemini review, local-only analysis and automatic fallback separately. Earlier drafts without fallback metadata retain their original analysis label.

## Local setup

Use Node 24 and npm. The project uses a Next.js-compatible React/TypeScript app through Vinext, a Worker API and a D1 SQLite database. These replace the proposed Python and Supabase services for the hosted prototype. The UI uses custom CSS. No external model key is required for local extraction.

From the extracted directory run these commands in order. Run the migration once per fresh local database.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_smart_agent_zero.sql
npm run dev
```

Open the local address printed by the dev server. Local development emulates an account for testing. Keep it on loopback. A standalone production deployment requires a trusted identity gateway that strips untrusted identity headers and sets the authenticated account ID. The private hosted version uses the platform gateway.

Run `npm test` for extraction, evidence, export, redaction, file validation and API tests. Run `npx tsc --noEmit` for type checks. Tests use an in-memory SQLite adapter and a mock Gemini response.

## Gemini review

1. Choose **Settings → Connect Gemini** or use the connection link on the request form. If the server has no key, paste a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) into the password field in ScopeLint. Do not share it in a client brief, source code or chat.
2. Choose **Run full test** for a live synthetic review, or **Test connection** for a shorter payment check without storage. Each option makes one Google API request and may incur charges. The URL fragment `#gemini` opens the connection dialog without sending anything to Google.

   The full test sends only the displayed sample. It checks that Gemini identified a required payment and an excluded delivery option, verifies the quotes, simulates a reviewer recording a payment decision, saves and reads back a temporary private draft, and checks the generated Markdown. It then deletes that draft and confirms removal. Leave the tab open until the result appears. If the tab closes early, check saved projects for a leftover draft named “ScopeLint test” followed by an ID. Your own drafts are untouched. Local fallback cannot pass the test.
3. Select Review current request to inspect the text, or create a new project. Confirm the text and select Analyze with Gemini. Clear the Gemini checkbox to keep analysis local. If Gemini fails, the app shows a reason and uses local findings.
4. Review the matched claims, including those marked Gemini suggestion. Click a highlighted phrase to open its finding. J and K move between findings. The slash key opens search. Undo restores the previous change to a finding. Use F to focus on one finding and Escape to return to the list. Hovering over a row previews its evidence. Selecting text in the client request lets you create a finding directly from that selection. Use the three header tabs to switch views. The project menu opens sample requests, keyboard shortcuts and privacy settings.
5. To remove a tab key, choose **Settings → Gemini connected → Disconnect**. The application holds this key in memory until disconnection, page reload or page exit. With **Direct to Google**, the default for a personal key, an authenticated call to ScopeLint reserves quota without sending your key or prompt. The browser then sends the request to Google with the key in a header. **Via ScopeLint** routes the request and key through the authenticated Worker instead. Both paths require explicit submission and share the same quota. There is no automatic retry. The project schema excludes keys. Avoid shared browsers.

Alternatively set GEMINI_API_KEY as a Worker secret, or place it in an untracked .dev.vars for local testing and restart. A configured server key takes precedence and is not sent to the browser. GEMINI_MODEL defaults to the stable gemini-3.5-flash-lite model with minimal thinking. Direct requests have a 90-second deadline; via ScopeLint the Google request has a 75-second deadline and the browser allows 90 seconds for the server reply. Other ScopeLint requests retain a 28-second deadline. The connection dialog shows the current phase and elapsed time. Provider HTTP timeouts are reported separately from ScopeLint’s own deadline. No automatic retries. After an interrupted request, check Google AI Studio for usage before retrying. Probe calls and analysis share the 20 requests per account per hour limit.

### Test coverage

Run `npm test` for the automated checks. The live test is skipped by default. With `GEMINI_API_KEY` already set in the environment, `SCOPELINT_LIVE=1 npm test` enables one real request to Google using local SQLite and a simulated identity. The in-app full test uses the current environment’s account and database. Run the simulated workflow from the repository root with the following command.

```sh
npm run test:workflow
```

This exercises the actual React components, Worker functions and SQLite statements. It simulates the DOM, clipboard, identity headers and Gemini responses. The simulation does not verify browser layout, Google connectivity or a live API key.

## Project map

- app/Showcase.tsx contains the landing page and the shared wordmark.
- app/page.tsx and app/forms.tsx contain the review, intake and export controls.
- lib/provider.ts handles the Google API call, response validation and error mapping for both connection methods.
- lib/live.ts runs Gemini analysis and the synthetic full test.
- lib/engine.ts contains schemas, English language rules, source offsets, risk and scoring.
- lib/brief.ts produces the brief sections and escaped Markdown.
- lib/file.ts and public/extract.js handle input, masking and time-limited PDF parsing.
- worker/api.ts owns authenticated CRUD, payload limits, opt-in AI and its per-account quota.
- db/schema.ts and drizzle contain the data model and migration.

## Limits and privacy

- Local extraction uses English phrase rules and fallback sentences. It can miss or misclassify unfamiliar requests, complex negation and implicit constraints. A matching quote alone cannot prove meaning. Read the full passage before verifying.
- Readiness weights are 30% coverage, 35% high-risk gaps/conflicts, 20% ambiguities and 15% approval. Inapplicable weights are removed. Every active finding counts as a client decision in this prototype. All must be reviewed and approved to display completion. The number measures known items only.
- TXT or text-based PDF only, 3 MB, 25 PDF pages and 20,000 characters. The worker stops after 12 seconds. No OCR. Check extracted text, especially multi-column layouts. The masking helper is heuristic. Review filenames too.
- Up to 30 working drafts are retained in this browser tab. Reanalysis creates a separate draft. Clearing the tab drafts restores the sample. Avoid shared devices. Private Save stores full text in D1. It overwrites the same project ID. Database records are scoped to the signed-in owner. Up to 100 saved projects per owner. Delete saved projects separately. No application-level end-to-end encryption.
- Authenticated API calls use account-scoped parameterized queries, a custom header, same-origin checks on writes and bounded JSON. Gemini calls are limited to 20 attempts per account per hour. No uploaded file binaries are saved. An exported document contains source excerpts and leaves the app’s access controls.
- This is a prototype. Client reply links, verified client identity, signed approval history, full revision comparison and OCR are outside this round. Perform browser, privacy and security review before production use.

Bundled assets include PDF.js 5.6.205 and the DM Sans Latin variable font. Their licenses are in public/.

## Release planning

Expand **Feasibility and scope changes** below the client request in Analysis. Check the detected budget and duration before entering total estimated hours, weekly team hours and an hourly rate in the displayed currency. Cost covers labor only. Capacity assumes uniform weekly availability and 30-day months. The short-release warning uses a heuristic of five or more distinct requested capabilities in two weeks or less. These checks cannot guarantee delivery.

Use **Set baseline** before revising a request, or let the first reanalysis capture the prior draft. Use **Edit request** and supply the complete revised text. Compare added, missing and reintroduced work, changes to evidence and answers, and budget or timeline changes. Recheck estimates when scope or currency changes. The comparison matches normalized finding titles and keeps up to 160 characters per evidence excerpt and answer. Renames can appear as removals and additions. Some wording changes can go undetected. Review changes manually before accepting work.

The baseline remains in the draft and can include earlier text in exports. Use **Manage baseline** to replace or remove it before sharing. Existing saved analyses keep their original findings until reanalyzed.
