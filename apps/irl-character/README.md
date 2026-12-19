# IRL Character

Your real-life results as a pixel-art RPG character. Enter what you can do, and each result shows where you stand worldwide: Top 3%, Top 0.4%. Your level unlocks armor and weapons in six tiers, from Novice to God.

Try it: https://extaziik.github.io/everyday-workshop/irl-character/

<img src="../../assets/irl-character.png" width="524" alt="The same pixel character at Novice, Veteran, Expert and God tier, with better armor and weapons at each step">

![The app: a character card on the left, and Body results with their Top X% on the right](../../assets/irl-character-app.jpg)

## What goes in

| Category | Subcategory | Results |
| --- | --- | --- |
| Body | Strength | Bench press, back squat, deadlift, overhead press (one-rep max), grip strength |
| | Endurance | 5 km, 10 km, half marathon and marathon times, VO2max, cycling FTP |
| | Stamina | Push-ups in a row, strict pull-ups |
| | Flexibility | Sit and reach |
| | Physique | Body fat (known, or estimated from a tape measure), muscle index (FFMI). Height is shown but not scored. |
| Spirit | Education | Highest degree, other degrees and diplomas |
| | Certifications | Professional certificates, weighted by level |
| | Languages | Each language with its CEFR level |
| | Reading | Books finished in the last 12 months |
| | Chess | Chess.com, Lichess or FIDE rating |

## How results are ranked

- **Top X%** is the share of people with a result at least as good as yours. Body results are compared with adults aged 20 to 79 of your sex worldwide, or only your age decade. Spirit results are compared with all adults worldwide.
- Every result has a population model for each sex and age decade. It is a mix of normal, log-normal and "can't do it yet" groups, fitted to published data. Sources include the FRIEND VO2max registry, the PURE grip-strength study, CSEP push-up norms, race result databases, Eurostat and Gallup reading surveys, and UNESCO education data. The in-app **How it works** page lists the model, key numbers and sources for every result. Where no world survey exists (pull-ups, languages), it says the figures are estimates.
- **Score**, 0 to 100: 50 + 12.5 × z of your mid-rank share, so the median person scores 50 and Top 2% scores about 76.
- **Subcategory**: its best score, plus a small bonus for other strong results. **Body** and **Spirit**: the five subcategories, best first, weighted 36 / 24 / 18 / 13 / 9%. Empty ones count as zero.
- **Level**: 60% of the stronger side plus 40% of the other, from 1 to 99. Your class title comes from your best body and spirit subcategories, for example *Ranger-Artificer*.

| Tier | Levels | Armor | Weapons |
| --- | --- | --- | --- |
| Novice | 1–44 | Padded vest, Apprentice robe | Wooden sword, Walking stick, Hatchet |
| Intermediate | 45–57 | Leather armor, Traveler's coat | Iron sword, Oak staff, Iron axe |
| Veteran | 58–66 | Chainmail, Battle robe | Steel longsword, Crystal staff, War hammer |
| Expert | 67–74 | Plate armor, Runed robe | Runeblade, Arcane staff, Battle axe |
| Lord | 75–83 | Royal plate, Archmage robe | Kingsblade, Sun staff, Great hammer |
| God | 84–99 | Celestial plate, Astral vestments | Starblade, Staff of eternity, Thunder hammer |

The Look tab sets skin, build, hair, eyes, bodysuit and their colours. Armor and weapons can be picked from any tier you have unlocked; Auto wears the best one.

## Run it

Needs Node 20.19 or later.

```sh
npm install
npm run dev      # local server with hot reload
npm test         # model, sprite and share-link tests (Vitest)
npm run build    # type-check and build into dist/
```

## Where the data goes

Nowhere. Your character is saved in your browser's local storage, and saves from the first (3D) version are converted automatically. A share link carries the stats inside the link itself, so whoever opens it sees exactly what you entered. Opening someone's link does not replace your own character unless you edit theirs.

## Code map

- `src/model/`: no UI code.
  - `metrics.ts`: every result, with its population model, method note and sources.
  - `stats.ts`: distributions, Top X% and the score.
  - `scoring.ts`: subcategories, Body and Spirit, level and class title.
  - `tiers.ts`: the six tiers and their first levels.
  - `catalog.ts`: degrees, language levels, chess platforms and common certificates.
  - `profile.ts`: defaults, the example, and checking saved or shared data, including v1 conversion.
  - `share.ts`: share links.
  - `types.ts`, `util.ts`: shared types and helpers.
- `src/sprite/`: the pixel renderer, drawn from code with no image files.
  - `palette.ts`: colour ramps.
  - `layer.ts`: pixel layers and outlines.
  - `body.ts`: body layout for each build.
  - `art.ts`: hair and eye maps.
  - `gear.ts`: 12 armors and 18 weapons.
  - `render.ts`: puts it together, with idle animation.
- `src/components/`: the React interface.

## Next

- Open leaderboard: accounts and a database (for example Supabase), with sanity limits on impossible numbers.
- Verified leaderboard: each result marked self-reported or verified. Certificates through badge links (Credly and similar), races through official results, lifts through a video showing a code from the site, degrees through document review.
- More results: swimming, rowing, climbing grades, team sports, martial arts.
- Comparisons by country as well as worldwide.
