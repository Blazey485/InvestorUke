# UngVakt

A tiny weekly planner for school and work. Enter your age, add school classes and work shifts, and see a colour-coded week with:

- a colour for each class and shift, with preset swatches or a custom colour picker
- drag-and-drop on the calendar to move a class or shift to another day or time
- school/work clashes marked in red
- Norwegian youth working-hour limits checked against your age
- daily and weekly work totals, plus a monthly work estimate
- a demo week that shows the most important warnings

No frameworks, no build step, no server. Open `index.html` in a modern browser and it runs.

## Run it

```bash
open /Users/niksan/Downloads/ungvakt-mvp/index.html
```

Or double-click `index.html`.

- To see the demo immediately: `index.html?demo=1`
- The demo is also available from the **or see a demo week** link on the first step.
- Age and schedule are saved in `localStorage` under the key `ungvakt:v1`. Nothing is sent to a server.
- **Start over** clears the saved data after a confirmation.

## How to use it

1. **Age** — enter your age. At 15–17 you also answer whether you are still in lower secondary school (`ungdomsskolen`), because that changes which rules apply.
2. **School** — add classes Monday–Friday. Each class has an optional name, a day, a start time, an end time, and a colour. Pick a preset swatch or use **Custom** for any colour.
3. **Work** — add shifts on any day, including weekends. The weekly limit card and the per-day hint update as you type, and the monthly estimate is based on the weekly total.
4. **Week** — review warnings, totals, and the calendar. The **Edit school hours** and **Edit work hours** buttons are at the top of the week view. Drag any block in the calendar to move it to another day or time. Click a rules panel to see the limits for your age. Use **Start over** to clear everything.

Entries can be edited or deleted from the school and work lists. Colours are saved with the entries.

## Age rules

The rules below are based on [Arbeidstilsynet's guidance for workers under 18](https://www.arbeidstilsynet.no/arbeidstid-og-organisering/tilrettelegging/ungdom-i-arbeid/arbeidstid-for-personer-under-18-ar/). This is a planning aid, not legal advice.

| Group | Daily work limit | Weekly limit | Night work | Rest | Overtime |
| --- | --- | --- | --- | --- | --- |
| Under 15, or 15–17 and still in `ungdomsskolen` | 2h on school days, 7h on days without school | 12h in a school week | Not between 20:00 and 06:00 | 14h continuous per day | Not allowed |
| 15–17, finished `ungdomsskolen` | 8h | 40h | Main rule: not between 21:00 and 06:00 | 12h continuous per day | Not allowed |
| 18+ | Adult rules | Standard 40h week | Adult rules | Adult rules | Adult rules |

For the strict group, the app uses the 2h/7h/12h school-week rules. School-holiday limits (7h/day and 35h/week for at least a week-long holiday) are **not** checked because the MVP assumes a normal school week.

### What is checked

- School/work overlaps on each day, merged into one warning per continuous overlap
- Two work shifts that overlap each other
- Under-15 daily limits (2h with school, 7h without)
- Weekly limits: 12h for the strict group, 40h for 15–17
- Night work windows: 20:00–06:00 for the strict group, 21:00–06:00 as a warning for 15–17
- Minimum daily rest between work on consecutive days: 14h or 12h depending on the group
- Adult ages: no youth hour caps, but school/work clashes are still reported

### What is not checked

- Pauses and breaks (for example the 30-minute break after 4h 30m)
- The separate 48-hour continuous weekly rest requirement
- School-holiday limits and holiday weeks
- The special 8h/day and 40h/week combined school + work limit for work that is part of the school curriculum or practical vocational orientation
- Limits on which job types are allowed, especially for under-15s
- Exemptions and dispensation, such as cultural/sport work, certain night jobs, or extended hours up to 23:00
- Travel time, split shifts, overtime rules for adults, and local agreements
- A schedule that repeats across multiple weeks — the planner models one normal week, so rest between Sunday and the following Monday is not checked

## Assumptions

- School is Monday–Friday; work can be any day.
- A shift starts and ends on the same day. Overnight shifts are rejected with an error.
- The "still in lower secondary school" answer is only asked for ages 15–17. An 18-year-old is treated as an adult.
- Times are local and entered as `HH:MM`.
- Work limits are checked against the hours entered in this planner. If you have more than one job, add all shifts here to get the combined total.
- Extra hours over a limit are still shown; the app warns rather than blocking the entry.
- The monthly figure is an estimate: the planner models one normal week, so it multiplies the weekly total by 52/12 (about 4.33 weeks per month). It is not a calendar-month total of actual dates.
- Dragging snaps to 15-minute steps. School classes stay on Monday–Friday; work can be moved to any day. Press **Esc** while dragging to cancel.

## Files

```
ungvakt-mvp/
├── index.html   markup, icons, and the four views
├── styles.css   layout, calendar, warning cards, responsive and print styles
├── logic.js     pure time, overlap, age-rule, and validation logic
├── app.js       state, localStorage, forms, navigation, rendering
├── test.js      Node tests for logic.js
└── README.md
```

The pure logic in `logic.js` has no DOM dependency and runs in both the browser and Node.

## Tests

```bash
cd /Users/niksan/Downloads/ungvakt-mvp
node test.js
```

Expected output: `24 passed, 0 failed`.

Syntax check:

```bash
node --check logic.js
node --check app.js
```

The tests cover time conversion and formatting, colour helpers, interval merging, overlap detection, age groups, daily and weekly limits, monthly projection, night work, rest periods, adult rules, and the demo week. UI interaction and persistence were also checked in a headless browser during development; those browser checks are not part of the repository because they depend on a local Chromium download.

## Notes

- The app is designed to work from `file://`. `localStorage` support for file URLs varies by browser; if a browser blocks it, the planner still works for the current session.
- The calendar is horizontally scrollable on narrow screens. Each hour is 60px tall.
- The demo uses age 14: school Monday–Friday, work Monday, Tuesday, Thursday, and Saturday. It intentionally produces three issues: a Tuesday school/work overlap, a 13h weekly total over the 12h limit, and a 3h Tuesday shift over the 2h school-day limit.
- This is guidance for planning. Check the current rules with [Arbeidstilsynet](https://www.arbeidstilsynet.no/arbeidstid-og-organisering/tilrettelegging/ungdom-i-arbeid/arbeidstid-for-personer-under-18-ar/) or a trusted adult before relying on it for a real job.
