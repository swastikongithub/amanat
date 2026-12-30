# Design engineering: how the new look must behave

`REDESIGN.md` decides how Amanat **looks**. This file decides how it **feels to use**. A beautiful screen that is slow, jumps or confuses is a failure.

**When to use it:** on every screen, from now on.

## 0. No hassle: the shortest way to each job

Swastik wants a world-class, hassle-free experience. Count the taps and the seconds from a fresh start. If a screen needs more, take something away.

| Job | At most |
|---|---|
| See if a PG gives deposits back | 0 taps on its page, 1 from the first screen. No account |
| Find one PG by name | 1 tap and 3 letters |
| Change the area or the cost | 2 taps, and the result is already there |
| Compare two PGs | 3 taps |
| Sign in | Once. You return to exactly where you were, with nothing lost |
| Start a record | 3 minutes. It saves itself, and you can stop at any step and go on later, also on another device |
| Save this month's rent | 2 taps |
| Know what to do next about my deposit | 0 taps. It is the one sentence on My deposit |
| Ask for the money back | 1 tap from My deposit |

- Never ask for something we already know, or can work out
- Never stop someone with a pop-up, a banner or "Are you sure?". Offer Undo
- Never show a page with nothing to do next
- One main button on each screen. Everything else is quieter
- Save as they go. Closing the tab by mistake loses nothing

## 1. Fast enough to trust

Many students have a mid-price Android phone and weak hostel Wi-Fi.

| Rule | Proof |
|---|---|
| Main content is there in 2.5 seconds, a tap answers in 200 ms, the layout moves 0.1 or less (LCP, INP, CLS) | Measure at 390 px, with the processor slowed 4 times and slow 4G |
| Every press shows something within 100 ms | Watch it slowed down |
| Going from a PG in the list to its page feels instant | Load the page on hover, focus or touch start |
| Grey loading shapes appear only after 200 ms, stay at least 400 ms, and have the size of the real content | No flash, no jump |
| Saving rent, a filter, a background or a reminder shows the result at once, with Undo if it fails | Turn the internet off in the middle |
| Sending a case, a claim, an amount that came back or a deletion waits for the server and says so | Never show success before it is true |

## 2. Motion with a budget

Feeling belongs in rare moments. Speed belongs in daily ones.

| How often | Examples | Motion |
|---|---|---|
| All day | Typing, staff queue, tabs, keyboard moves | None, or under 100 ms |
| Every visit | Filters, opening a PG, saving rent | 150 to 300 ms |
| Sometimes | Sheets, compare, changing the background | 250 to 500 ms |
| Once | First visit, first record, the day the money comes back | Go all the way, up to 1.2 seconds, and a tap skips it |

- **Everything can be interrupted.** Close it while it opens, change your mind halfway, tap five times fast. It continues from where it is, and never restarts, jumps or ignores the tap
- The state changes on the click. Motion shows the change and never holds it back
- Things grow from where they were pressed, and go back there
- Arriving slows down at the end. Leaving is faster than arriving
- One shared object links two pages: the PG that you pressed. Everything else stays quiet
- Every ease and length comes from the one motion file

## 3. Made for a thumb

- The main action sits in the lower third on phones. Targets are at least 44 px, with 8 px between them
- A dragged thing stays under the finger, keeps its speed when let go, and resists softly at the end
- Every drag also works with a tap and with keys. Say so with visible buttons, not a hint text
- Sideways movement never blocks scrolling up and down, or the phone's own back gesture
- Nothing needs hover. Nothing hides behind the keyboard, the notch or the phone bar

## 4. Easy to decide

- One question for each view, and the answer in the first line. Details open when asked
- Compare shows the **differences** first. Equal rows fold away
- The same fact looks the same everywhere: one form for a student, one for money, one for days
- Numbers use equal-width figures and Indian grouping (₹1,25,000). Dates name the day and say how far away it is
- Keep the choice: filters, sort, open section and scroll position live in the address and survive Back
- A first visit teaches by doing, with one line at the right moment. One short tour on My deposit, once for each person who is signed in, that asks first and never blocks the page (Swastik, 30 December 2026). No pop-up

## 5. Forms that nearly fill themselves

- Saving a normal month of rent takes 2 taps: last month's amount and today's date are already there
- The number keyboard opens for amounts. Dates offer "Today" and "Yesterday" first
- Never block a key, never grey out the main button without a reason next to it
- Errors stand beside the field, say how to fix it, and everything typed stays
- Ask for each thing only once in the whole site

## 6. Care at the hard moments

A student who is owed ₹14,000 is worried. Design three moments better than all others:

1. **Nothing has come back.** Calm, one next step, the date, what we will do and what we will not do
2. **Before sharing.** Show exactly what others will see, then ask
3. **It came back.** The best moment of the site. Then one easy question: "Add my result, so that the next student knows"

Never use pressure, guilt, fake urgency or a hidden choice.

## 7. One system

- Colours, type, spacing, corners, depth and motion are named tokens in one place. No loose values in a screen
- Each shared part has all its states built and shown together on one page, in development only: rest, hover, focus, pressed, loading, disabled, error, empty, long text
- Type and spacing scale smoothly between 320 and 1920 px. Parts react to their own space, not only to the screen
- Align by eye where geometry looks wrong: icons, ₹, big numbers
- Every gap comes from the scale, every edge lines up with another, at every width
- Large type has tighter letter spacing, small type normal. No single word alone on a last line
- Lines are at most 70 characters long. Text is never smaller than 15 px
- Zoom a screenshot to 300% and look at edges, icons, corners and shadows. Fix what is soft, uneven or one pixel off

## 8. Try to break it

Use believable worst cases, clearly fake: a 48-letter PG name, 1 student, 0 students, 200 PGs, ₹1,25,000, a deposit 143 days late, every fact unknown, Hindi and Punjabi words that are 40% longer, text at 200%, one hand, bright sun, no internet, reduced motion.

## 9. Skills for this

Load one at a time, as section 0 of `REDESIGN.md` says.

| Skill | When |
|---|---|
| `emil:emil-design-eng` | Before building the shared parts |
| `emil:choreograph`, `emil:gestures` | Opening a PG, the timeline, sheets |
| `emil:interrupt-ui` | When a screen moves |
| `emil:break-ui`, `emil:fix-layout-shift` | When a screen works |
| `emil:animation-performance`, `emil:review-animations` | Before each commit with motion |

They describe other tools too. Keep GSAP, and take the principle. Never add another motion library.

## 10. A screen is done when

This table is filled in with measured numbers, in `NIGHT_REDESIGN.md`:

| Screen | LCP | INP | CLS | Frames per second, slowed 4 times | Interrupt test | Worst-case test | Thumb test | Seconds to finish its one job |
|---|---|---|---|---|---|---|---|---|

Then real people. Swastik asks 5 students, one at a time, with no help: find a PG for ₹8,000, say if it gives deposits back, and save this month's rent. Where two of them stop, the screen changes.

Sources: Web Interface Guidelines (Vercel), Emil Kowalski's design engineering skills, Core Web Vitals (web.dev), WCAG 2.2 (W3C).
