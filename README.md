# Pantry kit builder

FoodCloud campus pantry kit builder (builder 2, with room plan).

Vite, React 18, three.js 0.170 with React Three Fiber and drei.

## Run

    npm install
    npm run dev

## Build

    npm run build

The build is one self-contained file, `dist/index.html` (vite-plugin-singlefile). That file is what gets published to the artifact.

## Files

- `src/App.jsx` – questions, layout panels, desktop and phone layouts
- `src/Scene.jsx` – 3D model, camera, materials
- `src/RoomPlan.jsx` – 2D room plan
- `src/model.js` – layout rules, plan geometry, parts and build time
- `src/data.js` – modules, kits, colours, extras, prices
- `src/pdf.js` – PDF quote
- `src/icons.js` – Rob's line icons as SVG
- `src/mark.js` – FoodCloud mark
- `src/styles.css`

## Publish

Every push to `main` builds the site, encrypts it with the `SITE_PASSWORD` repo secret (staticrypt), and publishes it to GitHub Pages at https://foodcloud.store. The build fails rather than publishing without a password.

To change the password: `gh secret set SITE_PASSWORD -R veryrobert/fcs`, then re-run the deploy. People who ticked "Remember me" stay signed in for 30 days unless the salt in `.staticrypt.json` changes too.
