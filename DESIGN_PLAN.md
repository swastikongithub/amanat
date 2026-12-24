# Amanat: design plan

Version 6, "Light on glass", chosen by Swastik on 24 December 2026. It replaces version 5 completely.

| File | Decides |
|---|---|
| `PROJECT_BRIEF.md` | What the product does |
| `REDESIGN.md` | The idea, the bar, the steps |
| **This file** | Every value, part and screen |
| `DESIGN_ENGINEERING.md` | How it behaves, and what is measured |
| `design/light/` | Pictures of the screens, and their source. `design/README.md` lists them |

If a picture and this file differ, this file wins. If something is missing, take the nearest picture and use the same values. Do not invent a new style.

## 1. The aim

**A student who has never seen the site can tell in 5 seconds whether a PG gives deposits back, and can finish any task without help.**

Every question a student has is a heading, and the answer is the first line under it. The proof comes directly after. One thing leads each screen.

## 2. Grid

| | Phone, to 760 px | Tablet, to 1040 px | Computer |
|---|---|---|---|
| Side margin | 22 | 32 | 56 on a sky, 128 on white |
| White page | 1 column | 1 column | Main column at most 760, side box 360 to 420, or one column of 640 |
| Header | 74 to 84 px high | 84 | 84 |

- Spacing: 4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 72. Nothing else
- Header, first line, picture, buttons and footer share the same left and right edge
- Pictures in the list: 4 columns, 3 from 900 px, 2 from 620 px, 1 on phones. Gap 24
- Wider than 1600 px: the sky goes edge to edge, its content stays inside 1440
- Low screens, under 760 px high: the panes get shorter and the gaps smaller. Text keeps its size, and nothing is cut

## 3. Colour

| Token | Value | Use | On white |
|---|---|---|---|
| `--ink` | `#12161D` | Text, focus ring | 18 to 1 |
| `--soft` | `#5F6672` | Second lines, notes | 5.8 to 1 |
| `--act` | `#1D3FBF` | The main action, and what is chosen | 8.3 to 1 |
| `--act-2` | `#17339B` | The same, pressed | |
| `--wash` | `#EEF2FD` | Behind a chosen option | |
| `--fill` | `#F4F5F7` | Quiet buttons, facts, notices | |
| `--line` | `#E4E6EA` | Dividers, options | |
| `--edge` | `#8A91A0` | Border of an input or a tick box | 3.2 to 1 |
| `--bad` | `#B42318` | Errors only. Never for a PG's result | 6.6 to 1 |
| `--night` | `#0B1634` | Text on a light sky, and on white buttons | |

White text on a dark sky. `--night` on a light sky. Measure against the lightest place where the text can stand: at least 4.5 to 1. Only one blue thing leads a screen.

### Light

| | Colours, middle to edge |
|---|---|
| Warm: on time, part, rent saved | `#FFF9EE`, `#FFE6BE`, `#FFC987` |
| Cool: late | `#EEF5FF`, `#BFD6FF`, `#8FB2F5` |
| Dark glass | See `pane()` in `light.js` |

### Skies

The full values are in `scene.js`: five stops above the waterline, four below, and one glow.

| Sky | Used for |
|---|---|
| Dusk, night, dawn, teal, plum, slate | PGs. Each gets one from its ID and keeps it. It never says anything about the PG, and two neighbours never share one |
| Soft morning, in `deposit-computer` | My deposit, while living there |
| Dusk | Moved out, waiting |
| **Ember** | Late. Always, whatever sky the student picked |
| **Morning** | It came back |

In Settings a student picks "By date", one of the six, or three colours of their own: top, middle and horizon. Text colour is then worked out, and the sky is softened until the text reaches 4.5 to 1. Test it with 300 random skies.

## 4. Type

**Host Grotesk**, variable, from `@fontsource-variable/host-grotesk`. **Mukta** for Hindi and **Mukta Mahee** for Punjabi. Load only the letters that a page needs. The ₹ sign is in the `latin-ext` file: always load it.

| Role | Computer | Phone | Weight | Letter spacing |
|---|---|---|---|---|
| Deposit amount | 216/200 | 88/90 | 400 | -0.065em |
| PG name in the row | 104/96 | 58/58 | 400 | -0.045em |
| The answer on a sky | 76/76 | 50/51 | 400 | -0.042em |
| One number on white | 84/92 | 58/60 | 500 | -0.05em |
| Page title | 32/38 | 28/34 | 550 | -0.024em |
| Question | 25/31 | 21/27 | 550 | -0.018em |
| Part title | 19/26 | 19/26 | 550 | -0.008em |
| Filter sentence | 27/40 | 21/33 | 350, choices 500 | -0.012em |
| Text, buttons, inputs | 17/25 | 17/25 | 400, strong 550 | 0 |
| Menu, list lines | 16/22 | 16/22 | 400 or 550 | 0 |
| Notes | 15/21 | 15/21 | 400 | 0 |

Nothing is smaller than 15 px. Numbers have equal width. The amount shrinks to fit ₹1,25,000. Hindi and Punjabi get 10% more line height. No single word alone on a last line. At most 70 characters in a line.

## 5. The picture

Build one component, `Lights`. Its input: the panes, the sky, the size, and one sentence for screen readers.

| | First screen | Card in a list |
|---|---|---|
| Waterline | 70% to 74% of the height | 79% |
| Height of the panes | 41% to 51% of the height | 55% |
| Width of a pane | 20 to 46 px | Fits, at most 16 px |
| Gap | 24% of a pane | 26% |
| Corners of a pane | 3 px at most | 2 px |

- Order: on time, late, in part, nothing. From 5 cases on, a part is filled to its real share. With 3 or 4 cases it is filled to half, because single cases are not public yet
- Glow: two soft layers, 20% and 5% of the height. Reflection: blurred by about 2 px, 42% at the waterline, gone after 62% of the height
- No records, 1 or 2 cases, or ratings off: one clear sheet of glass, no count
- More than 24 cases: 24 panes in the same shares, and the text gives the real numbers
- The number of each kind stands under its panes at the large size. From 5 cases on, the panes can be reached by keyboard, one at a time, and say only what the server already gives: the amount, what came back, the days and the year
- Drawn once at the needed sharpness, kept, and drawn again only when size or data change

## 6. Parts

See `parts.jpg` and `kit.css`. Build each with all its states before any screen, and show them together at `/parts`, in development only.

| Part | Rest | Other states |
|---|---|---|
| Main button | 54 high, corners 14, `--act`, 17/550, 28 px at the sides | Over: 6% darker. Pressed: `--act-2`, 98% size. Working: keeps its width and words, with a small moving line. Focus: 3 px ring in `--ink`, 3 px away. On a sky: white with `--night` |
| Quiet button | `--fill` | On a sky: white at 15% |
| Link | Underlined, 4 px below the text | |
| Input | 54 high, corners 14, 1 px `--edge`, label above | Typing: 2 px `--ink`. Error: 2 px `--bad`, and a sentence below that says how to fix it |
| Choices | 48 high, corners 14, 1 px `--line` | Chosen: 2 px `--act` on `--wash`, weight 550 |
| Tick box | 24, corners 7 | Chosen: `--act` with a white tick |
| Row | 14 px above and below, 1 px `--line` between | A whole row is one target |
| Side box | White, corners 20, shadow `--s2`, 26 px inside | It stays in view while you scroll |
| Sheet | Phone: from the bottom, corners 28 on top. Computer: in the middle, 480 wide, corners 28 | Native `<dialog>`. Drag down, Escape or a tap outside closes it. What was typed stays |
| Message with Undo | Ink, corners 14, above the phone bar | 6 seconds, stops while touched, read out to screen readers |
| Notice | `--fill`, corners 14, on the page. Never a banner over it | |
| Progress in 5 steps | 5 small panes that fill | Also in words: "Step 2 of 5" |
| Phone bar | 74 high: Find a PG, My deposit, Help. See-through on a sky, white on white | Hidden on a PG's page and in the steps, which have their own button |

Icons: lines of 1.7 px on a 20 px grid, round ends, and always with a word beside them, except back and close. Not more than 15 in the whole site.

## 7. Screens

| Screen | Address | Picture | Notes |
|---|---|---|---|
| Landing page | `/` | None yet | **Not built.** Goes to `/pgs` until Swastik gives his ideas |
| Find a PG | `/pgs` | `find-computer`, `find-phone`, `find-computer-no-records` | Row by walking time, then the white list. `filter-sheet-phone`, `search-phone` |
| One PG | `/pgs/:id` | `pg-computer`, `pg-phone`, `pg-below-computer` | Order: deposit, real cost, reviews, rules, questions |
| Compare | `/compare` | `compare-computer` | Rows that differ first. On phones: 2 at a time, swipe for the third |
| One owner | `/owners/:id` | As the white list | All PGs run by one operator, under one sentence |
| Add a missing PG | `/pgs/new` | As `start-computer` | One question at a time |
| Sign up or in | `/signin` | `signup-computer`, `signup-phone` | 18+, consent, then Google |
| How it works, Help, Privacy, Not found | `/how`, `/help`, `/privacy`, `*` | White, one column of 640 | Not found: one clear sheet of glass, and Search |
| Start a record | `/me/start` | `start-computer`, `start-phone` | 5 steps. It saves itself |
| My deposit | `/me` | `deposit-computer`, `deposit-phone`, `deposit-late-phone`, `deposit-back-phone` | States: just started, living there, waiting, late, back |
| Rent | `/me/rent` | `rent-sheet-phone` | The sheet opens over My deposit. The page lists all months |
| Proof, Room photos | `/me/proof`, `/me/photos` | White, pictures with corners 20 | Real upload progress |
| Leaving, Last day | `/me/leaving`, `/me/last-day` | As `start-computer` | First-day and last-day photos beside each other |
| Refund, Case file | `/me/refund`, `/me/case-file` | `refund-computer` | One step is open. The rest wait |
| Add a case | `/me/share` | As `refund-computer` | Shows exactly what each person will see |
| Write a review, My reviews | `/pgs/:id/review`, `/me/reviews` | As `start-computer` | |
| Settings | `/me/settings` | `settings-computer` | Skies first |
| Claim a PG, Owner page, Reply | `/owners`, `/owner`, `/owner/cases/:id` | As `staff-computer` | Equal requests are one row |
| Staff | `/staff`, `/staff/cases/:id`, `/staff/pgs`, `/staff/messages`, `/staff/log` | `staff-computer` | Works fully by keyboard. No skies |
| Loading, nothing found, error, offline | Everywhere | `states-phone` | |

**My deposit in each state.** Just started: one pane begins to fill. Living there: one pane for each month of rent. Waiting: the panes are full and calm, "29 days left" is the sentence. Late: the days are the huge number, the panes are dark, the sky is ember. Back: every pane is full, the sky is morning. If only a part came back, the panes fill to that share, and the sentence says what is still owed.

## 8. Words

- Class 8 English. Short sentences. "Got all of it back", not "recovery rate"
- A button says what happens: "Save December's rent", "Show 7 PGs"
- The same thing has the same name everywhere
- Errors: what happened, whose fault, what to do. Empty: what this place is for, and the first step
- Never: exclamation marks, jokes, "Oops", "fraud", "scam", or a word that accuses a PG
- Money: ₹14,000 and ₹1,25,000. Dates: 22 November 2026, or "in 29 days"
- Every word is in the language file. Allow 40% more length for Hindi and Punjabi

## 9. States

| State | Rule |
|---|---|
| Loading | Clear glass and grey shapes in the final places, after 200 ms |
| No records | "No records yet". Never a low score |
| 1 or 2 cases | The same as no records, with "Not enough records yet" |
| 3 or 4 cases | Panes and counts, no rating, no list of single cases |
| 5 to 9 cases | Rating marked "early" |
| Under 3 reviews | Show the reviews, no score |
| Nothing found | Say which filter is in the way, and offer the nearest change as a button |
| Upload | Real progress, continues after a dropped connection |
| Offline | Say when the list was saved. New entries wait, and are sent later |
| Load failed | Whose fault, what is kept, and "Try now" |
| Ratings off | How the site launches: known facts only, clear glass, no empty places where ratings would be |

## 10. Quality

- WCAG 2.2 AA, full keyboard use, targets of 44 px, text at 200% without breaking
- Checked at 360, 390, 820, 1366 x 768, 1440 and 1920 px
- Main content in 2.5 seconds on a mid-price Android phone, a tap answered in 200 ms, layout shift 0.1 or less
- First load under 200 KB of JavaScript. GSAP plugins and ShaderGradient load later
- Browser bar colour matches the top of the sky or the white page
- Printing a page gives black text on white with no sky

## 11. Is it good? Ask 5 students, with no help

| Task | Target |
|---|---|
| "Would you give this PG your deposit? Why?" | Right reason in 5 seconds, 4 of 5 |
| "What is one light?" | 4 of 5 |
| Find the cheapest boys' PG in Law Gate | Under 30 seconds, 5 of 5 |
| Save this month's rent | Under 20 seconds, 5 of 5 |
| "Who can see your proof?" | 5 of 5 |
| "Does this look like a site you can trust with money?" | 4 of 5 |

If a target is missed, change the page, not the target.

## 12. Credits

| Source | Licence |
|---|---|
| Host Grotesk, Mukta, Mukta Mahee | SIL Open Font License. Keep the licence files with the fonts |
| GSAP | Its standard "no charge" licence |
| ShaderGradient by ruucm | Check its repository before release |
| Impeccable | Apache 2.0 |
| Hallmark, Taste Skill, UI UX Pro Max, GSAP skills, Emil Kowalski's skills | MIT |
| Unslop by Damir Sokolovsky (@heydamir) | CC BY 4.0, credit if its text is reused |
