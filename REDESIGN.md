# Redesign: light on glass

Swastik, 24 December 2026: "we need to move towards sophisticated mature and professional design direction, as mature as airbnb", "i want to dump this cartoony direction completely".

**This file replaces every earlier version of itself**, and every rule about the look in `CLAUDE.md`, `DESIGN_PLAN.md` and `DESIGN.md`. Read it again after every compaction.

**Gone for good:** the street, houses, painted signboards, road stripes, water tanks, sign-painter lettering, toy colours, and directions B and C. Delete `client/src/lab/a`, `b` and `c`. Do not bring any of it back in a quieter form.

## 0. Keep the conversation small

1. **The main conversation only leads.** It reads this file, `PRODUCT.md` and `NIGHT_REDESIGN.md`, hands out work and checks results. It loads no design skills
2. One helper agent for each group of 2 or 3 screens, one after another. It answers in 15 lines or fewer, and names the skills that it really loaded
3. A helper loads one skill at a time, uses it, writes its decisions into `NIGHT_REDESIGN.md`, then goes on
4. Never open these whole: `client/src/i18n/en.json`, `package-lock.json`, `client/dist/`, `test-results/`, `.local/`
5. Read at most 200 lines at once. Print only the last 20 lines of tests and builds. Look at one screenshot at a time, no wider than 1000 px

## 1. The idea

Airbnb's pages are quiet, and its photos carry the feeling. We have no photos of PGs, and we must never fake them. **So our data is the photo.**

Every PG has a picture: a row of glass panes standing on still water, under a sky. **One pane is one student. It is filled with light as far as that student's deposit came back.**

**Swastik chose the full-screen version** ("i like these new designs, proceed with them, with design inspiration from airbnb"). So each main page has two parts:

1. **The first screen is the sky.** Edge to edge, with one PG or one deposit in the middle, the answer in large type, and one button
2. **Below it the page is white and calm**, as disciplined as Airbnb: small text, one accent, a lot of space

**`CRAFT.md` wins over this file: nothing generic, and every shared part. On phones and for sign-in, `PHONE.md` wins too.**

**Open these first. They are the look:** `design/light/*.jpg`

| Picture | Shows |
|---|---|
| `find-computer` | Find a PG: the row of PGs under one sky, then all PGs as a white list of pictures |
| `pg-computer` | One PG: the answer first, then the white page |
| `find-phone`, `pg-phone`, `deposit-phone` | The same on a phone, and My deposit |
| `find-computer-no-records` | Launch day, when no PG has records |

`design/README.md` lists all 36 pictures, also for compare, sign-up, forms, late, back, refund, settings, staff and every small state. `DESIGN_PLAN.md` has every value.

The code that draws them is in `design/light/light.js` and `scene.js`. Rebuild it properly as one React component, `Lights.jsx`. It is a sketch, not finished code.

## 2. The rules of the look

Swastik's bar is Airbnb. These are numbers measured on airbnb.co.in on 24 December 2026, and ours beside them. **Use the discipline, not the design.** No coral, no pill search bar, no copied icons or words.

| | Airbnb | Amanat |
|---|---|---|
| Page | White. Header fades to a very light grey | The sky on the first screen of Find a PG, One PG, My deposit and sign-up. White everywhere else |
| Text colours | Two: near-black and one grey | `#12161D` and `#5F6672` |
| Accent | One, only on the main action | On white `#1D3FBF`, only on the main action. On the sky the main button is white |
| Typeface | One family | Host Grotesk, with Mukta and Mukta Mahee. Nothing decorative |
| Text sizes | 12 to 16 for almost everything, headings 20 to 26, weights 400 to 600 | 15 to 17, headings 21 to 30, weights 400 to 600 |
| Huge type | Once: the rating, at 100 px | Once on a screen: "9 of 12", or the deposit |
| Corners | 20 cards, 32 windows, 14 small parts | 20 pictures, 28 sheets, 14 buttons |
| Shadows | Three soft layers, 2 to 10% black | None. Light comes from inside the glass |
| Motion | 0.25 s, one curve `(0.2, 0, 0, 1)`, and soft springs | The same length and feel |
| Card | One picture and 2 to 4 short lines | One picture and 4 short lines |
| Two views | List and map stay in step | The row under the sky and the list below stay in step |
| Listing page | Pictures first, then text left and one sticky box right | The same order |
| Filters | One window, and a button that says how many places it will show | The sentence is the filter: "PGs for anyone in both areas at any cost". Each choice opens a small sheet, and its button says "Show 7 PGs" |
| Phone | One card at a time, 3 things in the bottom bar, main button always there | The same |

**Where Airbnb is weak, and we must be better:** pop-ups and banners cover its content, names are cut off, prices need dates first, and nothing tells you about the deposit. We show no pop-ups, cut no names, show the real cost at once, and answer the deposit question first.

**Never:** cartoons, mascots, drawn houses or people, emoji, stickers, thick outlines, hard offset shadows, more than one accent, decorative fonts, lines under words, tick boxes, blue outlines around what is chosen, floating white form cards, tilted things, boxes inside boxes, wordplay in the interface, gradients on buttons or text.

## 3. The picture

- **On time:** full, warm light. **Late:** full, cool light. **Part:** warm, filled to the share that came back. **Nothing:** clear dark glass
- Always in that order, with the numbers and words under it on the large size. On the small size the text below says "9 of 12 got all of it back". For screen readers it is one image with one sentence
- 3 or more cases: panes. **0, 1 or 2 cases, or ratings switched off: one clear sheet of glass, no count,** and "No records yet"
- Skies: dusk, night, dawn, teal, plum, slate. Each PG gets one from its ID and keeps it. **A sky never says anything about the PG.** Two neighbours in a list never have the same one
- Up to 24 panes. With more cases, one pane is a share, and the text says so
- No photo look-alikes and no buildings. It is light and glass
- Quality: no visible steps in the sky, crisp edges at 1x, 2x and 3x, reflections that fade, warm light that stays warm and never turns orange or neon
- Draw each picture once and keep it. Only the large one moves. 20 on a page must scroll smoothly on a mid-price phone

My deposit uses the same glass: one pane for each month of rent. The sky follows the time left. When the money comes back, all panes fill.

## 4. Every screen

**The first screen of Find a PG, on computers.** Phones: `PHONE.md`

- PGs stand in a row by their real walking time. The chosen one is large and in the middle. Its name, how many got it back, the cost and the walk are below
- Move along the row by dragging, swiping, tapping a PG, the arrow keys, or two buttons at the edges. **Never take over up and down scrolling.** That always goes to the list below
- "Search" finds a PG by name, from every page. It shows results while you type
- With many PGs, the row shows about 9 at a time and the list shows all of them. The filter changes both
- It must fit without cutting anything at 1366 x 768 and 1280 x 720. On low screens the panes get shorter, not the text


| Screen | How |
|---|---|
| Find a PG | As above and as the pictures. The list has 4 columns on a computer and 1 on a phone |
| One PG | As the pictures. Then real cost, reviews, rules and facilities, questions, each with one heading, one answer, then details. After the first screen the section names and the main button stick to the top |
| Compare | 2 or 3 pictures on one waterline, then only the rows that differ. "Show what is the same" opens the rest |
| My deposit | As the picture: the amount, one sentence, the timeline, one next step. Then the white page with dates and proof |
| Sign up | The sky, one large pane that is yours, and one question at a time. No card, no form. `PHONE.md`, part 4 |
| Start, rent, leaving, refund, case file, reviews, settings | White, one column of at most 640 px, one question at a time, and a small picture where it helps |
| Owner and staff | The same system with no large pictures. Clear lists, fast, with equal requests grouped |
| Help, how it works, privacy, not found | Text first, very good typography |
| Loading, empty, error, offline | The same shapes. An empty state shows clear glass and one useful sentence |

**The landing page** is one place and seven scenes, see `DESIGN_PLAN.md`. Its lights are made up only where the words say so.

## 5. Motion, with GSAP

Quiet and exact. Nobody should say "nice animation". They should say "it feels good".

| Moment | Motion |
|---|---|
| Opening a PG | The panes glide from the row to their place on the PG's page, and the answer appears beside them, with `Flip`, 0.45 s. From the list, the picture grows into the sky. Back returns it to the same place |
| Moving along the row | The next PG grows as the last one shrinks, and they follow the finger. Let go, and it settles softly on one, 0.35 s |
| A picture appears for the first time | The light rises from the waterline in 0.7 s, pane by pane, once |
| A pane is touched | It brightens a little and shows its case |
| Changing a filter | Cards move to their new places with `Flip`, 0.3 s |
| Dragging the timeline on My deposit | The sky and the panes follow the finger. `Draggable` over the real range input |
| Rent saved | One more pane fills |
| **The money came back** | The one big moment: every pane fills, and the sky opens to morning. 1.2 s, and a tap skips it |

No fade-up on scroll, no parallax, no pinned scenes, no split letters, no bouncing. With reduced motion, everything is simply there. Plugins load after the page can be used. ShaderGradient may make the sky of the first screen move very slowly, like real light, if it stays smooth and matches the still picture. Text on the sky is measured against the lightest place it can stand on.

## 6. The skills, now for refinement

Really load them, one at a time.

| Skill | For |
|---|---|
| Taste Skill, with copywriting | The finish of each screen, and every line of text |
| Impeccable | `typeset`, `layout`, `quieter`, `clarify`, `polish`, then `critique` and `audit`. Not `bolder`, `overdrive` or `delight` |
| UI UX Pro Max | Forms, states, accessibility, charts |
| Hallmark | `audit` |
| Unslop | Find what still looks AI-made. Its answer may not be decoration |
| GSAP skills, Emil's skills | Section 5, and `DESIGN_ENGINEERING.md` |
| ShaderGradient | Only the sky of a first screen |
| Karpathy | Code |

A skill may not bring in a new art direction. If one says "be bolder", the answer is better light, type and spacing.

## 7. What never changes

1. Everything in `PROJECT_BRIEF.md`: features, privacy, scoring, ratings switched off in public
2. No invented PGs, people, numbers or reviews. No stock photos and no computer-made room photos
3. Contrast of 4.5 to 1, colour never the only signal, full use with a keyboard and a screen reader, targets of 44 px
4. Nothing in a picture mocks or accuses a PG
5. The first load stays under 200 KB

## 8. The test for every screen

A fresh reviewer agent that has not seen the code gets our screenshot at 390 and 1440 px, and answers:

1. **Is anything here childish, playful, loud or decorative?** If yes, take it out
2. Would a bank, a university and a design studio all put their name on it?
3. What does the eye see first, second, third? Is that the right order?
4. Is every edge aligned, and every gap from the scale?
5. Can a first-year student answer "will I get my deposit back?" in 5 seconds?
6. Beside Airbnb's nearest screen, logos covered: who wins on calm, clarity, type, detail and trust? Use the pictures in `.local/airbnb/` if Swastik added them

If 1 is yes, or 2 or 5 is no, or we lose calm, clarity or trust, change the screen and ask again. Report the real answers.

## 9. Steps

1. Stay on the branch `redesign`. Delete the three lab directions, their packages and fonts. `DESIGN.md`, `DESIGN_PLAN.md` and `CLAUDE.md` already describe this look
2. Build the tokens, `Lights.jsx` and the shared parts with all their states, and show them at `/parts` in development
3. Build Find a PG, One PG and My deposit in the real site, on computer and phone, with records and without. Also at 1366 x 768 and 360 x 640. Put your screenshots beside `design/light/*.jpg` and fix every difference that makes ours worse
4. Run section 8. **Then stop once and show Swastik**
5. After his yes, all other screens in the order of section 4, with `DESIGN_ENGINEERING.md`
6. Commit and push to `redesign` after every 2 finished code files, with Swastik as the only name. All tests pass each time. Change a test only when words or layout moved, never when a rule did
7. Merge into `main` only when Swastik says so
