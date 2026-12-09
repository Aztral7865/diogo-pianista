---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

## Scope

`index.html`, a single route: the whole site. Visitor mode: **Persuade** (the visitor decides whether to message Diogo).

## Audience and job

- Piano and music-theory students in Criciúma (or their parents), and couples or event organizers in the region.
- Job: feel his quality, understand the lessons and the event service, then open WhatsApp. Proof: his own photos and his real story (teacher since 13, orchestra since 14, music degree, weddings of many genres). There are no testimonials, videos or prices, and none may be invented.
- Constraints: no audio of any kind, WCAG 2.2 AA, a no-WebGL static fallback, a reduced-motion version, 60 fps on desktop and 30 fps on recent phones.

## Assumptions (unattended run)

The owner asked me to proceed while they sleep. These were decided from the briefing, not confirmed: direction A "Noturno", the idea set in IDEIAS.md, the movement names, and the incipit choice.

## Direction contract

THESIS: The site is one recital played on one real grand piano. Each section is a movement reached by moving the camera around the same instrument, and the menu is a real Chopin score on the music stand. It refuses the scrolling landing page with a hero photo, service cards and a contact strip.

OWN-WORLD: Warm black stage `#0F0D0B`, ivory text `#ECE4D3`, stone gray `#9A9083`, and one brass accent `#B79A62` used only in hairlines, numerals and focus. Bodoni Moda (Didone with optical sizes) for titles and roman numerals; Jost in tracked small caps for labels. Dark, opaque panels with a single brass hairline: no blur, no cards, no icon tiles. The only light paper is the score inside the scene.

STORY: Under one spotlight the visitor uncovers the piano and watches the lacquer turn 360°, then lands on the score. The four movements are I. Prelúdio (who he is), II. Estudos (lessons), III. Noturno (weddings and events) and IV. Coda (contact). They come away believing he has real experience, and they write to him.

FIRST VIEWPORT: Full-bleed WebGL stage. The covered piano sits in the upper half, centered, under a spotlight cone from the upper left with a soft floor reflection. Below it, centered: "Diogo Pianista" in Bodoni Moda as the page's h1, the role line in tracked Jost small caps, Chopin's quote in italic Bodoni, and "Ver o site", a 48 px button with a brass hairline (the primary action). The masthead stays hidden until the reveal ends.

FORM: A diegetic 3D stage with camera-driven navigation, first on my list. seed: none (pinned) "o piano de cauda 3D ultrarrealista num estúdio escuro; o pano branco que cobre o piano e é retirado; o giro da câmera; a partitura como menu; a câmera que muda de lugar a cada seção". Signature interaction: hovering or focusing a movement lights its incipit on the paper and names it in the hint line below the score; in II. Estudos the 3D keys play a slow, silent arpeggio. Motion grammar: the camera leads with long eased moves (1.6–2.4 s), and panels follow with short ease-outs (150–350 ms) only after the camera settles.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Memorable moment

The 360° turn after the cloth slides off, which lands without a pause on a Chopin score that turns out to be the menu.

## Open decisions (for the owner)

The form backend (Formspree is pending an account), a custom domain, and a profile photo of him at a grand piano for an exact calibration.
