# Design files

These show what to build. `DESIGN_PLAN.md`, in the folder above, gives the rules. If a picture and the plan disagree, ask Swastik.

| File | What it is |
|---|---|
| `screens/computer/` | Every screen at 1440 px wide |
| `screens/phone/` | The main screens at 390 px wide |
| `Site.dc.html` | The source of every screen: exact words, styles and behaviour |
| `moving-gradient.jsx` | The ShaderGradient component used in the design |

Long pages are split into `-part1`, `-part2` and so on, from top to bottom.

## Which picture is which page

| Pictures starting with | Page |
|---|---|
| `landing`, `find`, `pg`, `compare`, `owner-all-pgs`, `add-missing-pg`, `how-it-works`, `help`, `privacy-terms`, `not-found` | Public pages |
| `sign-up` | `/signin` |
| `start-1` to `start-5` | `/me/start`, steps 1 to 5 |
| `deposit-new`, `-living`, `-moved-out`, `-late`, `-back` | `/me`, one picture for each stage of the stay |
| `deposit-notice-day` | `/me`, with the timeline dragged ahead |
| `deposit-save-rent`, `deposit-message` | The two sheets that open over `/me` |
| `rent`, `proof`, `room-photos`, `leaving`, `last-day`, `refund`, `case-file`, `share-case` | The rest of the student record |
| `write-review`, `my-reviews`, `settings` | Reviews and settings |
| `claim-pg`, `owner-home`, `owner-reply` | PG owners |
| `staff-…` | Checkers and admins |
| `find-loading`, `find-offline`, `find-error`, `proof-uploading`, `staff-bad-import` | Loading and error states |

The addresses are in `DESIGN_PLAN.md`, section 5.

## Reading Site.dc.html

It runs only on Swastik's design canvas, so opening it in a browser shows raw text. Read it as source:

- `<style>` near the top holds every colour, size and spacing value. Copy values from here, not by eye from a picture.
- `<sc-if value="{{on.deposit}}">` starts the My deposit page. Every page has a block like this.
- `{{name}}` is a value, and `<sc-for>` is a loop. The script at the bottom fills them in.
- In the script, `SKIES` lists the gradients, and `readable()` picks dark or light text for any three colours.

Rebuild it as React components. Do not paste it in whole.

## Do not carry over

- Every PG, person, price, review and date in it is made up.
- The room photos, whose addresses start with `/_blob/`, were made on a computer.
- The "Staff" link in the footer is only for the preview.
- In long phone pictures, the "Find a PG / My deposit" bar sits at the end of the page. On the real site it stays at the bottom of the screen.
