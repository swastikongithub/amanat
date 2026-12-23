**This is a short summary for design tools. `DESIGN_PLAN.md` is the original, and it wins whenever the two differ. The look is approved: do not replace it.**

# How Amanat looks

- **Idea:** every question a student has is a heading, and the answer is the first line under it. The one signature element is the record bar: one block for each student, coloured by what happened to their money.
- **Tokens:** `client/src/styles/tokens.css`. Paper `#FDFDFF`, ink `#10161D`, blue for good results, rust for bad ones. Main buttons are ink. Colour is never the only signal.
- **Type:** Familjen Grotesk, with Mukta for Hindi and Mukta Mahee for Punjabi. Nothing is smaller than 15 px. Weights 400, 500 and 600.
- **Grid:** content up to 1200 px wide, margins 16 on phones and 24 above that. A main column plus 360 px at the side. Spacing 4, 8, 12, 16, 20, 24, 32, 40, 48, 72.
- **Shape:** 14 px corners on controls, 20 on boxes, 28 on sheets. No shadows, no cards inside cards, no small labels above headings, no emoji.
- **Backgrounds:** three-colour gradients in `client/src/lib/skies.js`, on My deposit, sign-up and the strip behind student pages only. Swastik chose them. Text colour on them is worked out, never typed.
- **Motion:** 150 to 250 ms on controls, 700 ms from one gradient to another. No page-load animations.
