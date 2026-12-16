# Bringing the studio look into the builder

How the render test's studio look was added to the pantry kit builder in `~/Sites/fcs`.

## Status in builder 3

Builder 3 (on main, live at foodcloud.store) has steps 2 to 7 and step 9. Steps 1 and 8 are still to do.

| Step | Status |
|---|---|
| 1. Shared materials | Not done. Each part still makes its own material. The textures are shared, so it runs, but it's slower to build than it needs to be |
| 2. Wood and OSB textures | Done, in `src/textures.js`, 512 px on phones |
| 3. Material values | Done. The aluminium is at metalness 0.7 instead of 0.9, so it reads as silver against the grey backdrop |
| 4. Lighting | Done. The key light is at 3.6 instead of 4.5, so the tops aren't blown out |
| 5. Backdrop | Done, as a cool grey dome (#eef0f2 to #d3d8de) instead of the warm beige, which read as too cream. Colours are `DOME_LO` and `DOME_HI` in `src/Scene.jsx` |
| 6. Floor shadows | Done, painted under each module and castor. The Lines view keeps contact shadows |
| 7. Post-processing | Done on desktop. Phones get neutral tone mapping from the renderer, without the effects |
| 8. Camera | Not done. The builder is still at 32° |
| 9. PDF capture | Done. The capture skips grain and vignette, with neutral tone mapping |

The rest of this file is the original guide.

## Which engine

Stay on three.js. The Studio and Babylon views in the test look almost the same, because the gain comes from lighting, materials and the backdrop, not from the engine. Babylon would mean:

- rewriting `Scene.jsx` (about 670 lines), or sending the model across as a GLB on every change, which is what the test does and why it pauses for a few seconds on each material change
- losing the drei helpers the builder relies on: `Html` for the + buttons, `RoundedBox`, `Edges` for the Front and Side line drawings, and React Three Fiber's click handling for selecting a bay
- adding about 5 MB to the page

Babylon is worth keeping in the test as a comparison only.

## Where things live now

- `src/Scene.jsx`
  - `MAT`: roughness and metalness per material kind
  - `Box`: every part, with a new material made per mesh
  - `SidePanel`: the slot-together boards
  - `Stage`: lights, environment, floor, the optional wall
  - `Post`: ambient occlusion (N8AO) and anti-aliasing (SMAA)
  - The `Canvas` sits near the bottom, with `ContactShadows`
- `lines` (the outline look for Front and Side) and `hq` (screens 900 px and wider) already switch between quality levels. The studio look only needs to apply when `lines` is off.

## Steps, in order

Each step can be built and checked on its own.

### 1. Shared materials

`Box` makes a new `meshStandardMaterial` for every part. Create the materials once per kit, frame colour and highlight colour, and pass them down through context, the way `useMats` and `Mats` work in `render-test/src/App.jsx`. The textures depend on this: they should be made once, not once per box.

### 2. Wood and OSB textures

1. Move `birchCanvas`, `osbCanvas`, `makeTex` and `rand` from the test into a new `src/textures.js`.
2. Use them for parts where `kind === 'wood'`: shelves, tray boards, side panels, and the cart body and top on the board kits.
3. Give wood parts real-world UVs, so the grain isn't stretched on long thin boards. In the test, `woodBox` does this for boxes (1 texture tile per 1.2 m, grain along the longest side of each face).
4. In `SidePanel`, swap the extrude UVs so the grain runs vertically, as in the test's `SideBoard`.
5. Wood parts use plain boxes rather than `RoundedBox`, because RoundedBox's UVs can't be scaled. At normal viewing distance the 3 mm bevel isn't visible on wood.
6. On phones (not `hq`), build the textures at 512 px instead of 1024.

### 3. Material values

Update `MAT` to the test's values:

| Kind | Roughness | Metalness | Notes |
|---|---|---|---|
| Aluminium | 0.42 | 0.9 | colour #cfd2d6 |
| Paint | 0.6 | – | |
| Crate plastic | 0.7 | – | grey #b5b8bc |
| Birch | 0.75 | – | bump scale 0.6 |
| OSB | 0.88 | – | bump scale 1.2 |

Castors become a yellow wheel (#e4c31f) with a dark fork (#3a3c40).

### 4. Lighting

In `Stage`, for the non-`lines` branch:

1. Replace the four `Lightformer`s with the test's set:
   - a warm key overhead, intensity 4.5
   - a front fill, 1.3
   - a thin rim strip on the left, 1.5
   - a dim back panel, 0.4
2. Add a hemisphere light: intensity 0.55, sky #fff8ee, ground #d9cdb9.
3. Keep one directional light. With the floor shadows in step 6, it no longer needs to cast shadows, and `SoftShadows` can go.

### 5. Backdrop

1. Replace the 60 m floor plane, the shadow plane and the background colour with the dome from the test (`cycGeometry` and `Cyclorama`).
2. Centre the dome on the run (`len / 2, cz`).
3. The colour gradient starts above eye level (y 1.4 m). If it starts lower, a line shows where the floor meets the curve.
4. The optional `wall` plane can stay inside the dome for room context.
5. Decide the colour:
   - the test's warm beige (#ede5d7 to #cbbda6)
   - a cool version closer to the builder's FoodCloud blue, for example #eef3fa to #d5deeb

### 6. Floor shadows

1. Replace `ContactShadows` with painted soft shadows, as in the test's `SoftShadows`: one blurred rectangle per module footprint, plus a small dot under each castor.
2. Work the footprints out from the same `placed` list the modules are drawn from, so they follow adds, removes and turns.
3. They cost almost nothing, look the same from any angle, and don't need re-rendering when the layout changes.
4. In the test, both drei's `ContactShadows` and `AccumulativeShadows` caused problems:
   - hard-edged dark rectangles under the units
   - a grey floor at some angles

### 7. Post-processing

1. In `Post`, add `ToneMapping` (mode `NEUTRAL`), `Vignette` (offset 0.3, darkness 0.35) and `Noise` (opacity 0.03).
2. Set the canvas to `flat` in the studio look, so tone mapping isn't applied twice.
3. Drop N8AO's radius to 0.12. At 0.4 it darkens the whole footprint under a unit with a hard edge.
4. Turn N8AO and grain off on phones (`!hq`).

### 8. Camera

1. The test uses an 18° lens for the product-photo look. The builder uses 32° (`BASE_FOV`), and `Rig`'s fit and inset maths is built around that.
2. Try 24° first, then check the fit with the inspector open (desktop) and with the bottom sheet open (phone).
3. With the dome there's nothing to hide behind the units, so no orbit limits are needed.

### 9. PDF capture

The quote PDF takes its image from the canvas (`preserveDrawingBuffer` is already on). Turn off grain, and possibly the vignette, while capturing, so the printed image is clean.

## Checks after each step

- 3D view on desktop and phone, all four materials, all three highlight colours
- Adding, removing and turning bays: the shadows and fit follow
- Front and Side views still show the line drawing
- Selecting a bay and the + buttons still work
- The PDF image looks right
- Frame rate on a mid-range phone stays smooth

## Cost

The test's `index.html` is about 1.4 MB with three.js alone, about the same as the builder now. The textures are drawn in the page, so there are no image files to load.
