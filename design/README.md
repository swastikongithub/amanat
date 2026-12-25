# Design files

**Build from `light/`.** The rules are in `PHONE.md` for phones and for the glass controls, and in `DESIGN_PLAN.md` for the rest, both in the folder above.

Redrawn on 25 December 2026: every phone picture is calmer, at 390 x 700, the size that a browser really leaves. No picture has underlines, tick boxes, switches, rings, shadows or blue outlines any more, and sign-in is new.

## `light/`: the look, "Light on glass"

Every `.jpg` has an `.html` file with the same name: its source, with exact sizes and words. Open it in a browser. All PGs, people and numbers in them are made up.

| Picture | Screen |
|---|---|
| `not-this-but-this` | **Start here, with `CRAFT.md`.** Twelve generic parts, and what Amanat has instead |
| `parts` | **Then this.** Colours, skies, the five kinds of glass, type, buttons, inputs |
| `find-computer` | Find a PG: the row under the sky, then the white list |
| `find-phone`, `find-phone-scrolled`, `find-phone-no-records`, `find-phone-small` | The same on phones: a list of large pictures, no row. On launch day, and at 360 x 640 |
| `find-computer-no-records` | The same on launch day, with ratings off |
| `filter-sheet-phone`, `search-phone` | Changing the cost, and finding a PG by name |
| `pg-computer`, `pg-phone` | One PG: the answer first, then the white page |
| `pg-phone-scrolled`, `pg-phone-no-records`, `pg-phone-small` | The whole page on a phone, on launch day, and at 360 x 640 |
| `pg-below-computer` | Further down that page: reviews, rules, questions, and the menu that stays on top |
| `compare-computer` | Compare 3 PGs |
| `signup-computer`, `signup-age-computer`, `signup-keep-computer` | Sign up or in, and the two steps for new people |
| `signup-phone`, `signup-age-phone`, `signup-keep-phone` | The same on a phone |
| `start-computer`, `start-phone` | One step of a form. All forms look like this |
| `deposit-computer`, `deposit-phone`, `deposit-phone-scrolled`, `deposit-phone-small` | My deposit, while living there |
| `deposit-late-phone`, `deposit-back-phone` | My deposit when it is late, and when it came back |
| `rent-sheet-phone` | Saving a month of rent. All sheets look like this |
| `refund-computer` | Getting the money back, one step at a time |
| `settings-computer` | Settings, with the skies to choose from |
| `staff-computer` | Staff and owner pages |
| `states-phone` | Loading, nothing found, error, offline |

| Code | What it is |
|---|---|
| `kit.css` | Colours, sizes, motion values and all parts |
| `ui.css` | The same for the six main pictures |
| `light.js` | Draws the panes, the glow, the reflection and the sky |
| `scene.js` | All skies, the clear sheet of glass, and one function that draws a whole picture |
| `l.woff2`, `le.woff2` | Host Grotesk, for these files only. The site gets it from `@fontsource-variable/host-grotesk` |

These are sketches. Copy the values, and build the parts properly in React.

## Do not carry over

- Every PG, person, price, review and date in these pictures is made up.
