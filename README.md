# Amanat

**Amanat helps students get their deposit back, and shows the next student which PGs give it back.**

![The first page of the site. It begins at night, with one sheet of glass for each of 156 PGs. While you scroll, a deposit fills with light and it becomes morning.](docs/landing.gif)

*Amanat* (अमानत, ਅਮਾਨਤ) is a word for something that you give to a person to keep safe, and that must come back to you. A deposit is exactly that.

**Open the site: https://amanat-pg.azurewebsites.net**

> The site is new, and no student has shared a result yet. So the names of the PGs in the first pictures are real, and none of them has a record: a clear glass says nothing good or bad about a PG. The pictures that show results use invented PGs, called "Test PG", with made-up people, numbers and papers.

## What is this about?

A **PG** (paying guest house) is a place where students rent a room or a bed. Before moving in, they pay a **deposit**. The PG keeps it while they live there, and should give it back when they leave.

Sometimes it comes back late, or only a part of it, or not at all. Then two things are missing:

1. **The student has no proof ready.** The agreement, the receipts and the photos of the room are hard to find when they are needed.
2. **The next student cannot know.** Nobody told them how this PG treats deposits.

Amanat helps with both. It is a website for students near LPU, in the areas Law Gate and Green Valley. Its list has 156 real PGs there, such as 7 Star Apartment, Ace Tower, AG Homes, Aj Apartment and Blueberry PG.

## The first page

The first page explains all of this to someone who has never heard of it. It is one place, and the scroll is the time:

1. **Night.** Every sheet of glass is one PG, and not one is lit yet. Your mouse or your finger is a lamp: hold it over a glass, and you read the name of that PG.
2. **Your deposit.** Type what you paid, and it stands on a glass of your own. It is never saved or sent.
3. **It fills with proof,** from the day you move in until the day the money is due.
4. **Morning.** This is how it could look when students share what happened. Those lights are made up, and the page says so.

It is drawn in 3D, and it is made for weak phones too. A phone with little memory, a slow connection or a computer without a graphics card gets the same place drawn flat. When nobody touches the page, it draws nothing. If you have asked your device for less motion, the scenes simply stand below each other.

## How to read the lights

**Each light is one student who left that PG.**

![The page of an invented PG: 9 of 12 students got all of their deposit back](docs/one-pg.jpg)

| The light | What happened to that student's deposit |
|---|---|
| Full and warm | All of it came back, on time |
| Full and blue | All of it came back, but late |
| Half full | Only a part came back |
| Empty | Nothing came back |

So one look at this page is enough: 7 on time, 2 late, 1 in part, 2 nothing. You can also see what students really paid each month, not only the advertised rent.

## How it works, step by step

### 1. Find a PG that fits

Look through all 156 PGs, or type a name. No account is needed for this.

![Looking through real PGs: Ace Tower, AG Homes and Aj Apartment. All of them are clear glass, because nobody has shared a result yet](docs/find.gif)

You can also choose who it is for, where, and how much it may cost. Where a fact is not known yet, the site says so and tells you what to ask.

<p align="center"><img src="docs/filter.gif" width="300" alt="On a phone: choosing Law Gate, then opening Aanjanay PG, one of the 8 PGs there"></p>

### 2. Save your proof while you live there

Once a month, save your rent with a screenshot of the payment. It takes a few taps, and one more light fills up. You can cover private numbers on the photo before it is saved.

The agreement, the deposit receipt and photos of the room are kept in the same place.

<p align="center"><img src="docs/rent.gif" width="300" alt="On a phone: saving the rent of December with a screenshot. The fifth light fills up"></p>

### 3. Get your money back

When you leave, Amanat counts the days for you. If the money is late, it shows what to do next, and it can put your dates, payments, photos and messages into one PDF. You send every message yourself. Amanat never contacts the PG to ask for money.

When the money is back, all the lights fill up.

<p align="center"><img src="docs/back.gif" width="300" alt="On a phone: the deposit is 3 days late. The student saves that it came back, and the sky turns bright"></p>

The first screen always gives the answer. You do not have to search for it:

| Living there | It is late | It came back |
|:---:|:---:|:---:|
| <img src="docs/living.jpg" width="240" alt="14,000 rupees. They have it. 4 months of rent saved, December is next"> | <img src="docs/late.jpg" width="240" alt="3 days late. They still have your 14,000 rupees"> | <img src="docs/came-back.jpg" width="240" alt="14,000 rupees. It came back. All of it"> |

### 4. Tell the next student

If you want, send your finished case. A person checks the proof, and the owner can reply. Only then does it become a light on the page of that PG.

![The page for checkers: a made-up receipt, and beside it what the student typed and what the computer read](docs/checking.jpg)

A program can help the checker by reading the photo or PDF and pointing at differences. It never decides anything. A person does. This helper is an experiment: it is switched off, and it runs only on a developer's own computer.

## Why you can trust a rating

| What the student got back | Points |
|---|---|
| All of it, on time | 100 |
| All of it, but late | 70 |
| A part of it | A share of 70 |
| Nothing, 30 days after it was due | 0 |

The average of all cases becomes a score out of 5.

- **No proof, no effect.** A stay counts only when it is proven, with papers or by an owner whom we have checked.
- **Nobody can type in a deposit rating,** and no PG can pay to change one.
- **Few cases, no score.** With 1 or 2 cases the page says "Not enough records yet". With 3 or 4 it shows only the counts.
- **The owner is asked first,** and has 7 days to reply.
- **If both sides have good proof that does not match,** the case does not count.

## How private papers stay private

- Nobody else can open a student's files except the people who check the case. An owner sees only what a checker chooses to share, and the student sees that first.
- The student sees each time a checker opens a file.
- A link to a file works for 5 minutes.
- Checkers and owners see a copy of a photo without its location data.
- Students can download their data and delete it.
- There are no advertising trackers.

## What is ready, and what is not

| Part | Today |
|---|---|
| The first page | Works |
| The list of PGs | 156 real names in Green Valley and Law Gate. Rent, walking time and who a PG is for are mostly not known yet |
| Finding and comparing PGs | Works |
| Saving rent, papers and room photos | Works |
| Leaving, refund and the PDF | Works |
| Pages for owners and for checkers | Works |
| Ratings and reviews | Built, but switched off until there are enough real, checked cases and a lawyer has read the rules |
| Messages to ask for the money | Waiting for a lawyer. Until then, students get the facts and write in their own words |
| Hindi and Punjabi | Planned. The site is in English today |
| The live website | Open at https://amanat-pg.azurewebsites.net |

## Try it on your own computer

You need [Node.js](https://nodejs.org) 22.22 or newer, and [Git](https://git-scm.com). Nothing else: no account, no password, no settings.

**1. Get the code.** Open a terminal and run these lines, one after another:

```
git clone https://github.com/swastikongithub/amanat.git
cd amanat
npm install
```

**2. Start it.** Use the line for your computer. It starts the site with made-up records and ratings:

| Your computer | Command |
|---|---|
| Windows (PowerShell) | `$env:PUBLIC_RATINGS='true'; npm run dev` |
| Mac or Linux | `PUBLIC_RATINGS=true npm run dev` |

The first start takes longer, because it downloads a small test database.

**3. Open** http://localhost:5173

**4. Look around.** You can look at PGs without signing in. To try the rest:

- **As a student:** open "Sign in", press "Start my record" and answer the question. On the next page, scroll down to "Test users" and choose `student1`. Then open any PG and press "I’m moving in". Google sign-in does not work here, and you do not need it.
- **As a checker:** open http://localhost:5173/staff/signin and choose `admin`.

**5. Open it on your phone, if you like.** The phone and the computer must be on the same Wi-Fi. When the site starts, the terminal shows an address for the phone, such as `http://192.168.1.20:5173`. Type it into the browser of the phone, with `http://` in front, and choose a test user as above. If the page does not open, check that the firewall of the computer lets Node.js through on this Wi-Fi.

To stop, press `Ctrl` and `C` in the terminal.

> While it runs, other people on the same Wi-Fi can open it too. Use only made-up names and papers.

### With Docker instead

If you have [Docker](https://www.docker.com/products/docker-desktop/), you need no Node.js and no `npm install`. Get the code as in step 1, without the last line, and start Docker. Then use the line for your computer:

| Your computer | Command |
|---|---|
| Windows (PowerShell) | `$env:PUBLIC_RATINGS='true'; docker compose up --build` |
| Mac or Linux | `PUBLIC_RATINGS=true docker compose up --build` |

The first start takes a few minutes, because it downloads the database and a browser for the PDFs. When it says "Amanat is open", go to http://localhost:8000 and look around as in step 4. The staff pages are at http://localhost:8000/staff/signin.

- **To stop,** press `Ctrl` and `C`. What you saved is still there the next time.
- **To delete everything in it,** run `docker compose down -v`. This cannot be undone.
- **If something else uses port 8000,** set `AMANAT_PORT` to another number, the same way as `PUBLIC_RATINGS`.

Only your own computer can open it, so this way does not work for a phone.

## For developers

| Part | Made with |
|---|---|
| What you see | React, Vite, Tailwind CSS, GSAP, and ShaderGradient for the sky |
| The first page | React Three Fiber and three.js, with a flat version on a plain canvas. They share one description of the scenes, `client/src/lib/home.js` |
| The server | Node.js and Express, with Zod to check every request |
| The database | MongoDB with Mongoose |
| Tests | Vitest, Supertest and Playwright |

| Folder | What is in it |
|---|---|
| `client/` | The website |
| `server/` | The server. The rules for ratings and proof are in `server/src/domain/`, and every number that may change is in `server/src/config/rules.js` |
| `e2e/` | Tests that use the site in a real browser |
| `design/` | Pictures of every screen, drawn before it was built |
| `docs/` | The pictures on this page |
| `Dockerfile`, `compose.yaml` | The site and its database in Docker. The compose file is for your own computer, not for the live site |

**A list of real PGs.** `npm run dev` alone starts with an empty list and without test users. It has a database and a folder for files of its own, so real names never stand beside made-up records. To fill it:

1. Put `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and your own address in `ADMIN_EMAILS` into `.env`. The return address for Google is `http://localhost:5173/api/auth/google/callback`.
2. Sign in at http://localhost:5173/staff/signin and import a CSV file. Its columns are in [PROJECT_BRIEF.md](PROJECT_BRIEF.md), section 6. Rows without a known "boys, girls or co-living" are fine.

With Docker, leave out `PUBLIC_RATINGS`, and put the file at `data/pgs.csv` before the first start. An empty list is filled from it. For Google, add the return address `http://localhost:8000/api/auth/google/callback` too.

Files in `data/` stay on your computer: Git ignores them, and they never go into the Docker image. Some names and places in our list come from OpenStreetMap, © OpenStreetMap contributors.

**Run the tests.** Once, download the test browser:

| Your computer | Command |
|---|---|
| Windows (PowerShell) | `$env:PLAYWRIGHT_BROWSERS_PATH=0; npx playwright install --only-shell chromium` |
| Mac or Linux | `PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install --only-shell chromium` |

Then run `npm test` in the same terminal, or `npm run test:unit` for only the quick ones. Making the PDF of a case needs this browser too.

**Read more:** [PROJECT_BRIEF.md](PROJECT_BRIEF.md) explains every feature and rule. [DESIGN_PLAN.md](DESIGN_PLAN.md) and [CRAFT.md](CRAFT.md) explain how it looks. [.env.example](.env.example) lists the settings of a live site.

## Who makes this

Amanat is made by [Swastik Singh](https://github.com/swastikongithub).
