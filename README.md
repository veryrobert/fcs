# Pantry kit builder 3

Version 3 of the FoodCloud campus pantry kit builder. Builder 2 is kept on the `builder-2` branch.

## What changed from builder 2

- The welcome page links back to the readiness assessment, top right.
- The first question asks whether you are staff or a student. The answer goes on the quote and PDF, and sets which funding routes the quote page shows.
- The use question offers Pop-up, Permanent and Pick-up. Pick-up is a pantry with no staff, like a parcel locker for food.
- Pop-up offers Cart, Tent and Food truck. Only the cart has a builder. Permanent, Pick-up, Tent and Food truck say "Coming soon" but aren't greyed out. Tapping one opens a short coming-soon page.
- The pop-up kit is an aluminium frame with birch ply. There is no material question, and no material choice in the builder.
- No room view, room plan or + buttons. The PDF shows the cart's footprint in place of a room plan.
- The 3D view uses the studio rendering from the render test:
  - a grey dome backdrop
  - generated birch and OSB textures
  - studio lighting
  - painted soft floor shadows
  - neutral tone mapping, vignette and grain
  - yellow castors
- The questions are centred on the screen.

## Run

    npm install
    npm run dev

## Build

    npm run build

Builds one self-contained file, `dist/index.html`.

## Where to change things

- Readiness assessment link: `ASSESSMENT_URL` near the top of `src/App.jsx`.
- Coming-soon text: `SOON` in `src/App.jsx`.
- Funding routes: `FUNDS` in `src/App.jsx`.
- Backdrop colours: `DOME_LO` and `DOME_HI` in `src/Scene.jsx`.
- Wood textures: `src/textures.js`.

## Publish

Every push to `main` builds the site, encrypts it with the `SITE_PASSWORD` repo secret (`scripts/protect.mjs`: AES-GCM, PBKDF2 key), and publishes it to GitHub Pages at https://foodcloud.store. The build fails rather than publishing without a password.

To change the password: `gh secret set SITE_PASSWORD -R veryrobert/fcs`, then re-run the deploy. "Remember me" lasts 30 days, and each deploy asks for the password again.
