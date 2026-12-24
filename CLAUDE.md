# Amanat: instructions for Claude Code

Amanat is a website that helps PG students near LPU get their security deposit back. Swastik Singh owns it and makes the decisions.

## 1. Use every skill, all the way through. This is the most important rule

Swastik chose eight tools for this project. **Use all of them actively, from the first file to the last, not once at the end.** Skipping one means the work is not finished.

| # | Tool | Load it as | What it is for |
|---|---|---|---|
| 1 | Ponytail | `ponytail:ponytail`, plus `ponytail-review`, `ponytail-audit`, `ponytail-debt` | The smallest code that fully works |
| 2 | Karpathy guidelines | `andrej-karpathy-skills:karpathy-guidelines` | Think first, change only what is needed, prove that it works |
| 3 | UI UX Pro Max | `ui-ux-pro-max:ui-ux-pro-max` | Its `ux` and `react` guidance for forms, accessibility and states |
| 4 | ShaderGradient | npm library, not a skill | The moving background on the landing page and My deposit |
| 5 | Impeccable | `impeccable:impeccable` | `critique`, `audit` and `polish`, plus its `detect` command |
| 6 | Taste Skill | `taste-skill:design-taste-frontend`, `taste-skill:taste-copywriting` | The finish of a screen, and its words |
| 7 | Hallmark | `hallmark:hallmark` | `audit`. It only runs on existing work when you name it |
| 8 | Unslop | `unslop:unslop` | Polish mode: anything that still looks AI-made |

If a tool was installed another way, its name may not have the part before the colon.

### When to use each one

| Moment | Use |
|---|---|
| Start of every session | Check that all seven skills are installed. Load Ponytail at level `full` and the Karpathy guidelines. Both apply to every file, screens and server alike |
| Before a screen | UI UX Pro Max, then the screen's design pictures |
| While building a screen | Taste Skill for the finish, and `taste-copywriting` for any words that the design does not give. ShaderGradient where the design plan asks for it |
| When the screen works | Impeccable, then Hallmark, then Unslop. Fix what they find |
| Before every commit | `ponytail-review` on the changes. Fix what it finds |
| End of every stage | `ponytail-audit` on the whole project, `ponytail-debt`, then the report below |

### Rules for using them

1. If a skill is missing, stop, name it, and give Swastik its command from section 2.
2. **Load the real skill** with the Skill tool. Load it again after a restart, or after the conversation has been compacted. Never work from memory of what it says.
3. **Never say you used a skill that you did not load.**
4. Fix what they find, or write one line on why not.
5. Work with no screen needs only Ponytail and Karpathy. Mark the rest "not needed: no screen changed".
6. With every commit, tell Swastik in one line which skills you used and what they changed.
7. **Finish every stage with this report.** A stage without it is not done.

| Tool | Loaded? | Used on | What it found | What changed |
|---|---|---|---|---|

### When a skill disagrees with the design

Order of authority: Swastik's latest message, then `PROJECT_BRIEF.md` (what it does), then `REDESIGN.md` (how it looks, until Swastik has picked a direction), then `DESIGN_PLAN.md`, then this file, then the skills.

**The look is being redesigned on the branch `redesign`. `REDESIGN.md` replaces every rule here about the look, and about loading all skills at the start.** Until Swastik has picked a direction:

- Palette, type, layout, navigation, shape and motion are free. Use the skills to design, not only to check.
- What `REDESIGN.md` lists under "Never changes" stays: features, privacy, no invented facts, contrast, keyboard.
- Ponytail asks "does this need to exist?" Everything in the brief and in `REDESIGN.md` does. Never use Ponytail to drop a feature, a screen state, a test or a design detail.
- Never run `/ponytail-task-to-pr`. It pushes and posts on GitHub in its own way. Follow section 5 instead.
- Swastik likes the moving gradients. A skill may call them AI-looking. Push them further, or build something better on top.
- Ignore Taste Skill's "at least eight sections" rule and UI UX Pro Max's advice to use TypeScript. This project uses plain JavaScript.
- Impeccable and Hallmark look for `PRODUCT.md` and `DESIGN.md`. In Stage 1, make both as short summaries of the brief and the design plan. Their first line must say that the original file wins.

## 2. Install the tools

Swastik runs these once, in PowerShell inside the project folder, then restarts Claude Code.

**Step 1. Keep AI names out of commits.** Run this before step 2, because step 2 adds to the same file:

```
New-Item -ItemType Directory -Force .claude
Set-Content .claude\settings.json '{ "attribution": { "commit": "", "pr": "", "sessionUrl": false } }'
```

**Step 2. Install the skills.**

```
claude plugin marketplace add DietrichGebert/ponytail
claude plugin marketplace add multica-ai/andrej-karpathy-skills
claude plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
claude plugin marketplace add pbakaus/impeccable
claude plugin marketplace add Leonxlnx/taste-skill
claude plugin marketplace add nutlope/hallmark
claude plugin marketplace add heydamir/unslop

claude plugin install ponytail@ponytail --scope project
claude plugin install andrej-karpathy-skills@karpathy-skills --scope project
claude plugin install ui-ux-pro-max@ui-ux-pro-max-skill --scope project
claude plugin install impeccable@impeccable --scope project
claude plugin install taste-skill@taste-skill --scope project
claude plugin install hallmark@hallmark --scope project
claude plugin install unslop@heydamir --scope project
```

Skip the lines for any tool that is already installed. Check with `claude plugin list`: all seven should say "enabled". They need Node 22 or newer, and UI UX Pro Max needs Python 3.

You install ShaderGradient inside `client/` when you build the landing page. It is already approved:

```
npm i @shadergradient/react @react-three/fiber three three-stdlib camera-controls
```

Use React 19 with `@react-three/fiber` 9, and check the React versions that it accepts before you install.

To scan a running page: `npx impeccable detect http://localhost:5173`

## 3. Read before you build

| File | Decides |
|---|---|
| `PROJECT_BRIEF.md` | Features, rules, data, build stages and their checks |
| `REDESIGN.md` | The new look, how it is made, and what never changes |
| `DESIGN_PLAN.md` | Every screen and its address. Its look rules are replaced by `REDESIGN.md` |
| `RESEARCH.md` | Why the rules exist. It stays on this computer and is never pushed |
| `design/README.md` | Where to find a picture and the source of every screen |

The pictures in `design/screens/` and `design/Site.dc.html` show the old look. Open them only to check that no feature was lost. Ignore the `old/` folder: it holds replaced files.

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

1. **After every 3 to 4 finished code files, commit and push.** Do not wait to be asked. If a stage ends with fewer left over, push those too.
2. A file is finished when it runs, its tests pass and `ponytail-review` is done. Never push broken code or failing tests.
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

- [ ] It passes the "is it still basic?" test in `REDESIGN.md` at 390 and 1440 px, and everything lines up at 360 and 820 px too
- [ ] Loading, empty, error and offline states work
- [ ] It works with a keyboard only, and text contrast is at least 4.5 to 1
- [ ] The words are plain, and a first-time visitor knows what to do next
- [ ] It works on a slow phone, and with reduced motion turned on
- [ ] All eight tools were used, and you can say what each one found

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
