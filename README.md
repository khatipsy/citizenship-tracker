# Road to Citizenship

A free tracker for people working toward Canadian citizenship. Log your trips outside Canada and see how many days you have counted, and the earliest date you can sign your application.

**Live tool:** https://khatipsy.github.io/citizenship-tracker/

## Why this exists

To apply for citizenship, you need 1,095 days in Canada during the 5 years before you sign. Most people reconstruct their travel history after the fact from old emails, boarding passes and passport stamps, then do the math in a spreadsheet. IRCC's official calculator checks the numbers, but only once you already have every date. This tool is meant to be used along the way: log each trip as it happens, and always know where you stand.

## Privacy

Everything you enter stays in your own browser on your own device. There is no account, no server and no tracking. The trade-off is that clearing your browser data erases your entries, so the page offers a backup file you can download and restore.

## What it does

- Counts your days toward the 1,095-day requirement, including the half-day credit for time in Canada before permanent residence
- Shows the earliest date you can apply, based on the trips you have logged, as a date or as days left (your choice)
- Keeps a travel log with destinations, flights and reasons
- Exports your trips as a CSV file for your application
- Imports trips from a spreadsheet (a template is provided), and backs up and restores all your data
- Light and dark themes, and a link to a short feedback form

## Counting rules

Rules for applications received on or after October 11, 2017 (Citizenship Act, paragraph 5(1)(c)), as described in IRCC's [physical presence requirements](https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/canadian-citizenship/grant/residence/physical-presence-intent-reside-requirements.html):

- 1,095 days of physical presence are needed in the 5 years before the day the application is signed. The signing day itself does not count.
- Each day in Canada as a permanent resident counts as 1 day.
- Each day in Canada as an authorized temporary resident (visitor, student, worker) or protected person before becoming a permanent resident counts as half a day, up to 365 days of credit.
- The days you leave and return to Canada count as days in Canada. Only full days outside Canada are absences.
- The countdown assumes no travel beyond the trips logged.

Not covered: time on probation, on parole or in prison, time between a refugee claim and a positive decision, and periods without valid status. **This tool is not legal advice.** Always confirm with [IRCC's official physical presence calculator](https://eservices.cic.gc.ca/rescalc/) before applying.

## Project structure

| File | What it is |
|---|---|
| `index.html` | The page |
| `styles.css` | The look, including dark mode |
| `fonts/` | Fraunces, Instrument Sans and IBM Plex Mono, bundled so the page makes no outside requests (SIL Open Font License) |
| `app.js` | Page behaviour: saving to the browser, the travel log, import and export |
| `calc.js` | The counting rules on their own. The page and the tests both use this file, so the math lives in one place |
| `test/calc.test.js` | Known-answer tests for the counting rules |
| `docs/decisions.md` | Why things are built the way they are |
| `docs/research-notes.md` | What we learned from people who have gone through the process |

## Running it locally

No build step. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Feedback form

Set `FEEDBACK_URL` near the top of `app.js` to the form's public link. The Feedback section appears once it is set. For Google Forms, keep "Limit to 1 response" off so nobody has to sign in.

## Tests

```sh
node --test
```

Each test checks a case worked out by hand from the rules above. Run the tests after any change to `calc.js`.

You can also try the calculation directly:

```sh
node -e '
const { compute } = require("./calc.js");
// Fictional example data
const r = compute({ trStart: "2020-03-02", prDate: "2023-05-10" },
                  [{ depart: "2023-07-14", ret: "2023-07-28", destination: "Lisbon, Portugal" },
                   { depart: "2024-12-20", ret: "2025-01-05", destination: "Berlin, Germany" }],
                  "2025-02-01");
console.log(r.eligibleStr, r.daysLeft); // 2025-06-06 125
'
```

## Data format

Saved in the browser under the key `citizenship-tracker:v1`, and in the same shape in backup files.

`settings`

| Field | Example | Meaning |
|---|---|---|
| `prDate` | `2023-05-10` | Date of becoming a permanent resident (required) |
| `trStart` | `2020-03-02` | First day in Canada with temporary status (optional) |

`trips[]`

| Field | Meaning |
|---|---|
| `depart` | Date left Canada (YYYY-MM-DD) |
| `ret` | Date returned to Canada; empty while still away |
| `destination` | City, country (e.g. `Lisbon, Portugal`) |
| `flightOut`, `flightBack` | Flight numbers |
| `reason` | Vacation, Visiting family, Business, Studies, Medical, Other |
| `notes` | Free text |

## Publishing with GitHub Pages

1. On GitHub, open the repository's **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose `main` and `/ (root)`, and save.
3. After a minute or two, the tool is live at https://khatipsy.github.io/citizenship-tracker/. Every change merged into `main` updates it automatically.

## Next steps

- Usability sessions comparing this tool with IRCC's calculator
- iPhone app: port `calc.js` to Swift and store trips on the device

## License

MIT. See `LICENSE`.
