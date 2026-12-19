# Everyday Workshop

Small web apps for everyday life. Each app lives in its own folder under `apps/`, and the site home page is `index.html`.

Live site: https://extaziik.github.io/everyday-workshop/

| App | What it does | Open it |
| --- | --- | --- |
| [IRL Character](apps/irl-character) | Turns your real results (lifts, race times, push-ups, degrees, certificates, languages, books, chess) into a pixel-art RPG character. Each result shows where you stand worldwide, and your level unlocks armor and weapons from Novice to God. | [extaziik.github.io/everyday-workshop/irl-character](https://extaziik.github.io/everyday-workshop/irl-character/) |

## Publishing

`.github/workflows/pages.yml` tests and builds every app and publishes the site to GitHub Pages on each push to `main`:

- `/` is the home page.
- `/irl-character/` is IRL Character.

This needs **Settings → Pages → Source** set to **GitHub Actions**, with `main` as the default branch (it is).

`.github/workflows/ci.yml` runs the tests and a build on every push and pull request.
