# Little Meltemi

A calm, painterly island drive in the browser. Everything is made by code: there are no image, model or sound files.
The whole game is one file, `index.html`.

## Play
Open `index.html` in a recent Chrome, Edge, Firefox or Safari.

| | Controller | Keyboard |
|---|---|---|
| Go / brake, reverse | RT / LT | W / S or arrows |
| Steer | left stick | A / D or arrows |
| Look around | right stick | drag the mouse |
| Handbrake | RB | Space |
| Honk | B | H |
| Camera | Y | C |
| Let the raccoon drive | LB | F |
| Time of day / van colour | D-pad up / down | T / V |
| Menu / back to the road | Start / Back | Esc / R |

On a phone or tablet, touch controls appear by themselves.

## Put it online for free
**GitHub Pages:** create a public repository, upload the contents of this folder, then open Settings > Pages and choose "Deploy from a branch", `main`, `/ (root)`.

**Cloudflare Pages:** connect that repository (no build command, output folder `/`), or upload the folder directly.

## Change it
The source is in `src/`. Run `npm install` once, then `npm run build` to write a new `index.html`.

## Also on the controls

- **G** (or D-pad left) opens the big map: pick a village, follow the dots or let the raccoon drive there.
- **C** (or Y) steps through nine views, among them the raccoon's eyes, the passenger seat, the back seat and the bonnet. The right stick or a mouse drag looks around in all of them.
