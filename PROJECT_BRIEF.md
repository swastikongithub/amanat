# PG Deposit Record: project brief

Working title. Owner: Swastik Singh.
This file is the source of truth for the build. `DESIGN_PLAN.md` decides how it looks and behaves. `RESEARCH.md` explains why the rules exist. If code and brief disagree, stop and ask.

## 1. Summary

A **website** that helps students in PGs get their security deposit back, and shows the next student how each PG has handled deposits before.

**For a student living in a PG:** keep the agreement, rent payments and room photos in one place, then follow a guided process to get the deposit back.

**For a student searching:** see a PG's deposit rating, reviews from students who proved their stay, and the real monthly cost, before paying anything.

**Launch area:** Law Gate and Green Valley, near LPU.

### Principles

1. **It works without the owner.** Owners can join, but nothing a student needs depends on them.
2. **No proof, no effect on the rating.**
3. **Facts, not accusations.**
4. **Useful from day one,** even before any PG has a rating.

### Success

- 10 real students complete a stay record
- 5 real deposit cases go through the refund process
- Every published number can be traced to reviewed evidence
- The main CV number, rupees recovered, can be calculated from the database

## 2. Rules for Claude Code

1. Build **one stage at a time** (section 15). At the end, show how each acceptance check was met, then stop and wait for approval.
2. **Never invent PGs, owners, phone numbers, cases, ratings or results.** Test data must be clearly fake and must never reach the live database.
3. **Never write a legal claim.** Demand and complaint wording comes only from templates marked approved in the database.
4. Keep rating and verification rules as pure functions in `server/src/domain/`, with no database or network calls.
5. Keep every tunable number in `server/src/config/rules.js`.
6. Every request for private data must check on the server that the user is allowed to see it.
7. Write tests for access checks, state changes and scoring before building their screens.
8. Ask before adding a dependency not listed in section 4 or in `CLAUDE.md`.
9. Never log file contents, private file links, phone numbers or session tokens.

## 3. Scope

**Version 1**
- PG directory with search and filters
- Stay record: agreement, deposit, terms, room photos
- Monthly rent log with payment proof
- Tenant verification
- Notice, move-out, deductions and refund tracking
- Demand message, reminders and a case file as PDF
- Case review queue for admins
- Deposit rating on PG and operator pages
- Student reviews, only with proof of the stay (section 10A)
- Real monthly cost, averaged from verified rent payments
- Compare up to 3 PGs side by side
- Questions, answered only by students with a proven stay
- Owner accounts, limited to confirming, replying and submitting proof
- English, Hindi and Punjabi

**Not in version 1**
- Paying rent or deposits through the app
- Booking PGs, or charging owners for placement
- Reviews without proof, or any way to type in a deposit rating
- Automatic messages to owners
- Location check-ins or roommate vouching
- AI chat, or AI-written legal text
- Android or iPhone apps. The website must work well in a phone browser
- Partner organisation dashboards

## 4. Stack

| Part | Choice |
|---|---|
| Frontend | React with Vite, plain JavaScript, React Router, TanStack Query |
| Styling | Tailwind CSS |
| Languages | react-i18next |
| Backend | Node.js, Express |
| Database | MongoDB Atlas, Mongoose |
| Validation | Zod on every request, plus strict Mongoose schemas |
| Sign-in | Google sign-in, server sessions stored in MongoDB, httpOnly cookies |
| Files | Private S3-compatible storage, with links that expire in 5 minutes |
| Images | sharp |
| Email | One transactional email provider, behind an adapter |
| PDF | Puppeteer with bundled Devanagari and Gurmukhi fonts |
| Security | helmet, express-rate-limit, CSRF protection |
| Logs | pino, with private fields removed |
| Tests | Vitest, Supertest, mongodb-memory-server, Playwright |

```
/
  PROJECT_BRIEF.md
  DESIGN_PLAN.md
  RESEARCH.md
  CLAUDE.md        the skills to use, and the rules that never bend
  design/          pictures and source of every screen
  client/src/      pages, components, api, i18n
  server/src/
    config/        rules.js, env.js
    domain/        scoring.js, verification.js, caseState.js
    models/  routes/  services/  jobs/  middleware/
  server/tests/
  data/pgs.csv     directory import, supplied after research
```

**Conventions:** store money as whole paise. Store dates in UTC and show them in Asia/Kolkata. Treat calendar dates, such as a move-out date, as dates without a time.

## 5. Users

| Role | Can do |
|---|---|
| Visitor | Search and compare PGs, read ratings and reviews, without an account |
| Student | Manage only their own stays, cases and reviews. Ask questions. Answer them only for a PG where their stay is proven |
| Owner | Reply to cases and reviews about PGs they are verified for. Cannot hide or remove them. Sees only the evidence needed to respond |
| Reviewer | Review assigned cases, except where they have a personal connection |
| Admin | Manage the directory, verify owners, approve templates, assign reviewers |

Student accounts are **18+ in version 1**. Ask for confirmation at sign-up. If someone says they are under 18, do not create the account, and point them to the public pages.

## 6. Directory

**Building:** the place a student lives in. **Operator:** the person or company running it. One operator can run many buildings. Keep earlier names of both, so a rename does not remove a record.

Each building stores: name, earlier names, operator, area, address, type (boys, girls, co-living), advertised rent with source and date, public business contact, Google place ID, status, and the source and check date for each detail.

**Status:** `confirmed`, `needs_checking`, `possibly_closed`, `hidden`.

**Rules**
- Never bulk-copy Google Maps content. Google may be used to find a PG, but only its place ID is stored. Other details need a separate, permitted source.
- Photos come only from students or owners, with permission.
- Students can suggest a missing PG. An admin approves it.
- A new PG shows "No deposit records yet", never a low rating.
- Warn admins about likely duplicates, matched on name, area and contact.

`data/pgs.csv` columns: `name, operator, area, address, type, advertised_rent, rent_date, public_phone, google_place_id, source_url, checked_on, status`. If any row is invalid, import nothing and report every error.

## 7. Student journey

1. **Before paying:** search, read the PG's record, and use a checklist: agree refund terms in writing, pay by UPI or bank transfer, get a receipt.
2. **Moving in:** create a stay. Add the agreement, deposit, rent, notice period, refund date, promised services and room photos.
3. **Each month:** log rent with proof. Get a reminder if nothing is logged.
4. **Giving notice:** see the last safe date to give notice, and save proof that it was given.
5. **Moving out:** take photos, compare them with move-in, and record each deduction claimed.
6. **Refund:** track the due date. If it passes, use the demand message, follow-up and case file.
7. **Closing:** record what came back and when, then choose whether to submit the case for the rating.

Every step can be skipped and completed later, except those needed for proof. If there is no written agreement, the student can fill in a **stay record**, which the owner may confirm. Never call it a legal rent agreement.

## 8. Proving a tenant lived there

### Evidence types

| Evidence | Must show |
|---|---|
| Agreement | Tenant's name, building, dates |
| Police registration form | Tenant's name, building, start date |
| Rent payment | Date, amount, payee, transaction ID |
| Receipt | Tenant's name, amount, date, PG name |
| Owner chat | The PG's known number, and a clear mention of the stay or payment |

### A tenant is verified if any one is true

| Route | Requirement |
|---|---|
| **A. Owner** | A verified owner account confirms the building and dates |
| **B. Payments** | An agreement or police form naming the building, plus rent payments for 2 or more different months to the PG's known payee |
| **C. Cash** | An agreement or police form naming the building, plus receipts or written acknowledgements from the PG for 2 or more different months |

Everyone else is **unverified**. They can use every private tool, but their case never affects a rating.

**Known payee:** an account shown on a PG document, confirmed by a verified owner, or seen in 3 separate verified stays. Otherwise a reviewer decides, and records why.

**Owner confirmation:** a link sent by a student never counts as proof, because the student could open it. Only a verified owner account counts.

**Verifying an owner:** an admin finds the public contact in a source independent of the person applying, calls it, and gives them a one-time code. Record who checked, when and how.

### Fraud checks

- Reject a transaction ID already used in another stay
- Flag files with a matching SHA-256 hash
- Allow one case per stay
- Flag good cases where the stay was logged less than 30 days before the refund
- Flag several accounts sharing the same evidence

A flag sends a case to a person. It never rejects one automatically. **The app cannot check a payment with a bank, so never claim it does.**

## 9. Case states

```
active -> notice_given -> moved_out -> refund_due
refund_due -> refunded_full | refunded_part | not_refunded
result -> submitted -> owner_notified -> in_review
in_review -> counted | disputed | excluded
```

- A student can go from `active` straight to `moved_out`.
- **Refund due date:** the date agreed in writing. If there is none, 30 days after move-out. This default is a product rule, not a statement of law, and the screen must say so.
- **`not_refunded`** applies 30 days after the due date if nothing was returned.
- A later refund always reopens the result and recalculates the score.
- Every change records who made it, when, and the reason.

### Owner's right to reply

1. A reviewer checks the evidence first.
2. An admin notifies the owner through their verified account or publicly listed contact, and saves proof.
3. The owner has 7 days to reply or prove a refund.
4. If the contact fails, try a second public contact. Mark the case "owner could not be reached". Two people must then agree before it counts.
5. If both sides have credible proof that conflicts, the case becomes `disputed` and does not count.
6. An owner can appeal a counted case at any time with new evidence.

**Reviewer rules:** nobody reviews a PG they have lived in, worked for or had a dispute with. Any case scoring 0 needs two reviewers to agree.

## 10. Deposit rating

### Points per case

```
owed  = deposit - deductions the tenant accepted
share = min(returned / owed, 1)
```

| Result | Points |
|---|---|
| Full amount, on or before the due date | 100 |
| Full amount, late | 70 |
| Part of the amount, at any time | 70 x share |
| Nothing returned, 30 days after the due date | 0 |

If `owed` is 0, leave the case out. A tenant can accept a deduction only after moving out, and can withdraw that until the case is submitted.

Paying more must never lower a score. Test this for every share from 0% to 100%.

### Rating

```
rating = average points of counted cases / 20, rounded half up to 1 decimal
```

Use cases with a move-out date in the last 24 months.

| Counted cases | What the public sees |
|---|---|
| 0 | "No deposit records yet" |
| 1-2 | "Not enough records yet" |
| 3-4 | Plain counts, no stars |
| 5-9 | Stars, labelled "Early rating" |
| 10+ | Stars |

An **operator** rating uses the same rules across all its buildings, and appears on each building's page.

### Always show with a rating

- Number of cases, and counts of full, late, part and no refund
- How many were tracked from move-in and how many were reported afterwards. **Tracked** means the stay was created within 30 days of moving in
- How many are disputed and not counted
- The owner's reply, if there is one
- The date of the last update, and a link explaining the method

Below 5 cases for a building, never show details that could identify a tenant. Publish updates once a month, on the 1st, so timing does not reveal who reported. Never publish a case while the tenant still lives there.

### Worked examples (use as unit tests)

| Deposit | Accepted deductions | Returned | When | Points |
|---|---|---|---|---|
| 10,000 | 0 | 10,000 | On time | 100 |
| 10,000 | 0 | 10,000 | Late | 70 |
| 10,000 | 0 | 9,000 | On time | 63 |
| 10,000 | 0 | 5,000 | On time | 35 |
| 10,000 | 2,000 | 8,000 | On time | 100 |
| 10,000 | 2,000 | 4,000 | Late | 35 |
| 10,000 | 0 | 0 | 30 days overdue | 0 |

| Cases (points) | Rating |
|---|---|
| 100 x7, 70 x2, 35 x1, 0 x2 | 3.6 |
| Same, after one refuser pays in full late | 3.9 |
| 100, 100, 70, 35, 0 | 3.1 (early) |
| 100 x4 | Counts only |

### Wording

Allowed: "2 of 12 deposits were not returned." "Owner did not reply."
Never: "fraud", "scam", "cheater", "blacklisted", or a named caretaker or individual staff member.

## 10A. Student reviews

A review is an opinion about living there. It is separate from the deposit rating, and **never changes it**.

### Who can write one

The stay must be **verified** by the same rules as section 8. In the form this is shown as two plain requests:

1. A paper with your name and the PG's name: agreement, police form or receipt
2. Proof of rent for 2 different months

If the student already tracks the stay on the site, reuse that proof. Never ask for the same file twice.

### What it holds

- Five scores from 1 to 5: food, cleanliness, Wi-Fi and power, owner and staff, safety
- 20 to 600 characters of text
- Shown beside it: length of stay, the year they left, and which kinds of proof were checked. Never the files, name, room or exact dates

### Rules

| Rule | Detail |
|---|---|
| One per stay | The student can edit it or take it down. An edit is checked again |
| Hidden first | If they still live there, the default is to hold it until they move out. They can choose to publish earlier |
| Honest warning | Say before sending that the owner may guess who wrote it |
| Score | Average of the five scores. Show a PG score only from 3 reviews |
| Bad reviews stay | Remove one only if the proof fails, or it names, threatens or exposes a person. Record who removed it and why |
| Owner | One reply per review. Never sees who wrote it |
| No rewards | Never pay for or reward a review |
| Reports | Anyone can report one. A person decides, not software |

### Before launch

India has a standard for online reviews, IS 19000:2022. The government described it as voluntary in December 2022 ([PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=1885397)). Ask the lawyer whether that is still true, and check these rules against it. Reviews stay switched off until the same launch gate as ratings.

### Tests

- [ ] An unverified student cannot publish, tested on the server
- [ ] A second review for the same stay is rejected
- [ ] A held review is not returned by any public API
- [ ] An owner's API response never contains the author's ID, name or files
- [ ] 2 reviews show no score, 3 do
- [ ] Adding or removing a review never changes a deposit rating

## 11. Getting the money back

| Step | When | What the app gives |
|---|---|---|
| Friendly request | At move-out | Message with amount, account details to add, and due date |
| Demand | Day after the due date | Firm message with a new deadline |
| Final demand | Deadline passed | Formal letter as PDF |
| Case file | Any time | PDF with timeline, payments, agreement, photos and messages |
| Next options | After the final demand | Neutral information on the 1915 helpline, consumer commission and legal aid |

- The student sends every message, using a WhatsApp share link or by copying the text. The app never contacts the owner to demand money.
- Templates exist in three languages, have versions, and can be used only once a lawyer has approved them. Before that, show "Awaiting legal review".
- Record promised services such as food, Wi-Fi and cleaning, because they can matter in a consumer complaint.
- Explain that the consumer route is not certain for deposit-only claims, and can take many months.
- Show the general two-year limit for consumer complaints, with reminders at 6 months, 3 months and 1 month before. Tell the student to confirm it with a lawyer.

## 12. Data model

**users:** Google ID, name, email, role, language, 18+ confirmation, consent version and date, status
**operators:** name, earlier names, public contacts
**buildings:** fields in section 6
**ownerClaims:** user, operator, buildings, check method, checked by, status
**stays:** student, building, dates, deposit, rent, notice period, agreed refund date, promised services, created date, verification status and route
**payments:** stay, type (deposit, rent, refund), month, amount, method, payee, transaction ID, evidence
**evidence:** stay, type, private storage key, SHA-256, file type, size, uploaded by, upload date
**deductions:** stay, reason, amount, evidence, tenant's response
**cases:** stay, building, operator, state, due date, returned amount, returned date, points, tracked or reported, rules version
**caseEvents:** case, action, person, date, reason. Never edited or deleted, except by an approved erasure
**ownerReplies:** case, text, evidence, date
**caseReviews:** case, reviewer, conflict declaration, decision, reason
**studentReviews:** stay, building, five scores, text, publish choice (now or after moving out), status, proof types shown, removal reason
**reviewReplies:** student review, owner, text, date
**reviewVotes:** student review, user
**questions:** building, user, text, status
**answers:** question, stay, text, status
**templates:** type, language, version, text, approved by, approval date
**jobs:** type, unique key, due date, status, attempts, last error
**ratingSnapshots:** building or operator, month, counts, rating, rules version

Required indexes: one student review per stay, one vote per user and review, unique transaction ID and payee where present, unique job key, building name and area, case building and state, stay student.

## 13. Security and privacy

- Private storage only. No public bucket, and no permanent links
- Accept JPG, PNG, WebP and PDF, up to 10 MB each. Check the real file type, not only the name
- Keep the original as evidence. Show a re-encoded copy without location data
- Before upload, tell students to hide Aadhaar, PAN and bank account numbers. Let them blur part of an image
- An owner never sees a student's full file set. A reviewer chooses what is shared, and the student sees it first
- Log every time someone other than the student opens evidence
- Rate limits on sign-in, uploads, search and suggestions
- Admins and reviewers need two-step verification on their Google accounts, and must be on an allow-list
- Separate development, staging and live databases, storage and keys
- Daily backups, with a restore tested before launch
- Students can download their data and ask for deletion. Say clearly if a counted case leaves an anonymous result behind
- Delete evidence 24 months after a case closes, unless the student or a legal need requires otherwise. **Confirm this period with a lawyer**
- Privacy notice, terms, consent record, breach plan and grievance contact in place before public launch
- No advertising trackers

## 14. Screens

Every screen, its address and its stage are listed in `DESIGN_PLAN.md`, section 5. All of them are drawn on the canvas.

**Rules the screens rely on**
- Anyone can search, compare and read without an account. Saving anything needs one
- After signing in, people return to what they were doing, with the same PG selected
- "Finish later" saves a half-done record and opens it again at the same step
- A student sees exactly what the owner and the public will see before a case is sent
- A checker must first confirm that they have no link to the PG. A case with nothing returned needs two checkers
- Staff pages have their own sign-in and are never linked from the public site

**Design**
- It is a website. It must work equally well at 360 px and 1440 px wide, because many people will open a link from WhatsApp
- Show one clear next step at the top of each stay
- Never rely on colour alone for a rating
- Work on slow connections, with upload progress and retry
- Meet WCAG 2.1 AA, including keyboard use and screen readers
- Follow `DESIGN_PLAN.md` and the first seven pages of the canvas. Ask Swastik before changing the look

## 15. Build stages

### Stage 1: Foundation and directory
Project setup, sign-in, roles, directory, CSV import, search, suggestions.

- [ ] An invalid CSV imports nothing and lists every error
- [ ] Visitors can search without an account
- [ ] A student cannot open any admin route, tested on the server
- [ ] No Google Maps content is stored except place IDs

### Stage 2: Stays and private evidence
Stay setup, agreement, photos, private files, access checks.

- [ ] Student A cannot read, change or guess Student B's data
- [ ] File links stop working after 5 minutes
- [ ] A renamed `.exe` is rejected
- [ ] A stay can be saved half-finished and continued

### Stage 3: Rent log and tenant verification
Monthly payments, evidence checks, routes A, B and C.

- [ ] Each route has passing and failing tests
- [ ] Two payments in the same month do not count as two months
- [ ] A student-opened link can never verify a stay
- [ ] A reused transaction ID is rejected

### Stage 4: Move-out and refund
Notice, photo comparison, deductions, refund tracker, messages, reminders, PDF.

- [ ] Unapproved templates cannot be used
- [ ] Running the reminder job twice sends one email
- [ ] The PDF shows Hindi and Punjabi correctly
- [ ] The two-year date is correct, including for 29 February

### Stage 5: Ratings, reviews and comparison
Case review queue, scoring, owner notice, PG and operator ratings, monthly publishing, student reviews, real monthly cost, compare, questions.

- [ ] Every worked example in section 10 passes
- [ ] Paying more never lowers a score
- [ ] A reviewer with a conflict cannot open the case
- [ ] A 0-point case needs two reviewers
- [ ] 4 cases show no stars, 5 do
- [ ] Disputed cases never count
- [ ] Every test in section 10A passes
- [ ] Real monthly cost uses verified payments only, and says how many students it comes from

### Stage 6: Owner accounts
Claims, checks, confirmations, replies, appeals.

- [ ] An unverified owner can do nothing beyond submitting a claim
- [ ] An owner sees only what was shared
- [ ] A late refund reopens the case and updates the score

### Stage 7: Private pilot
Staging, monitoring, backups, accessibility and security checks, 10 invited students.

- [ ] A backup has been restored successfully
- [ ] Private data does not appear in logs or error reports
- [ ] Load test: 200 people searching at once, with 95% of responses under 1 second
- [ ] All pilot problems rated serious are fixed

### Gate before ratings and reviews go public

The student tools can launch without this. Ratings and reviews stay switched off on the live site until **all** are true:

- [ ] A lawyer has approved the rating method, review rules, wording, templates, terms and privacy notice
- [ ] A second reviewer is in place
- [ ] The owner notice and appeal process has been tested
- [ ] At least 3 PGs have 5 or more counted cases, so launch does not single out one operator

## 16. Work that is not code

1. **Directory research:** find PGs in Law Gate and Green Valley street by street, confirm details from permitted sources, and record which operator runs each building. Claude can prepare the list in chat. It cannot promise to find every PG, so the suggestion form stays open.
2. **Legal review:** a lawyer or LPU's law faculty.
3. **First cases:** past tenants from several operators, not only one.
4. **Smaller PGs:** invite those that return deposits reliably.

Do not name or criticise any operator in launch material.

## 17. Prompts for Claude Code

Use one at a time, after approving the previous stage. `CLAUDE.md` is read at the start of every session, so the skills apply to every stage. Each stage ends with the skills report from that file.

**Stage 1**
> Read CLAUDE.md first and confirm that every skill in it is installed. If one is missing, stop and tell me. Then read PROJECT_BRIEF.md, DESIGN_PLAN.md, RESEARCH.md and design/README.md in full, and build Stage 1 only. First show me a short plan and any questions. Do not invent PGs; use clearly fake data in tests only. When finished, show how each Stage 1 check was met, then stop.

**Stage 2**
> Read PROJECT_BRIEF.md, especially sections 5, 12 and 13. Build Stage 2 only. Write the access-control tests first. When finished, show how each Stage 2 check was met, then stop.

**Stage 3**
> Read PROJECT_BRIEF.md, especially section 8. Build Stage 3 only. Write the verification rules as pure functions, with tests first. When finished, show how each Stage 3 check was met, then stop.

**Stage 4**
> Read PROJECT_BRIEF.md, especially sections 9 and 11. Build Stage 4 only. Do not write legal wording; use placeholder templates marked unapproved. When finished, show how each Stage 4 check was met, then stop.

**Stage 5**
> Read PROJECT_BRIEF.md, especially sections 9, 10 and 10A, and DESIGN_PLAN.md. Build Stage 5 only. Turn the worked examples into failing tests first, then make them pass without changing the expected values. Keep public ratings and reviews switched off. When finished, show how each Stage 5 check was met, then stop.

**Stage 6**
> Read PROJECT_BRIEF.md, especially sections 5, 8 and 9. Build Stage 6 only. When finished, show how each Stage 6 check was met, then stop.

**Stage 7**
> Read PROJECT_BRIEF.md, especially section 13. Build Stage 7 only. List anything that needs my accounts, money or a decision before you start. When finished, show how each Stage 7 check was met, then stop.
