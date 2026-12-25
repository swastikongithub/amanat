# Amanat: instructions for Claude Code

Amanat is a website that helps PG students near LPU get their security deposit back. Swastik Singh owns it and makes the decisions.

**Before you design, build or change anything that people can see, follow `CRAFT.md`.** It is loaded here in every session, and every helper that touches the look gets it first:

@CRAFT.md

## 1. Use every skill, all the way through. This is the most important rule

Swastik chose nine tools for this project. **Use all of them actively, from the first file to the last, not once at the end.** Skipping one means the work is not finished.

| # | Tool | Load it as | What it is for |
|---|---|---|---|
| 1 | Karpathy guidelines | `andrej-karpathy-skills:karpathy-guidelines` | Think first, change only what is needed, prove that it works |
| 2 | UI UX Pro Max | `ui-ux-pro-max:ui-ux-pro-max` | Forms, states, accessibility, charts |
| 3 | ShaderGradient | npm library, not a skill | The slow movement of the sky on a first screen |
| 4 | Impeccable | `impeccable:impeccable` | `typeset`, `layout`, `clarify`, `quieter`, `polish`, then `critique` and `audit` |
| 5 | Taste Skill | `taste-skill:design-taste-frontend`, `taste-skill:taste-copywriting` | The finish of a screen, and its words |
| 6 | Hallmark | `hallmark:hallmark` | `audit` |
| 7 | Unslop | `unslop:unslop` | Anything that still looks AI-made |
| 8 | GSAP | `gsap-skills:gsap-react`, `gsap-timeline`, `gsap-plugins`, `gsap-scrolltrigger`, `gsap-performance` | All motion. The library is `gsap` with `@gsap/react` |
| 9 | Emil Kowalski's skills | `emil:emil-design-eng`, `choreograph`, `gestures`, `interrupt-ui`, `break-ui`, `fix-layout-shift`, `animation-performance`, `improve-animations` | How it feels to use. See `DESIGN_ENGINEERING.md` |

If a tool was installed another way, its name may not have the part before the colon.

### When to use each one

Load **one skill at a time**, and let helper agents load them, not the main conversation. All of them together do not fit. See section 0 of `REDESIGN.md`.

| Moment | Use |
|---|---|
| Start of the work | Check that all skills are installed. Say which are missing |
| Before a screen | The pictures in `design/light/`, `DESIGN_PLAN.md`, then UI UX Pro Max |
| While building a screen | Taste Skill for the finish and the words. Impeccable `typeset` and `layout`. Emil's `emil-design-eng` for the shared parts |
| When something moves | The GSAP skills, then `choreograph` or `gestures`, then `interrupt-ui` |
| When the screen works | Impeccable, Hallmark, Unslop, `break-ui`, `fix-layout-shift`. Fix what they find |
| Before every commit | Review your own changes: is it correct, are errors, edge cases and all states handled, does it work by keyboard, is it tested. If something moves, also `emil:interrupt-ui` and `emil:improve-animations`. Only Swastik can start `/emil:review-animations`: remind him when you stop |
| End of every stage | The report below |

### Rules for using them

1. If a skill is missing, stop, name it, and give Swastik its command from section 2.
2. **Load the real skill** with the Skill tool. Load it again after a restart, or after the conversation has been compacted. Never work from memory of what it says.
3. **Never say you used a skill that you did not load.**
4. Fix what they find, or write one line on why not.
5. Work with no screen needs only Karpathy. Mark the rest "not needed: no screen changed".
6. With every commit, tell Swastik in one line which skills you used and what they changed.
7. **Finish every stage with this report.** A stage without it is not done.

| Tool | Loaded? | Used on | What it found | What changed |
|---|---|---|---|---|

### When a skill disagrees with the design

Order of authority: Swastik's latest message, then `PROJECT_BRIEF.md` (what it does), then `CRAFT.md` (nothing generic, and every shared part), then `PHONE.md` (phones, sign-in), then `REDESIGN.md` and `DESIGN_PLAN.md` (how it looks), then `DESIGN_ENGINEERING.md` (how it feels), then this file, then the skills.

**The look is chosen: "Light on glass".** Use the skills to make it finer, never to replace it:

- No new palette, font, theme or art direction. No houses, cartoons, painted signs or decoration. If a skill says "be bolder", the answer is better light, type and spacing.
- Keep the skies. A skill may call gradients AI-looking. Swastik chose them.
- Ignore Taste Skill's "at least eight sections" rule and UI UX Pro Max's advice to use TypeScript. This project uses plain JavaScript.
- Emil's skills also describe other animation libraries. Keep GSAP and take the principle.

## 2. Install the tools

Swastik runs these once, in PowerShell inside the project folder, then restarts Claude Code.

**Step 1. Keep AI names out of commits.** Run this before step 2, because step 2 adds to the same file:

```
New-Item -ItemType Directory -Force .claude
Set-Content .claude\settings.json '{ "attribution": { "commit": "", "pr": "", "sessionUrl": false } }'
```

**Step 2. Install the skills.**

```
claude plugin marketplace add multica-ai/andrej-karpathy-skills
claude plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
claude plugin marketplace add pbakaus/impeccable
claude plugin marketplace add Leonxlnx/taste-skill
claude plugin marketplace add nutlope/hallmark
claude plugin marketplace add heydamir/unslop
claude plugin marketplace add greensock/gsap-skills
claude plugin marketplace add emilkowalski/skills

claude plugin install andrej-karpathy-skills@karpathy-skills --scope project
claude plugin install ui-ux-pro-max@ui-ux-pro-max-skill --scope project
claude plugin install impeccable@impeccable --scope project
claude plugin install taste-skill@taste-skill --scope project
claude plugin install hallmark@hallmark --scope project
claude plugin install unslop@heydamir --scope project
claude plugin install gsap-skills@gsap-skills --scope project
claude plugin install emil@emilkowalski --scope project
```

Skip the lines for any tool that is already installed. Check with `claude plugin list`: all eight should say "enabled". They need Node 22 or newer, and UI UX Pro Max needs Python 3.

ShaderGradient and GSAP are npm packages inside `client/`. Both are approved, and both are already installed:

```
npm i @shadergradient/react @react-three/fiber three@0.169.0 three-stdlib camera-controls gsap @gsap/react
```

Use React 19 with `@react-three/fiber` 9, and check the React versions that it accepts before you install.

To scan a running page: `npx impeccable detect http://localhost:5173`

## 3. Read before you build

| File | Decides |
|---|---|
| `PROJECT_BRIEF.md` | Features, rules, data, build stages and their checks |
| `REDESIGN.md` | The idea, the bar, the steps, and what never changes |
| `DESIGN_PLAN.md` | Every colour, size, part, screen, address and state |
| `DESIGN_ENGINEERING.md` | How it behaves, and what is measured |
| `CRAFT.md` | **What is generic and what stands in its place, every shared part, focus, and the checks. Every time. It wins over the other design files** |
| `PHONE.md` | **Everything on phones, and sign-in on phones and computers** |
| `UX_CHECK.md` | 24 questions for each screen, once, after the whole screen is built. Fix every "no", then show Swastik. Every helper gets it |
| `RESEARCH.md` | Why the rules exist. It stays on this computer and is never pushed |
| `design/README.md` | Where to find a picture and the source of every screen |

**Before building a screen, open its pictures in `design/light/`.** `design/screens/` and `design/Site.dc.html` show the old look. Open them only to check that no feature was lost. Ignore the `old/` folder: it holds replaced files.

This file already exists. Never replace it. Suggest changes to Swastik instead.

## 4. Rules that never bend

1. Build **one stage at a time**. Show how each check was met, then stop and wait for approval.
2. **Never invent** PGs, owners, phone numbers, cases, ratings, reviews or results. Test data must be clearly fake and never reach the live database. Never use the computer-made room photos on the live site.
3. **Never write a legal claim.** Messages to owners come only from templates marked approved in the database.
4. Check on the **server** that a person may see private data, on every request.
5. Never log file contents, private links, phone numbers or session tokens.
6. Rating and verification rules are pure functions in `server/src/domain/`. Every number that may change lives in `server/src/config/rules.js`.
7. Write tests for access checks, state changes and scoring before building their screens.
8. Keep public ratings and reviews switched off until every gate in section 15 of the brief is met.
9. Never copy Google Maps content, except place IDs.
10. Never name or criticise a PG operator in launch material.
11. Ask before adding a dependency that is not in the brief or in this file.

## 5. Commit and push

Repository: `https://github.com/swastikongithub/amanat.git`, branch `main`.

1. **After every 2 finished code files, commit and push.** Do not wait to be asked. If a stage ends with fewer left over, push those too.
2. A file is finished when it runs, its tests pass and you have reviewed your own change. Never push broken code or failing tests.
3. **Swastik is the only contributor.** Never add a co-author line, "Generated with", a session link, or the name of any AI tool to a commit or pull request. Before the first commit, check that `.claude/settings.json` has the `attribution` setting from section 2. If it is missing, stop and ask Swastik to add it.
4. Before each push, run `git log origin/main..HEAD --format="%an <%ae>%n%B"`. Only Swastik's name and the message may appear.
5. Also check the list of files. Never push `.env`, keys, uploads, real student data or anything in `.gitignore`. If a secret was ever committed, stop and tell Swastik, because that key must be replaced.
6. Write one plain line that says what works now, such as "Add PG search with area and cost filters".
7. Never force-push, and never rewrite anything that is already pushed.
8. If GitHub refuses a push, run `git pull --rebase`, test again, then push. If it wants a sign-in, stop and ask Swastik to sign in himself. Never ask for a password or token in chat.

**First time only.** If there is no `.git` folder, run exactly this. The repository uses SHA-256, so a plain `git init` cannot connect to it.

```
git init -b main --object-format=sha256
git remote add origin https://github.com/swastikongithub/amanat.git
git fetch origin
git reset origin/main
git checkout -- README.md
git branch --set-upstream-to=origin/main main
git config user.name "Swastik Singh"
git config user.email "149944139+swastikongithub@users.noreply.github.com"
```

Then commit and push the documents and the design folder as the first commit, before writing any code.

## 6. A screen is finished when

- [ ] It passes the test in section 8 of `REDESIGN.md`, and it is as good as its picture in `design/light/`
- [ ] Everything lines up at 360, 390, 820, 1366 x 768 and 1440 px
- [ ] Its row in section 10 of `DESIGN_ENGINEERING.md` has measured numbers
- [ ] Loading, empty, error and offline states work
- [ ] It works with a keyboard only, and text contrast is at least 4.5 to 1
- [ ] The words are plain, and a first-time visitor knows what to do next
- [ ] It works on a slow phone, and with reduced motion turned on
- [ ] The tools were used, and you can say what each one found

## 7. Commands

Run these in PowerShell, inside the project folder.

| Command | What it does |
|---|---|
| `npm install` | Once, and after `package.json` changes |
| `$env:PLAYWRIGHT_BROWSERS_PATH=0; npx playwright install --only-shell chromium` | Once: puts the test browser inside `node_modules` |
| `npm run dev` | Starts the site at http://localhost:5173 with a local database, test users and fake PGs. It needs no `.env`. The first start downloads the database into `.local/` |
| `$env:PUBLIC_RATINGS='true'; npm run dev` | The same, with ratings, reviews and questions switched on and clearly fake records. The live site refuses this setting |
| `npm test` | Runs every test: server, then screens in a real browser |
| `npm run test:unit` | Only the quick tests |
| `npm run build`, then `npm start` | The live version. It needs a filled-in `.env` |
