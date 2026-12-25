# UX check: nothing may feel awkward

Swastik, 24 December 2026: "aim for world class ui and ux, refer to the top design rules available on the internet so nothing seems awkward to use and see".

These are the best-known public rules, turned into questions about Amanat. **Use this page once for each screen, after the whole screen is on the page, and fix every "no". Then show Swastik.** It is not a reason for a second round of polishing, and never a reason to make the look plainer.

Order of authority: `PROJECT_BRIEF.md`, `CRAFT.md`, the pictures in `design/light/`, this page, `DESIGN_PLAN.md`, then the rest.

## What changed in the pictures today

Measured against these rules, the first pictures had six awkward spots. The pictures in `design/light/` are already corrected. **Build the corrected ones.**

| Awkward | Now | Rule |
|---|---|---|
| The sky filled the whole screen, so nobody could know that a list comes below | The sky ends about 88 px before the bottom of the window (on phones see `PHONE.md`), and the next heading is always in view | 1 |
| Moving along the row of PGs worked only by dragging | Two arrows are always visible on computers. Phones have no row, but a list that you scroll as usual | 2 |
| A first-time visitor did not know what a light is | "Each light is one student" stands under the lights | 6 |
| The filter sentence looked like plain text | The number of PGs stands in front, and each choice is a small pane of glass with an arrow | 5 |
| "Open" did not say what opens | "See this PG" | 9 |
| The timeline had marks without words, and only dragging | "You paid", "Today", "Last day", "Due back", and two arrows | 2, 6 |

Options also have a darker border now (`--edge`), so that they look as if they can be pressed.

## Find your way

1. **Can you see that there is more below?** At 1440 x 900, 1366 x 768, 390 x 700 and 360 x 640, some of the next part is in view
2. **Does everything that moves sideways have visible buttons?** Not only on hover, not only by dragging
3. **Is the main menu always visible, in words?** No hidden menu on a computer
4. **Do you know where you are?** The page is marked in the menu, and Back returns you to the same place, with the same filters
5. **Can you see what is filtered, and how many PGs are left?** The sentence always shows the choices and the number. On phones the button says "Show 7 PGs"

## Understand it

6. **Does every symbol have words the first time you meet it?** Lights, colours, marks on a line, icons
7. **Are the words the student's own?** "Got all of it back", never a term from the code or from law
8. **Does it work as other sites do?** A logo goes to the start, a cross closes, a pane of glass or a small arrow can be pressed, the main button is where the thumb is. Be original in the picture, never in how a control works
9. **Does each button say what happens next?** Never "Open", "Submit" or "OK"
10. **Is there one main button, and does the eye reach it third:** the answer, the proof, the button?
11. **Is it readable outside in the sun?** At least 4.5 to 1 everywhere on the sky, also for the small grey lines

## Do it

12. **Is it big enough?** 44 x 44 px to press, with space between
13. **Does it answer at once?** Something visible within 100 ms, and never more than 400 ms with nothing
14. **Is only one thing asked at a time,** with a short reason where the question is personal, and "I do not know" where that is a fair answer?
15. **Is the likely answer already there?** Last month's rent, today's date, the area they chose before
16. **Can every step be undone or left?** Undo, Back, Close, Finish later. Ask "Are you sure?" only before something that cannot come back
17. **Are mistakes prevented, and if not, explained?** What is wrong, next to the field, and how to fix it. Nothing typed is lost
18. **Does it work without dragging, without a mouse, without sound, without motion, and with text at 200%?**

## Feel it

19. **Is it calm?** On a phone, count the groups on the first screen: at most 3. Take away one thing. If nobody misses it, leave it out. Never take away the light, the sky or the large type
20. **Does it line up?** Every edge on the grid, every gap from the scale, nothing nearly equal
21. **Is the same thing the same everywhere?** Word, colour, place, size, motion
22. **Are the two moments that people remember the best ones?** The answer about a PG, and the day the money comes back
23. **Would you trust it with ₹14,000?** Say where each number comes from. No empty promises, no pressure, no pop-ups
24. **Watch one person use it.** If they stop, ask or tap twice, the screen is wrong, not the person

## How to report

One line for each screen in `NIGHT_REDESIGN.md`: the numbers of the questions that were "no", and what you changed. Question 24 is Swastik's: ask him to try it with 5 students.

## Where the rules come from

| Questions | Source |
|---|---|
| 4, 7, 8, 16, 17, 19, 21 | Nielsen Norman Group, 10 usability heuristics |
| 1, 2, 3 | Nielsen Norman Group: the illusion of completeness, horizontal scrolling, hidden navigation |
| 5 | Baymard Institute: applied filters, product lists |
| 8, 10, 13, 22 | Laws of UX: Jakob, Hick, Doherty, peak-end |
| 12, 18 | Apple Human Interface Guidelines, and WCAG 2.2 |
| 11 | WCAG 2.2, and Nielsen Norman Group on low contrast |
| 14 | GOV.UK Design System: question pages |
