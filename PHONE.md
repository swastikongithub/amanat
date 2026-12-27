# Phone: calm, one thing at a time

Swastik, 25 December 2026, about the phone version that was built: "feels so scuffed, doesn't give professional feel", "everything seems congested, like everything just got dropped at one place", "underlines under text is the clear marker of ai slop", and about sign-in: "look ai slop too, look at the tickboxes, fix it completely".

**For phones, this page wins over every other file except `CRAFT.md`.** The pictures in `design/light/` are already redrawn. For the controls in part 3 and for sign-in in part 4, it wins on computers too. The rest of the computer layout stays as it is.

## 1. What went wrong

Find a PG had 17 things on its first screen: name of the site, Search, All 12, a filter in two lines, the lights, a note, the PG's name, the answer, two facts, two arrows, two buttons, a list title, a sort link and the bar. Each was fine alone. Together nobody knows where to look.

The pictures were part of the cause: they were 844 px high. A browser on a phone takes about 140 px for its own bars, so in real use it was even tighter. **Design and test at 390 x 700, then 360 x 640 and 412 x 780.**

## 2. The rules

1. **One question per screen.** Find a PG: "Which one?" One PG: "Do they give it back?" My deposit: "Where is my money, and what do I do now?"
2. **At most 3 groups on the first screen,** and one main button. Bars at the top and bottom do not count
3. **Room.** 4 to 8 px inside a group, at least 20 between groups, 64 between sections on white. Side margin 20 everywhere
4. **If it does not fit, move it down or into a sheet.** Never make it smaller, never close the gaps. On low screens only the panes get shorter, down to 120 px
5. **At most 2 lines of text together** on a sky. One size of large type, one of normal type
6. **White sheet over the sky,** corners 28, on One PG and My deposit. Its first line is always in view, so everyone sees that more comes
7. **A number, one line, one control.** That is a section on white. Tables, bars and lists of everything open in a sheet
8. Text 17, notes 15 or 16, names in the bottom bar 13. Everything you press is at least 44 px high

## 3. Glass, instead of underlines

**No line under words, anywhere on the site. Also not on hover, not for the current page, not in the footer.**

In Amanat light stands behind glass. So a control is glass too:

| | Looks like | Used for |
|---|---|---|
| **Pane** | 44 high, corners 12, `--fill`, 16/550, 16 px at the sides, a small arrow if it opens something | "See all 12 deposits", "Finish later", "Read all 4 reviews" |
| **Pane on a sky** | White at 14%, 1 px edge of white at 20%, a slightly brighter top edge | The choices in the filter sentence on computers, "Compare" |
| **Pane that opens a list** | The same, with an arrow that points down | "Most deposits returned first", "English" |
| **Words with an arrow** | 550, no pane, a small arrow behind | Inside or under a sentence: "What we keep" |
| **Where you are** | The page's name on a pane, 40 high. The others have none | Menu, section names, staff |
| **Row** | The whole row, an arrow at the right edge | "Compare with another PG" |

**Touched: clear glass opens around the words** (Swastik, 26 December 2026: no yellow under the mouse). From 6 px inside to the edges, 0.25 s, `cubic-bezier(.2,0,0,1)`, and away in 0.15 s. On a computer on hover, and on a phone while pressed. One layer behind the words, so that it can turn round at any moment. On white it is `--ink` at 7%, on a sky white at 14%. With reduced motion the colour changes at once.

It is one component, `Pane`, and it replaces every `.lnk`. The main blue button does not fill with light. Reached with the keyboard, a control turns to dark glass: `CRAFT.md`, part 5. In long texts, such as Privacy, a link is `--act`, 550, with a small arrow. Colour alone is never the only sign.

A filled box that is not a control has corners 20 and never an arrow. Reviews have no box.

### No tick boxes, and no blue outlines

There is no tick box anywhere in Amanat. What replaces it depends on the question:

| The question | Control | Where it is now a tick box |
|---|---|---|
| Choose one or more | **Choices:** panes 48 high, corners 12, `--fill`. Chosen: `--ink` with white words. No outline, no `--wash` | `Start.jsx`: what was promised. "I have no agreement" is one more choice, and it clears the others. `CaseFile.jsx`: what goes in the file |
| On or off | **Two answers in one pane,** in real words: "On the 5th" and "Never", "7 days before" and "Never", "Keep longer" and "Delete after 24 months". The days come from `rules.js`. See `.ei` in `kit.css`. No switch | `Settings.jsx`: reminders, keep my files longer |
| "Is this true?" | **The button says it,** with the sentence above it: "Everything here is true. Send my case" | `Share.jsx` |
| A question with two answers | **Two equal panes** | `WriteReview.jsx`: "I still live there", "I have left" |
| Add to a comparison | **A pane:** "Compare", and when it is added, `--ink` with "Added" | `PgCard.jsx`, on computers only |
| Staff check one paper or one month | **A pane in the row:** "Looks right", and when it is chosen, `--ink` with a small tick | `StaffStay.jsx`, `OwnerCase.jsx` |

They stay real inputs or buttons for the keyboard and for screen readers: `radio`, or `aria-pressed`. Only the look of a browser's tick box goes. Blue is for the one main action on white, and for nothing else.

## 4. Sign in, on phones and computers

Pictures: `signup-computer`, `signup-age-computer`, `signup-keep-computer`, `signup-phone`, `signup-age-phone`, `signup-keep-phone`.

No card, no form, no tick boxes. The whole screen is the sky, with **one large pane that is yours**. It is almost empty, and each step puts light in it: 4%, 34%, 67%, and full when you are in. Then night becomes dawn, and the pane opens like a door to the page they were going to (Swastik asked for something creative here, 27 December 2026).

| Screen | Says | Controls |
|---|---|---|
| Start | "Keep proof from the first day" | "Start my record" in white, and "Sign in" as glass |
| Step 1 of 2 | "Are you 18 or older?" | Two equal panes: "Yes, I am", "No, I am younger". Neither is suggested |
| Step 2 of 2 | "This is what Amanat keeps", three facts, "Read all of it" | "Continue, and you agree to this." with "Continue with Google", and "Not now" |

- **"Sign in" goes straight to Google only where somebody has signed in before** (Swastik, 27 December 2026). In a new browser the two steps come first, so nobody is asked for their age after Google. The browser keeps `amanat.beenIn`, and never who it was. Birthdays are not asked from Google
- Under 18: "You can look at every PG, but not keep a record yet", and "Find a PG". Nothing is saved
- Back keeps the answer. Closing returns to the page they came from
- The sentence about agreeing always stands directly beside or above the Google button. The three facts must be true: check them against what the server does
- For the button that opens Google, follow Google's own rules for that button, with its logo. The sketch only shows its place
- **The server needs one small change.** `POST /google/start` accepts today only `{ adult: true, consent: true }`. Add a third kind, `{ signIn: true }`, for "Sign in". On the way back, it signs in only an account that exists and has `consentAt`. If there is none, save nothing, and open step 1 with "There is no record for this Google account yet". Never change `consentAt`, `consentVersion` or `adultConfirmedAt` of an existing account. New accounts still need both answers, checked on the server. The text has changed, so give `consentVersion` a new value. Write the tests first
- The words of step 2 are waiting for the lawyer's check, as the other legal texts are

## 5. The screens

### Find a PG: `find-phone`, `find-phone-scrolled`, `find-phone-no-records`, `find-phone-small`

- **No row of PGs under one sky on phones.** That stays on computers. Here it is a list of large pictures: one fills the screen, the next one looks in
- Top: "12 PGs near LPU", "Each light is one student", and Search as an icon with a name for screen readers. Then one field that says what is chosen. It opens the sheet with all filters and the order
- A card is 424 high, corners 26. The PG's name is at the top of the sky. Below the waterline: how many got it back, then cost and walk. Nothing else. The whole card is the control
- With no records: "No records yet", cost and walk, and the order is the shortest walk
- No arrows, no "See this PG", no "Compare", no key to the colours. Those colours are explained on the PG's page
- Pressed, the card gets 98% size. Then its sky grows into the first screen of the PG with `Flip`, 0.45 s, and Back returns it to the same place

### One PG: `pg-phone`, `pg-phone-scrolled`, `pg-phone-no-records`, `pg-phone-small`

- Sky: Back, Share, the name, the answer in two lines, the lights. **No other text on the sky**
- White sheet: the four counts, 2 by 2. They are also the key to the colours
- Bar at the bottom: the cost, and "I'm moving in". The bar of Find a PG is not shown here
- Then, in this order: the wait and all deposits, the real cost, reviews, rules, questions, compare. One control each
- No section names that stick to the top on phones
- All deposits, in a sheet: one row for each, "₹14,000 back after 20 days", and below it "Paid ₹14,000, left in 2026". No table with 4 columns. The deposit rating and how it is worked out are here too
- Real cost: the parts are in a sheet. Reviews: the five bars and all reviews are in a sheet
- No records: "No records yet", one clear sheet of glass, then four facts, then "Lived here? Be the first light"

### My deposit: `deposit-phone`, `deposit-phone-scrolled`, `deposit-late-phone`, `deposit-back-phone`, `deposit-phone-small`

- Sky: the PG's name, the amount, one sentence, the lights, one button. Settings is the icon at the top
- The timeline with arrows stays on computers. On phones it is the list "Your dates" on the white sheet
- Late: "32 days" is the large text. Back: the morning sky and full lights

### Other

- `filter-sheet-phone`, `rent-sheet-phone`: the main button stays in view, and long sheets scroll behind it
- `states-phone`: loading, nothing found, error, offline
- Compare on phones: two PGs beside each other, one question per row, and a sheet to choose the PGs
- Bottom bar: 66 high, an icon and a word. House, three lights, question mark. The magnifying glass is only for Search
- `start-phone`, `search-phone`: the same rules

## 6. Is it calm? Check before you show it

- [ ] At 390 x 700 you can count at most 3 groups and one main button
- [ ] Someone who sees it for 2 seconds can say what it is about
- [ ] No two different groups are closer than 20 px
- [ ] `grep -rn "underline" client/src` finds nothing, and no page shows a tick box
- [ ] Beside its picture in `design/light/`, it is as calm and as finished
- [ ] The computer layout at 1440 x 900 has not changed, except for the controls and sign-in
