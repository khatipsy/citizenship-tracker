# Decision log

Short records of why the tool works the way it does. Add a new entry at the top whenever a choice is made that someone might later question. Each entry: the date, the decision, why, and what was given up.

---

## 2026-12-08: Inter Tight and a maple red accent

**Decision:** Replace Fraunces (headings) and Instrument Sans (body) with one family, Inter Tight, keeping IBM Plex Mono for labels. Use a single maple red accent for the year or day count, the progress line and active controls. Make the progress line thicker (5 px).

**Why:** Six fonts were compared in the real page layout. A plain sans read faster and suited a practical tool better than a soft serif, and Inter Tight has clear, even numbers. Five colour options were compared: ink only, maple red, evergreen, green and red for days done and left, and blue and orange. Maple red ties the tool to Canada with one colour. The red and green split was dropped because about 1 in 12 men cannot tell the two apart, and a red count can read as a warning on a stressful task.

**Trade-off:** Red is also the colour for delete actions, so those rely on their wording and position as well as colour. The tool avoids Canada.ca's own fonts so it is not mistaken for a government page.

## 2026-12-04: Light / Dark switch

**Decision:** Add a Light / Dark switch at the top right. Until someone chooses, the page follows the device setting. A choice is remembered in the browser.

**Why:** Testers on phones in dark mode saw a different page from the screenshots and assumed the colours were wrong. A visible switch makes both versions discoverable and lets people pick.

## 2026-12-04: Feedback through an outside form

**Decision:** Add a Feedback section that links to a short form (Google Forms or Tally) in a new tab, with no sign-in. The section stays hidden until the form link is set in `app.js`.

**Why:** The tool has no server, so feedback has to go somewhere else. A form gives structured answers in a spreadsheet, which also feeds the research notes. Linking out, rather than embedding the form, keeps the promise that the page itself makes no outside requests.

**Trade-off:** People leave the page to give feedback, which may lower response rates.

## 2026-12-04: Let people choose date or days as the headline

**Decision:** Add a small Date / Days switch above the headline. Date is the default. Each person's choice is remembered in their browser, and `?hero=days` or `?hero=date` in the address overrides it.

**Why:** Both framings answer a real need. The date is what people plan around and write down. The count shows progress and is more motivating on return visits. A switch lets people pick, and gives a simple usability question to test: which view do people choose, and does it change how often they come back?

**Trade-off:** One more control on the page. It is kept small and only appears once there is a date to show.

## 2026-12-04: Editorial visual direction

**Decision:** Restyle the page in a quiet editorial register: warm paper and ink colours, a soft serif (Fraunces) for headings and figures, a mono face (IBM Plex Mono) for labels, hairline rules instead of cards, and a single orange dot as the only accent. The earliest signing date is the headline, written as a date rather than a countdown number.

**Why:** The first version looked like a generic dashboard, which undercut trust. People use this tool for an official, stressful process, so it should feel calm and considered. Leading with the date answers the main question ("when can I apply?") directly.

**Trade-off:** Bundling three font families adds about 330 KB. Hosting them in the repository keeps the promise that the page makes no outside requests.

## 2026-12-04: Standalone web page on GitHub Pages

**Decision:** Rebuild the tracker as a plain HTML, CSS and JavaScript page hosted on GitHub Pages, instead of a Claude artifact.

**Why:** The goal is a tool anyone can open from a link, with no account and no install. GitHub Pages is free, needs no build step, and the public URL sits next to the source code, which helps the portfolio.

**Trade-off:** No syncing between devices. People move data with a backup file.

## 2026-12-04: Data stays in the browser

**Decision:** Store everything in the browser's local storage. No server, no account, no analytics. System fonts instead of a web font service, so the page makes no outside requests.

**Why:** Travel history and immigration dates are sensitive. Keeping them on the person's device removes the need to trust a server, and makes the privacy promise simple to state and true.

**Trade-off:** Clearing browser data erases entries. Mitigated with a visible privacy note, a backup download, and a warning when the browser blocks storage.

## 2026-12-04: Spreadsheet import with a template

**Decision:** Accept CSV files with flexible column names, and offer a template to download.

**Why:** Many people already track trips in Excel or Google Sheets. Asking them to retype years of travel would be a barrier to switching.

**Trade-off:** Dates must be in YYYY-MM-DD format. Rows with other formats are skipped and counted in a message, rather than guessed.

## 2026-12-04: Pre-PR time is optional

**Decision:** Only the PR date is required. The question about time in Canada before PR is a checkbox.

**Why:** Some people land in Canada as permanent residents and never had temporary status. The earlier version forced everyone to enter a first-entry date.

## 2026-12-04: One copy of the counting rules, with tests

**Decision:** Keep the calculation in `calc.js` only, used by both the page and the tests. Add known-answer tests worked out by hand.

**Why:** An earlier version had two copies of the math, which could drift apart. A wrong date could lead someone to apply too early, so the rules need to be checked every time they change.
