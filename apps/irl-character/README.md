# IRL Character

Your real-life stats as a 3D game character. Enter your body measurements, lifts, sport results, degrees, certificates and languages. The figure reshapes as you type, and your level, class and attributes update.

Try it: https://extaziik.github.io/everyday-workshop/irl-character/

![The example character, a level 47 Iron Scholar](../../assets/irl-character.jpg)

## What it scores

Eight attributes, each from 0 to 100, in two groups.

| Group | Attribute | Comes from |
| --- | --- | --- |
| Physique | **STR** Strength | Bench, squat, deadlift, overhead press and pull-ups, as multiples of body weight against common gym standards. Adjusted for body weight, sex and age; DOTS shown for the powerlifting total. |
| | **END** Endurance | Mile to marathon, 400 m to 1500 m swim, 2 km row, cycling FTP (W/kg). Age-graded against roughly world-record level. |
| | **SPD** Speed | 100 m and 400 m sprints, 50 m and 100 m swims. Age-graded. |
| | **BLD** Build | Fat-free mass index (normalised to 1.80 m), scaled down when body fat is far from an athletic range. Capped when body fat is only estimated from BMI. |
| | **SKL** Sport skill | Bouldering (V grades), sport climbing (French grades), golf handicap, tennis UTR. |
| Mind | **EDU** Education | Highest degree, plus a little for each extra one. |
| | **EXP** Expertise | Certificates weighted by level (foundational to expert), each extra one worth 80% of the one before. |
| | **LNG** Languages | CEFR levels; your mother tongue gives a small base, each extra language counts a bit less. |

Physique and Mind each count their best attribute most (60%), then less for the next ones. The level is 65% of the stronger group plus 35% of the weaker one, so specialists are not stuck at the bottom. Your class title comes from your two best attributes, for example *Iron Scholar* or *Tireless Cluster Captain*.

The page explains every rule in "How the scores work", and the "You vs the world" cards say where each comparison comes from.

## Run it

Needs Node 20.19 or later.

```sh
npm install
npm run dev      # local server with hot reload
npm test         # scoring tests (Vitest)
npm run build    # type-check and build into dist/
```

## Where the data goes

Nowhere. Your character is saved in your browser's local storage. A share link carries the stats inside the link itself, so whoever opens it sees exactly what you entered. Opening someone's link does not replace your own character unless you edit theirs.

## Code map

- `src/model/`: scoring, with no UI code. `body.ts` (body fat, FFMI, Build), `strength.ts`, `events.ts` (sports and age grading), `mind.ts`, `scoring.ts` (attributes, level, class), `compare.ts` (world comparisons), `share.ts`.
- `src/data/reference.ts`: the published figures and their sources.
- `src/three/`: the procedural figure (`figure.ts`) and the scene (`stage.ts`). The figure is built from code, with no model files.
- `src/components/`: the React interface.

## Next

- Open leaderboard: accounts and a database (for example Supabase), with sanity limits on impossible numbers.
- Verified leaderboard: each stat marked self-reported or verified. Certificates through badge links (Credly and similar), races through official results, lifts through a video showing a code from the site, degrees through document review.
- More sports and ratings: chess, team sports, triathlon, martial arts.
- Height and education compared by country, not only worldwide.
