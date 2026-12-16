# Pantry kit builder – research and what it means for the builder

What the last rounds of research found, and the rules the builder should follow as a result. Status is checked against builder 3, the version on main and live at foodcloud.store since 16 December 2026. Builder 2 is kept on the `builder-2` branch.

## Sources

| Source | What it is |
|---|---|
| [Pantry testing report](https://claude.ai/artifact/DACoeuQwMZfGEj1JhacrjW) | Beta 1 and Beta 2 testing with people: interviews, scenario cards, 14 forms, decisions made (10 Dec) |
| [Pantry kit builder – review report](https://claude.ai/artifact/B75dhNLSKm2DjF986Te4Xk) | Simulated testing of the builder: mobile, desktop, accessibility, usability, flows, design, layout logic, 12 briefs (6 Dec) |
| [Pop-up pantry – funding, partnerships and precedents](https://claude.ai/artifact/WQo55Jx1GbBJpcnXMqrGFh) | Funding paths and material partners in detail |
| [Campus pantry service blueprint](https://claude.ai/artifact/N9wPo8WZxTipkpCUjxoQSD) | The service from configurator to built kit, pop-up and permanent side by side |

The links open only for Rob.

## What builder 3 changed

Builder 3 simplified the builder around the Beta 2 decisions:

- **Staff or student.** This is the first question. The answer goes on the quote and PDF, and sets which funding routes the quote page shows.
- **Pop-up, permanent or pick-up.** This is the next question. Pick-up is a pantry with no staff, like a parcel locker for food.
- **Pop-up types.** Pop-up offers Cart, Tent and Food truck.
  - Only the cart has a builder.
  - Permanent, Pick-up, Tent and Food truck show "Coming soon" without being greyed out. Each opens a short page saying it will be a standard kit.
- **One material.** The pop-up kit is an aluminium frame with birch ply panels. There is no material question or choice.
- **No room plan.** The room view, room plan and + buttons are gone. The PDF shows the cart's footprint in place of a room plan.
- **Studio rendering.** The 3D view uses the render test's studio look:
  - a cool grey dome backdrop
  - generated birch and OSB textures
  - studio lighting
  - painted soft floor shadows
  - neutral tone mapping, vignette and grain
  - yellow castors

  See `render-test/IMPLEMENTING.md`.
- **Readiness assessment link.** The welcome page links back to the readiness assessment.

The permanent layout rules are still in the code, ready for when Permanent comes back.

## Decisions from Beta 2

From the testing report. These set the direction for the builder.

- **Who it's for.** Smaller and further education colleges with no dedicated pantry room, often spread across several buildings.
- **Pop-up first.** A mobile pantry where people already gather, against a wall or walk-around.
- **Someone responsible.** A named staff member is responsible, so it lasts beyond one year's committee.
- **Feels like a shop.** No sign-in at the shelf, and takeaway bags people want.
- **Material.** A light aluminium frame with wooden panels. Parts can be replaced.
- **Getting one.** The configurator gives a quote to take to whoever funds it.

## What people chose for the kit

Five kit forms, plus one handwritten note.

| Finding | What the builder should do | Status |
|---|---|---|
| 5 of 5 chose a flat worktop | Keep the counter module, and give carts and low bays a usable flat top | Counter and cart top exist |
| 5 of 5 chose double-sided access | Floating placement builds both faces. Pop-up carts are walk-around | Done: placement comes from the room plan |
| 4 of 5 chose an aluminium T-slot frame | Use the aluminium frame | Done: the pop-up kit is an aluminium frame with birch ply, with no other option |
| 4 of 5 wanted it delivered flatpack | Say on the quote that it arrives flatpack, with crew and build time | Build time and crew shown. The quote doesn't say flatpack yet |
| 4 of 5 chose two locking and two swivel wheels | Specify castors as two locking (braked) and two plain swivel, in the parts list and PDF | Done: "Castor set, 4 wheels, 2 braked" |
| Signage split 2 to 2, branded and unbranded | Keep signs as a toggle | Done |
| "More shelves for trays, a handle to carry or wheel" | Add a handle to the cart. Consider an extra tray shelf option | Not yet. The frame's top rails can be gripped, but there is no handle |

Students (8 forms) mostly answered service questions, such as lunchtime, the Pink Room or concourse, and asking the students' union. The ones that touch the builder:

- **Tote bags.** 4 of 8 would bring their own bag, so tote bags stay as an extra.
- **Pop-up and build time.** 4 of 8 would help set it up, so the pop-up default and the per-session set-up time matter.

## What the interviews meant for materials

| Person | Point | What the builder should do | Status |
|---|---|---|---|
| Gavin Stokes, DPER | A big frame he could customise, like giant Lego | Modules added, removed and reordered freely | Done |
| Trevor, university | Estates and the fire officer will want a material that won't burn | Offer a fire-rated board (MEDITE makes a fire-rated MDF) and show the fire class on the quote and PDF | Not yet |
| Sophie Dempsey, architect | Steel carries high embodied carbon; wood suits FoodCloud better, with cover if it stands outside | No steel options. If outdoor use is added, add a cover | Done for steel; outdoor not covered |
| Anthony Cleary, Maynooth | Aluminium frame with wooden panels | The Aluminium frame kit with board panels | Done |

## Funding and partners on the quote page

Builder 3 shows funding routes on the quote page, chosen by the staff or student answer. The partner cards are still generic: one for timber, one for aluminium and one for funding. The research found real partners.

**Funding paths, split by who applies:**

- **Students**
  - College funds: TU Dublin Green-Campus call (€20,000 pool), Trinity EDI Fund (€10,000 a year), UCC Alumni Fund (equipment).
  - EU Solidarity Project: five or more people aged 18–30 get €630 a month for 2 to 12 months, through Léargas.
  - Stop Hunger Ireland: Sodexo's competition with Enactus.
- **Staff**
  - Student services, sustainability or alumni budgets. DCU's Student Life pays for its pantry.
- **Top-up**
  - Lidl Green Fund (€100,000 in 2026)
  - Tesco Community Fund
  - Council waste prevention grants (up to €1,500)
  - Circular Economy Innovation Grants (about €45,000 a project)

**Material partners:**

| Part | Partner |
|---|---|
| Frame | AMS, Cork |
| Panels | MEDITE SMARTPLY, Waterford |
| Crates and shelving | RackZone, Galway |
| Cold | McGrath Refrigeration, with hire from KPP, Kilkenny |
| Castors | Parnells, Dublin |
| Prototype | Brooks, 18 mm birch ply at about €125 a sheet |

**Status:**

- **Funding paths:** done. Students see college funds, the EU Solidarity Project and Stop Hunger. Staff see college budgets. Both see the top-up and larger grants.
- **Partners:** not yet. Name the real partners on the cards, if FoodCloud is happy to name them.

**Price check from the Enactus scenario.** The scenario puts the entry level at about €400–600. Builder 3's cart shows an estimate of €800–1,020, or €920–1,170 with the cool box for chilled food. Either the prices or the scenario figure needs to change.

## Layout and editing rules from the review report

### Done in builder 2, kept in the code for Permanent

- First question is use (Pop-up or Permanent). The Small, Medium and Large sizes are gone.
- Pop-up skips the room size and offers a cart, with castors on. Tent and food truck are shown as coming soon.
- Chilled food is asked before the layout is built.
- Permanent takes the real room size in metres.
- The measured wall is a live limit, shown as "x of y". Adds that would overflow are blocked.
- Layout rule:
  - (wall − 100 mm) ÷ 0.66 m, rounded down
  - the fridge at the end
  - one bay is a high bay; two or more go low then high
  - the fourth becomes a counter
  - an odd step becomes a drawer tower only beside a fridge or with four bays; otherwise it's a gap
  - too short for a bay: a cart
- Crates show as outlines, labelled "crate spaces". They fill in only when crate packs are bought.
- Placement (wall, floating, mobile) comes from the room plan, not a setting.
- Undo puts back only the removed module. Restart asks first and clears the undo.
- Crew is 2 for any high bay, counter or more than one bay, and 3 above three bays. Build time no longer drops as modules are added.
- The spare logger needs a fridge. Unit prices are exact; only the range is rounded.
- The selected bay is outlined. Bay and add menus are docked in the side panel or bottom sheet.

### Not done yet in builder 3, most important first

1. **Save and share.** Nothing is saved, so a reload loses the pantry. Add autosave with "Continue your pantry" on the welcome page, and a share link so a student can hand a layout to staff or estates.
2. **Site facts for estates.** The PDF now shows the cart's footprint, with a note to check the narrowest door or lift. A full site sheet still needs:
   - W × D × H
   - weight
   - fire class
   - whether it is fixed to a wall
   - power
   - for pop-ups: the narrowest door or lift on the route, checked against the cart (a 690 mm clear door)
   - storage between sessions
3. **Power.** The pop-up cart uses a cool box, so it doesn't need a socket. When Permanent comes back, ask whether there is a socket within 2 m. Without one, offer a cool box instead of a fridge, and no lights.
4. **Wall fixing.** When Permanent comes back, ask whether tall shelving can be fixed to the wall. If not, use low bays only.
5. **How it ends.** The review recommended ending on a request to FoodCloud (a loan) rather than a priced quote, because a quote sent to a finance office starts procurement. The testing report decided the quote goes to whoever funds it. Builder 2 does both: Download quote, and Send to FoodCloud. Decide which leads.
6. **Accessibility.** Still open from the review:
   - focus moves to each screen's heading and back to the opener
   - respect reduced motion in the 3D fly-in and the panels
   - a focus ring with at least 3:1 contrast (the pink is 2.4–2.8:1)
   - darker pink for text
   - a hidden live summary of modules, length and estimate
   - main landmark and h1 on each screen
   - letter shortcuts shown or turned off
7. **Shared materials.** Each part still makes its own material. This is step 1 in `render-test/IMPLEMENTING.md`.
8. **Design.**
   - Trolleys are missing from the PDF drawings.
   - The PDF front drawing has no shelves or height.
   - The side view shows a hard-edged wall wedge.

   Fixed in builder 3: the + buttons are gone, and the parts list names the right board for the kit.
9. **Readiness assessment.** Share answers with the readiness assessment, so facts aren't asked twice, and offer the fridge freely when food safety is at Growing or above.

### Outside the builder

Lending, the loan agreement, delivery, storage, return and transfer belong to the wider service and framework, not this tool.

## Still untested with people

From the testing report's gaps:

- **Facilities.** Nobody from facilities took part, so sign-off, fire safety and where a pantry can stand are untested.
- **Funding.** Who pays for the kit and for keeping it going is still open.
- **FoodCloud.** The kit and the pop-up haven't been tested with FoodCloud yet.
- **Logistics.** How food gets from FoodCloud to the pantry is still to be worked out.

The Enactus at TU Dublin scenario (Blanchardstown) tests three of these:

- whether a student society can carry the funding path on its own
- whether a staff member will take it on beyond one committee year
- whether the kit fits Blanchardstown's shared spaces and its doors and lifts
