# Craft: read this before you draw anything

**When:** before every new screen, part, state, picture or word, and before every change to how something looks. Also in every helper: a helper that touches the look gets this file first.

**Why:** Swastik, 25 December 2026: "each part of the project contains these generic ai slops". He found underlines, tick boxes, the switch, and the black ring around a focused button. The usual detectors find none of these. This file does.

**If files disagree:** Swastik's latest message, then this file, then `PHONE.md`, then the rest. See it at a glance: `design/light/not-this-but-this.jpg`.

## 1. What makes Amanat its own

Everything is made of four materials. If a part is made of something else, it is generic.

| Material | Means | Looks like |
|---|---|---|
| **Light** | Money that came back, something done, your touch | Warm `#FFE6BE` to `#FFC987`. Cool only for late |
| **Glass** | Something that you can press, or that waits for light | On white: `--fill`. On a sky: white at 14%, edge at 20%. Chosen: dark glass, `--ink` |
| **Sky and water** | The place. One first screen, or one small piece of the night | `scene.js`. A piece of the night is flat `--night` |
| **Plain words and large numbers** | The answer | Host Grotesk, ink, a lot of white around it |

Light comes from inside the glass, so **nothing has a shadow**. Blue `--act` is for the one main button on a white page, and for nothing else.

## 2. Before you draw: five answers

Write them in `NIGHT_REDESIGN.md`, one line each, before any code.

1. **Which question of the student does this answer?** No question: leave the part out.
2. **What would any AI draw here?** Name it: "a white card with three ticks", "a switch", "a grey pill". That drawing is now forbidden.
3. **Does a part from section 4 do it?** Then use that part, unchanged. No second version of anything.
4. **If not, which of the four materials answers it?** Draw it from that. If none fits, use words alone. Words are never slop.
5. **What did you take away?** At least one thing.

New is not the goal. A control must still be understood at first sight. Be different in the material, never in how it works.

## 3. Not this, but this

| | Never | Instead |
|---|---|---|
| **Controls** | A ring around a focused control, with or without a gap | It turns to dark glass and its words light up. Section 5 |
| | A switch, or the words On and Off | Two answers in one pane: "On the 5th", "Never" |
| | A tick box | Choices, two answers, or a button that says it |
| | A line under words | A pane, or words with a small arrow |
| | A blue outline on pale blue for what is chosen | Dark glass, white words |
| | A round grey arrow button | A square pane, 48, corners 14 |
| | A slider with small bars for the cost | Three real amounts |
| | A row of stars to press | Five small lights and a word: "Good" |
| | A pill, or a badge for its own sake | Nothing, or a word in the sentence |
| | A menu with three dots | The two or three actions, in words |
| **Surfaces** | A white card with a soft shadow, or a thin border | No box. Space, or one line. For the one thing beside the page: a piece of the night |
| | A list with blue or green ticks | The sentences, with a line between them. "Saved" as a word |
| | A grey or coloured box around each hint | The hint as a sentence, 15, `--soft` |
| | A box inside a box, or three equal cards in a row | One surface. Different sizes for different importance |
| | A glow, a blurred spot, glass blur, a gradient on a button or on text | Light only where money or touch is |
| | A picture in a ring to show that it is chosen | Its name stands on dark glass |
| **Showing things** | A thin round progress bar | One pane that fills from below, and the number |
| | Round score bars | The numbers, 25/32, with the word below |
| | Dots on a line for dates | A small light for each date: full, half, empty |
| | An icon in a coloured tile above a heading | The heading |
| | A big number with a small label, in rows of three | One number, and a sentence that says what it means |
| | A dark message that floats with a blue word | `--night`, no shadow, and Undo as glass |
| | Grey blocks that shimmer while loading | Clear glass and still shapes, after 200 ms |
| | A dashed outline for "nothing here" | One clear sheet of glass, and one useful sentence |
| **Layout** | Everything in the middle | One left edge. Only sheets and empty states are centred |
| | The same gap everywhere | 4 to 8 inside a group, 20 to 28 between groups, 64 or more between sections |
| | A small label above a heading, capitals, wide letters | The heading alone |
| | A bar that floats above the page | It belongs to the bottom edge, full width, like the water |
| **Motion** | Everything fades and slides up while you scroll | Nothing moves by itself, except light |
| | A bounce, a pulse, a shine, a card that lifts | Light rises, glass glides, 0.15 to 0.45 s, `--ease` |
| **Words** | "Seamless", "powerful", "Oops", "Let's go", exclamation marks | What happens, in the words of a class 8 student |
| | "Learn more", "Submit", "OK", "Continue" alone | "See all 12 deposits", "Save December's rent" |
| | A middle dot, a long dash or a typed arrow between words | A comma, a full stop, or a new line |

## 4. The parts

Exact values: `design/light/kit.css`. Shown in `parts.jpg`. **There are only these.** A new part needs Swastik's yes.

| Part | At rest | Touched, or mouse over it | Chosen or done |
|---|---|---|---|
| **Main button** | 54 high, corners 14, `--act`, white, 17/550. On a sky: white with `--night` | `--act-2`, 98% while pressed | Working: light fills the button from below, the words stay |
| **Pane** | 44 high, corners 12, `--fill`, 16/550, a small arrow if it opens something | Flat light `#FFE6BE` rises from the bottom edge, 0.25 s | "You are here": `--fill`, the others have no pane |
| **Words with an arrow** | 550, a small arrow behind | The arrow moves 3 px | |
| **Choices** | Panes 48 high, gap 8 | As a pane | `--ink`, white words. If several can be chosen: also a small tick |
| **Two answers** | One pane, 44 high, both answers in real words, `--soft` | As a pane | The dark half glides to the other answer, 0.25 s. On phones both halves are equally wide, under the question |
| **Input** | 54 high, corners 14, white, 1 px `--edge`, label above | Writing: `--warm-1` inside, 1.5 px `--ink` edge | Wrong: `--bad-wash` inside, 1.5 px `--bad`, and a sentence below that says how to fix it |
| **Row** | Full width, a line of `--line` between rows | Light rises behind the whole row | |
| **Piece of the night** | `--night`, corners 20, 28 inside, white words, lines of white at 16%. **At most one on a page** | Its controls are glass | |
| **Sheet** | White, corners 28, the page behind gets darker. No shadow | Follows the finger | |
| **Message** | `--night`, corners 14, no shadow, at the bottom | | Undo as glass |
| **Small light** | 10 x 34 for a date, 30 x 46 for a score, 9 x 26 for a step | | Full, half, empty |

## 5. Focus: when someone uses the Tab key

It cannot be left out. People who cannot use a mouse need to see where they are. **It never appears for a mouse or a finger.** So: `:focus-visible`, never `:focus`, except in an input.

| Where | What happens, at once and without animation |
|---|---|
| Any button, pane, choice or arrow on white | `--ink`, words `#FFE6BE`, and 4 px larger on every side in the same colour |
| The same on a sky, or on a piece of the night | `#FFE6BE`, words `--night`, 4 px larger |
| A chosen pane | The words change from white to `#FFE6BE`, and it is 4 px larger |
| A row | Dark glass behind the whole row, 12 px wider at both sides |
| A picture that opens something | 4 px of `--ink` directly at the edge of the picture. No gap |
| Words with an arrow | Dark glass behind them, 8 px around |
| An input | The same as while writing |

```css
/* No ring. The outline is unseen, but Windows high contrast needs it. */
:focus-visible{outline:4px solid transparent;outline-offset:0}
:is(.btn,.pane,.choice,.round):focus-visible{background:var(--ink);color:var(--warm-2);box-shadow:0 0 0 4px var(--ink)}
.on-sky :is(.btn,.pane,.choice,.round):focus-visible{background:var(--warm-2);color:var(--night);box-shadow:0 0 0 4px var(--warm-2)}
```

The 4 px stand outside the control and move nothing. Contrast: words 14.9 to 1, the new edge on white 18.1 to 1, on the night 14.7 to 1. On a light sky (soft, morning) use the version for white.

## 6. Where it is in the code now

Found on 25 December 2026. Fix each one everywhere, then delete its old style. When the table is empty, delete this section.

| In the code | Where | Becomes |
|---|---|---|
| `:focus-visible` with `outline:3px`, and all its copies | `app.css`: base, `.chip`, `.ck`, `.panes`, `.horizon`, `.card`, `.cost-slide`, `.star`, `.toast` | Section 5 |
| `.lnk`, `.add-light`, `.say u`, `.choice u`, `.back span`, `[aria-current]` with an underline, `.rupee.huge>.in:focus` | `app.css`. 71 lines in the pages use `.lnk` | Pane, or words with an arrow |
| `.ck`, `.tick`, `.ticks` | `CaseFile`, `Settings`, `Share`, `StaffStay`, `Start`, `WriteReview`, `SignIn`, `PgCard` | `PHONE.md`, part 3 |
| `.chip` with `--wash` and a blue edge, `.swatch` with a blue ring | `Field`, `Settings` | Choices, and a name on dark glass |
| `--s1`, `--s2`, `.side`, `.box`, `.paper`, `.tray` | `tokens.css`, `app.css`, the pages with something at the side | No shadow. `.side` is a piece of the night, or no box. `.tray` belongs to the bottom edge |
| `.pg-before .ic` in blue | `PgFacts` | Sentences with lines between them |
| `.cat i`, `.meter` | `PgReviews`, `UploadStatus` | Numbers. One pane that fills |
| `.round` with `border-radius:50%` | `FirstScreen` | Square pane |
| `.cost-bars`, `.cost-slide` | `Filters` | Any, and two or three real amounts from the data |
| `.star`, `.rate`, `.st` | `WriteReview`, `PgReviews` | Five small lights. In a review: "4.0 of 5" |
| `.note` | 45 places | A sentence. A box only for something that can cost money or a deadline |
| `[aria-busy]::after`, the short line under the words | `app.css` | Light that fills the button |
| `.leg`, `.seg`, `.now`, `.rail` of the old pages | `app.css`, "not redesigned yet" | They go with their page |

## 7. Before you show it

1. **Test, so that it cannot come back.** Write `client/src/lib/look.test.js`. It reads all `.css` and `.jsx` in `client/src` and fails on: `underline`, `outline` with a visible colour, `outline-offset` above 0, `type="checkbox"` or `type="range"` with a visible look, `border-radius` of 50% or 999px, `box-shadow` with a blur outside `Lights`, `backdrop-filter`, `dashed`, `uppercase`, `transition: all`, and `linear-gradient` outside the lights and skies. Every exception is a line in that file, with its reason.
2. **The detectors,** once for each screen: `npx impeccable detect client/src`, and on the running site. Hallmark's `sloplint.mjs`. They are right about contrast, overflow and spacing. Known false alarms here: they ask for a focus ring, for paper that is not white, and they may call the row of lights a decoration. It is the data.
3. **Cover the name.** Could this screenshot belong to another website? Point at the part that could, and draw that part again.
4. **Tab through the page** from top to bottom, once on white and once on a sky. You always know where you are, and nothing has a ring.
5. **Squint.** One thing leads. If two things lead, one is wrong.
6. **Look at it beside its picture** in `design/light/`, at 1440 x 900 and 390 x 700.
7. One round of fixes. Then show Swastik.

## 8. When Swastik says that something looks generic

He is right about how it feels, also when no rule names it.

1. Find every place with the same thing, not only the one he showed.
2. Add a line to section 3: what it was, and what it is now.
3. Change the part once, so that it changes everywhere.
4. Add it to `look.test.js`.
5. Show him the part before and after, in one picture.
