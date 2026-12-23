# Amanat: design plan

Version 5, for the **website**. Every screen in version 1 of the product is now designed. Read it with `PROJECT_BRIEF.md`: the brief decides what the product does, and this file decides how it looks and behaves. The screens are on the first seven pages of the "Amanat app design" canvas. The pages whose names start with "Old" are earlier attempts: do not build from them.

## 1. The aim

**A student who has never seen the site can tell in 5 seconds whether a PG gives deposits back, and can finish any task without help.**

People come here to get something done, so ease comes first and style second. "Better than Airbnb" is a target to test (section 9), not a claim.

### What was wrong before

| Problem | Now |
|---|---|
| A stripe chart people had to decode | One plain sentence, then a bar with written labels |
| Big text everywhere | One big number per page at most: the deposit amount |
| Gradients picked by hand on each screen | One background system, set in one place, with text that is always readable |
| A slider that hid the next step | The timeline always shows today, one clear button, and "Back to today". The full list of dates is below it |
| Pages lined up differently | One grid for every page |

## 2. The idea

**Every question a student has is a heading, and the answer is the first line under it.**

- Will I get my deposit back? *9 of 12 students got all of it back. The typical wait was 24 days.*
- What is it like to live there? *3.9 out of 5, from 4 students who proved their stay.*
- What will I really pay each month? *₹7,850, not the ₹7,000 they advertise.*

The proof sits directly under the answer. The one signature element is the **record bar**: one block for each student, coloured by what happened to their money.

## 3. The grid

Alignment is checked against this, on every page.

| | Phone (up to 760 px) | Tablet (to 1040 px) | Computer |
|---|---|---|---|
| Side margin | 16 | 24 | 24, content at most 1200 wide |
| Columns | 1 | 1 | Main column, plus 360 px at the side |
| Gap between the two | 40 below | 40 below | 72 |

- The logo, headline, search box, results and footer share the same left and right edges
- Column headings and the values under them use the same grid, never separate widths
- All first lines in a result row share one baseline, and so do all second lines
- Spacing comes from 4, 8, 12, 16, 20, 24, 32, 40, 48, 72. The only exceptions are small optical fixes, such as moving the last star 9 px so its shape meets the edge

Use container queries, as the canvas file does, so a block adapts to the space it has.

## 4. Visual system

### Colour

| Token | Hex | Used for |
|---|---|---|
| `--paper` | `#FDFDFF` | Page and inputs |
| `--ink` | `#10161D` | Text, stars, review bars, **main buttons** |
| `--soft` | `#4C5672` | Second lines and notes |
| `--line`, `--line-2`, `--edge` | `#DDE3F0`, `#C6CEE2`, `#7C87A6` | Dividers, boxes, input borders |
| `--mist` | `#F1F6FC` | Owner replies |
| `--blue` | `#2746C7` | "All back on time", ticked boxes, chosen options |
| `--blue-pale` | `#A9BEFA` | "All back, late" |
| `--rust-pale` | `#FFBE94` | "Part back" |
| `--rust` | `#D9481A` | "Nothing back" |
| `--blue-wash` | `#E3F0FF` | Panels and chosen options |

Main buttons are ink, not blue, so they work on every background.

Colour is never the only signal. Every bar has the same facts in words beside it.

### Type
**Familjen Grotesk**, with **Mukta** for Hindi and **Mukta Mahee** for Punjabi.

| Role | Size and line | Weight |
|---|---|---|
| Deposit amount | Up to 252, phone up to 108. It shrinks to fit longer amounts | 500 |
| Home headline | 64/64, phone 46/46 | 500 |
| Sign-up headline | 48/50, phone 32/35 | 500 |
| Status on My deposit | 40/42, phone 36/38 | 500 |
| Page title | 40/44, phone 36/38 | 500 |
| Question heading | 28/32, phone 25/30 | 500 |
| The answer | 21/30, phone 19/28 | 400 |
| Name or figure in a row | 21/28 | 600 |
| Body, buttons, inputs | 17/26 | 400 or 600 |
| Notes | 15/22 | 400 |

Nothing is smaller than 15 px. Numbers use equal-width figures so columns line up.

### Shape
Inputs and buttons have 14 px corners and are 44 to 52 px tall. On phones, main buttons are 56 px tall, full width, with 16 px corners. Boxes have 20 px corners. Sheets have 28 px corners. No shadows and no cards inside cards. No small labels above headings, no emoji.

### Backgrounds

Every background is three colours: main, edge and glow. Keep them in one file. Adding a line there adds a gradient to the whole site.

| Name | Main | Edge | Glow | When |
|---|---|---|---|---|
| First light | `#F0FBFF` | `#C7E0FF` | `#FFFFFF` | The day you pay |
| Sky | `#D3EEFF` | `#9CCBFF` | `#F4FEFF` | Living there. Also the landing page and Settings |
| Lilac | `#DCE8FF` | `#B4D0FF` | `#FCEAF3` | Notice day |
| Deep sky | `#C4E1FF` | `#84B8FF` | `#EAF6FF` | Moved out, waiting |
| Dusk | `#FFDCC8` | `#C9D6FF` | `#FFF3EA` | Due day |
| Ember | `#FFC4A6` | `#FF8C63` | `#FFDCCB` | Late |
| Clear | `#F4F8FF` | `#E2ECFF` | `#FFFFFF` | It came back |
| Night | `#3353D2` | `#2746C7` | `#3E5FDC` | Only if someone picks it |

Rules:
1. **Text colour is worked out, never typed.** Compare ink and paper text against all three colours and the shades between them, and use whichever reads better. If neither reaches 4.5 to 1, soften the colours until one does. Tested on 300 random gradients: the lowest was 4.5 to 1.
2. **Late is always Ember**, whatever background someone picked.
3. Students can change the background in Settings: by date, one fixed gradient, or three colours of their own.
4. Changing from one gradient to another takes 0.7 seconds.
5. The gradient fills the whole first screen on the landing page and My deposit. On other student pages it is only a strip behind the header. Public, owner and staff pages stay plain.

**Two layers.** A light CSS version (registered colour properties and two drifting glows) is always there, on every device. On computers 760 px or wider, ShaderGradient fades in on top, on the landing page and My deposit only. It is about 346 KB compressed, so load it after the page is usable, never on phones, with reduced motion or with data saver, and stop it when the page changes or scrolls away. Draw it at about a tenth of the size and scale it up with a soft blur: that hides its hard edges and is far less work for the laptop. Use brightness 1.25, so the colours on screen match the colours in the file.

### My deposit
- The amount, the status in words, one main button and the timeline. On phones this fills the screen, and the button sits under the timeline near the thumb.
- Dragging the timeline shows what happens at each of the 7 moments, and the background changes with it. "Back to today" is always one tap away.
- The timeline is a normal range input, so it works with a keyboard and a screen reader.

### Sheets
Short jobs open over the page: saving the rent, and reading the message to the owner. On phones they come up from the bottom, on computers they sit in the middle. Use the browser's own `<dialog>`, so Escape, focus and the backdrop work without extra code.

### Sign up
Six tall posters, one for each moment of a deposit, with ₹14,000 running across them. Hovering, tapping or tabbing to a poster opens it and says what Amanat does at that moment. The posters use only CSS. On phones the form is a white sheet over them.

### Phone bar
"Find a PG" and "My deposit" stay at the bottom. Hide the bar on a PG's page, sign-up and the record steps, which have their own button.

## 5. Pages

Every screen below is on the canvas. "Stage" is the build stage in `PROJECT_BRIEF.md`.

### Public (canvas page: Website)

| Screen | Address | Its one job | Stage |
|---|---|---|---|
| Landing page | `/` | Explain the site through one real example, and start a search | 1 |
| Find a PG | `/pgs` | Filter, sort and pick | 1 |
| One PG | `/pgs/:id` | Answer the questions, then "I'm moving in here" | 1 |
| Compare | `/compare` | Up to 3 PGs side by side | 1 |
| One owner | `/owners/:id` | Show all PGs run by the same person | 5 |
| Add a missing PG | `/pgs/new` | Send a name for checking | 1 |
| Sign up or sign in | `/signin` | 18+ check, consent, then Google | 1 |
| How it works, Help, Privacy and terms, Not found | `/how`, `/help`, `/privacy`, `*` | Explain and recover | 1 |

### Student (canvas page: Student pages)

| Screen | Address | Its one job | Stage |
|---|---|---|---|
| Start a record, 5 steps | `/me/start` | PG, money, promises, proof, room photos | 2 |
| My deposit | `/me` | The next step. States: just started, living there, waiting, late, back | 2 to 4 |
| Saved proof, Room photos | `/me/proof`, `/me/photos` | Add, view and delete files | 2 |
| Rent | `/me/rent` | Save this month in under 20 seconds | 3 |
| Leaving, Last day | `/me/leaving`, `/me/last-day` | Notice date, photo comparison, cuts | 4 |
| Refund, Case file | `/me/refund`, `/me/case-file` | Four steps to ask for the money, and one PDF | 4 |
| Add a case to the record | `/me/share` | Show exactly what is shared, then send | 5 |
| Write a review, My reviews | `/pgs/:id/review`, `/me/reviews` | Write, hide, publish, answer questions | 5 |
| Settings | `/me/settings` | Language, background, reminders, data, sign out | 2 |

### Owners and staff

| Screen | Address | Its one job | Stage |
|---|---|---|---|
| Claim a PG | `/owners` | Name, then a code from our call | 6 |
| Owner page, Reply to a case | `/owner`, `/owner/cases/:id` | Answer cases, stays and reviews | 6 |
| To check, Check one case | `/staff`, `/staff/cases/:id` | Decide with a reason | 5 |
| PG list | `/staff/pgs` | Import, edit, set status | 1 |
| Messages, Activity log | `/staff/messages`, `/staff/log` | Approvals, and who did what | 4, 5 |

**Staff pages need their own sign-in.** The "Staff" link in the footer is only there so the preview can be clicked through. Leave it out of the live site.

**Photos.** The room pictures on the canvas are computer-made samples. Never use them on the live site. A PG with no student photos shows "No photos yet", as Chhatri House does on the canvas.

## 6. Making it easy

1. **Start inside the task.** The search and the first results are on the first screen.
2. **Short lists.** At most 4 filters. No account needed to look.
3. **Plain words.** "Got it all back", not "recovery rate". About a Class 8 reading level.
4. **One main button per page.** On phones it stays at the bottom of a PG's page.
5. **Reuse what they gave us.** Saved proof fills the review form with one click.
6. **Errors help.** List what is missing at the top, link to each part, and keep everything they typed.
7. **No dead ends.** No results offers "Clear the filters". An empty record invites the first one.
8. **Be honest about risk.** Say that an owner may guess who wrote a review.
9. **Undo beats "Are you sure?"** Deleting a file or review can be undone. Only deleting an account asks first.
10. **Show before sharing.** A student sees exactly what the owner and the public will see before a case is sent.

## 7. States

| State | Rule |
|---|---|
| Loading | Keep the final layout with grey lines. No spinner in the middle of the page. On the canvas |
| No records | "We do not know yet", never a low score |
| 1 or 2 cases | "Not enough records yet". No bar and no counts |
| 3 or 4 cases | Counts and bar, no score, no list of single cases |
| 5 to 9 cases | Score marked "early" |
| Under 3 reviews | Show the reviews, no score |
| Upload | Real progress, and it continues after a dropped connection. A file that is too big says its size, the limit and what to do. On the canvas |
| Offline | Say when the list was saved. Saved stays can be read. New entries wait, then send. On the canvas |
| Load failed | Say whose fault it is, keep the filters, offer "Try again". On the canvas |

## 8. Quality bar

- WCAG 2.1 AA, full keyboard use, 44 px touch targets, 200% text size without breaking
- Main content in under 2.5 seconds on a mid-range Android phone with 4G
- First load under 200 KB of JavaScript, compressed, not counting the moving gradient, which loads later
- Buttons react in 150 to 250 ms. No page-load animations

## 9. How we'll know it is good

Test the canvas with 5 students before writing code. Do not help them.

| Task | Target |
|---|---|
| "Would you trust Patang House with your deposit? Why?" | Correct reason in 5 seconds, 4 of 5 |
| "What do the coloured blocks mean?" | 4 of 5 correct |
| Find the cheapest boys' PG in Law Gate | Under 30 seconds, 5 of 5 |
| Send a review | No help needed, 4 of 5 |
| "Who can see your proof?" | 5 of 5 correct |

If a target is missed, change the page, not the target.

## 10. Rules for Claude Code

1. Follow the canvas and this plan. Ask before changing the look.
2. Build in this order: tokens, backgrounds, grid, button, input, record bar, result row, sheet, timeline, then pages.
3. Put colours, sizes and spacing in one token file. No one-off values.
4. Use every skill listed in `CLAUDE.md`, at the moments it gives. If a skill disagrees with this plan, this plan wins.
5. All PGs and reviews on the canvas are invented. Never put them in the live database.
6. Check every page at 360, 390, 820 and 1440 px wide.
7. A page is finished only when its loading, empty, error and offline states work.

## 11. Credits

| Source | Licence |
|---|---|
| ShaderGradient by ruucm | Check its repository before release |
| Impeccable by Paul Bakaus | Apache 2.0 |
| Hallmark, Taste Skill, UI UX Pro Max | MIT |
| Unslop by Damir Sokolovsky (@heydamir) | CC BY 4.0, credit if its text is reused |
| Familjen Grotesk, Mukta, Mukta Mahee | Free on Google Fonts. Keep their licence files if you host them |
