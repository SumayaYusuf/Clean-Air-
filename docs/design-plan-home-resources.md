# Design plan: Homepage + Resources

Follows `.claude/skills/frontend-design/SKILL.md`.

## Subject
A research-backed public resource for licensed childcare providers on protecting
young children from wildfire smoke. Readers are busy providers, often on phones
during smoke season, plus policymakers and funders. Job: understand the risk,
then reach a resource or action fast.

## Draft 1 (rejected)
Aqua page, rotated sticker headings, findings in three rounded icon cards with
grey shadows, tracked-caps eyebrow over every heading, asks as a 01–05 card
grid, three identical "Where to start" icon cards with arrows, gradient band.

Critique: this is the skill's "SaaS card kit" plus "template chrome". Nothing in
it comes from indoor air or childcare; it would fit any nonprofit.

## Revised plan
**Signature element:** a pleated edge, like HEPA filter media: the thing that
turns hazy outdoor air into a clean indoor room. The site does the same for
information (it filters). Used once per page only: the top of the homepage
resources band, and the Resources assistant card.

**Color** (locked brand + one supporting tone)
| Token | Hex | Role |
|---|---|---|
| Deep teal | #0E5A66 | headings, links, primary surfaces |
| Ink teal | #0B3B43 | darkest surface (header when stuck) |
| Brand teal | #1FA2B5 | rules, underlines, large graphics; never small text on white |
| Aqua tint | #E3F5F7 | alternating section background |
| Haze teal | #9CCBD3 | borders and dividers |
| **Slate teal** | **#3F5E64** | **added:** secondary text only (7.0:1 white, 6.2:1 aqua) |

No amber or red: they read as AQI levels, and thresholds aren't ours to imply.

**Type:** Outfit only (already the site face; the skill allows a single family).
Scale 1.25 from a 17px base for phone readers: 14 / 17 / 21 / 27 / 34 / 42.
Measure under ~68ch; supporting text line-height 1.55.

**Layout:** left-aligned to the header's 1280px container; one column on
mobile. Sections alternate white and aqua. No eyebrows. Cards only for things
that are links. Borders rather than shadows. Radius by size: 16 panels, 12
cards, 10 buttons, full-round only for filter chips (toggles).

**Numbering:** asks keep small numerals because the intro says "five ways";
they aren't a sequence, so no oversized 01–05 markers.

**Motion:** none unprompted. Colour-only hover and focus, off under
prefers-reduced-motion.
