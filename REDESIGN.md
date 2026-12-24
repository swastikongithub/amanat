# Redesign: extreme creativity

Swastik looked at the site and said: "the ui doesnt look good at all, looks very basic", "not more, extreme creative", "and use gsap". The features are right. The look is not.

**This file replaces the look rules in `CLAUDE.md`, `DESIGN_PLAN.md` and `DESIGN.md`.** Read it again after every compaction.

## 0. Keep the conversation small

The first try filled the memory of the conversation three times in a row and stopped. All the skills, the old design file and the word list do not fit together. So work like this. It also replaces "load everything at the start" in `CLAUDE.md`.

1. **The main conversation only leads.** It reads this file, `PRODUCT.md` and `NIGHT_REDESIGN.md`, hands out work, and checks results. It loads no design skills
2. **One helper agent for each direction, one after another, never at the same time.** Later, one for each group of 2 or 3 screens. Each has its own memory. Tell it which sections of this file to read, which files to change, and which skills to use. It answers in 15 lines or fewer: what it built, what failed, which skills it really loaded
3. **A helper loads one skill at a time**, uses it, writes its decisions into `NIGHT_REDESIGN.md`, then goes on to the next. Never load two of the long ones together: Unslop, Hallmark, UI UX Pro Max, GSAP plugins, GSAP ScrollTrigger
4. **Never open these whole:** `design/Site.dc.html`, `client/src/i18n/en.json`, `package-lock.json`, `client/dist/`, `test-results/`, `.local/`, `NIGHT_LOG.md`. Search in them, and cut long lines to 200 characters. The old design is replaced, so its file and pictures are hardly needed
5. Read at most 200 lines of a file at once, and only the section you need of `PROJECT_BRIEF.md`
6. Print only the last 20 lines of tests, builds and installs
7. Look at one screenshot at a time, as a JPEG no wider than 1000 px, of one screen's height and not the whole page
8. `NIGHT_REDESIGN.md` holds the progress: done, next, decisions. Update it after every step, so that a restart loses nothing. It stays off GitHub

## 1. Why it came out basic

- The old rules told you to. "The look is approved: do not replace it." "Public, owner and staff pages stay plain." "No page-load animations." "Use the skills to build it well, never to replace it." Hallmark and Impeccable also read `DESIGN.md` as a locked system, so they could only tidy.
- Find a PG is a white page with four dropdowns and a table
- One PG is headings, hairlines and grey notes
- Compare is a plain table
- The owner page is 20 identical rows
- Every page is a header, a title, lines and the same footer. Only My deposit and sign-up have a character
- Nothing moves, nothing surprises, and you could swap the logo for any other site's

## 2. What is free now, and what is not

**Free:** palette, typefaces, layout, navigation, header, footer, phone bar, shapes, shadows, depth, texture, illustration, 3D, tone of the words, page transitions, scroll effects, and every rule in sections 4 and 5 of `DESIGN_PLAN.md`.

**Raw material that Swastik likes:** the moving colour gradients, the huge number on My deposit, the sign-up posters, and phone screens that feel like an app. Push them much further, or build something better on top.

**Never changes:**

1. Everything in `PROJECT_BRIEF.md`: features, privacy, ratings switched off in public, scoring, and who may see what
2. No invented PGs, reviews, numbers or people. No stock photos and no computer-made room photos
3. A PG's look comes only from checked data. No smoke, cracks, skulls or jokes about a PG or its owner. That would be an accusation
4. With 0, 1 or 2 cases, show no bar, no windows lit and no counts
5. Text contrast of 4.5 to 1, colour never the only signal, everything usable with a keyboard and a screen reader
6. Readable Hindi and Punjabi partners for any new typeface, with the ₹ sign, hosted by us, free to use
7. **The landing page is still not built.** Swastik has his own ideas for it

## 3. Three directions, built for real

Do not describe them. **Build all three as working screens** with the test data, on a branch called `redesign`, at `/lab/a`, `/lab/b` and `/lab/c`, in development only. For each one build Find a PG, One PG and My deposit, on computer and phone.

They must differ in layout, type, colour, navigation and motion. If two of them share a page structure, start one again.

### A. The street

Find a PG is not a list. **It is the street outside LPU.**

- The street starts at the LPU gate. Law Gate runs one way, Green Valley the other. **How far along a building stands is its real walking time.** Unknown times stand at the end, marked "Distance not known yet"
- Every PG is a building drawn in code. **Every window is one student.** Its light says what happened to the deposit: on time, late, in part, nothing. Fewer than 3 cases: an outlined building with no lights
- The sky is the moving gradient, and it follows the real time of day in Punjab: dawn, noon, dusk, night. At night the windows are the light on the page
- Drag, swipe, scroll or use the arrow keys to walk the street. Changing a filter makes the other buildings fold flat, and the rest close up
- Pressing a building walks you up to it: it grows until it fills the screen and **becomes the PG page**. Each question is one floor. Scrolling climbs the building, and a small lift at the side shows the floor and works as the menu
- "What will I really pay?" prints as a paper bill: the advertised rent first, then each extra lands on it
- Compare puts three buildings on one ground line, floor beside floor
- My deposit is your own window. Dragging the timeline runs the sky from the day you paid to today. Each month of rent lights one more window. Late turns the whole sky to ember, with the days late as the biggest thing on the page. When the money comes back, every light goes on
- An owner sees their own building, with the windows that wait for an answer glowing, and equal requests stacked into one
- A page that does not exist is an empty plot
- Say once, in small print, that the buildings are drawings and not photos

A "List" button shows the same PGs as a beautiful list, for speed and for screen readers. It must be as designed as the street.

### B. Money you can touch

Type and paper, at huge scale. The deposit is a thing: a note, a passbook, a stamped receipt that ages, tears, gets stamped "Late" and is finally handed back. PGs are tickets you pull from a stack. Sharp, physical, a little funny. No illustration of buildings at all.

### C. Yours

The boldest idea that you can defend, and neither of the above. Decide what a design studio would show to win an award with this subject. Write one sentence on why only Amanat could look like this.

## 4. GSAP

Install `gsap` and `@gsap/react`. All plugins are free. Load each official GSAP skill when its part begins: `gsap-react`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-performance`.

| Moment | Use |
|---|---|
| A PG in the list becomes its page, filters rearrange, compare | `Flip` |
| Climbing the page, pinned scenes, the bill printing | `ScrollTrigger` with `scrub` and `pin` |
| Walking the street, the timeline on My deposit | `Draggable`, `Inertia`, `Observer`. The real range input stays underneath |
| Big headings and amounts | `SplitText`, digits that roll |
| Drawing buildings, stamps, lines, changing shapes | `DrawSVG`, `MorphSVG`, `MotionPath` |
| Our own feel, used everywhere | One `CustomEase` set, in one file |

**One conductor.** Write the site's motion once, as a small set of named timelines, and reuse them. No fade-up on every section, no hover lift on every card. Motion must tell something: where I came from, what changed, how much, how late.

- Use `useGSAP` with a scope, and clean everything up when a page changes
- `gsap.matchMedia()`: with reduced motion, show the finished state at once, still beautiful
- Never make someone wait. Buttons work during every animation. A first visit may take 1.2 seconds to open, later pages 0.4
- Animate only `transform` and `opacity` where possible. Smooth on a computer slowed down 4 times
- The first load stays under 200 KB. Load GSAP plugins, ShaderGradient and three.js after the page can be used
- Keep ShaderGradient, now on any page where it earns its place

## 5. All the skills, in creative mode

Load the real skills, not from memory, one at a time as section 0 says. Last time they only checked. **This time they design.**

| Skill | Now use it for |
|---|---|
| UI UX Pro Max | `--design-system` searches for each direction: style, colour, type, motion |
| Taste Skill | Its art direction and design experiment, one for each direction. `taste-copywriting` for every new line |
| Hallmark | `redesign`, asking for a **custom** direction, not one of its themes |
| Unslop | Full redesign, not polish. Take the character from the product |
| Impeccable | `shape`, then `bolder`, `overdrive`, `typeset`, `colorize`, `layout`, `animate` and `delight`. After that `critique`, `audit`, `polish` |
| ShaderGradient | Skies, light and depth |
| GSAP skills | All motion |
| Karpathy, Ponytail | **Code only.** They keep the code small. They have no say in the look, and never make a design plainer. Load Ponytail after Swastik has picked a direction |

If a skill asks a question, answer it from this file. If skills disagree, take the bolder option that still meets section 2.

## 6. The "is it still basic?" test

Look at real screenshots at 390 and 1440 px. For each screen, a fresh reviewer agent that has not seen the code answers:

1. Cover the logo. Could this be any other site?
2. What do you remember after 5 seconds?
3. Is it a title, then a box, then a table or rows?
4. Would you send a screenshot to a friend?
5. Can a first-year student find a PG and its answer in 10 seconds?

If 1 or 3 is yes, 2 is "nothing", or 4 or 5 is no, **redo the screen. Do not polish it.** Extreme and confusing is also a failure.

Test every screen in two modes: ratings on, and **ratings off, which is how the site will launch.** With no lights and no stars it must still look extraordinary.

## 7. Steps

1. Make the branch `redesign`. Rewrite `DESIGN.md` so that it no longer locks the old look and points to this file. Change the lines in `CLAUDE.md` that say the look is approved
2. Build the three directions. Run section 6 on each, and redo what fails
3. **Stop once.** Give Swastik the three addresses, the commands, screenshots for computer and phone, and your own favourite with one reason. Wait for his choice. He may mix them
4. Write the chosen look into `DESIGN_PLAN.md` and `DESIGN.md`, and delete the other two
5. Redesign **every** screen in this order: Find a PG, One PG, My deposit, compare, sign-up, start a record, rent, leaving, refund, case file, reviews, one owner, settings, information pages, not found, loading, empty, error and offline states, owner pages, staff pages. Staff pages share the world but stay fast to work in
6. Commit and push to `redesign` after every 3 to 4 finished files, with Swastik as the only name. All tests pass each time. Change a test only when words or layout moved, never when a rule did
7. At the end, run every test, show before and after pictures of each screen, and give the skills report. **Merge into `main` only when Swastik says that he likes it**
