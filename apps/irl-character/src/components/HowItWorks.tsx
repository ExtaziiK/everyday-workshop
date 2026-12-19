import { BANDS, BAND_WEIGHTS, BODY_SUBS, METRICS, SPIRIT_SUBS } from '../model/metrics';
import { CATEGORY_WEIGHTS } from '../model/scoring';
import { scoreFromShare } from '../model/stats';
import { TIERS } from '../model/tiers';
import { ARMORS, WEAPONS } from '../sprite/gear';
import type { SubKey } from '../model/types';

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

function MetricTable({ sub }: { sub: SubKey }) {
  const list = METRICS.filter((m) => m.sub === sub);
  return (
    <div className="table-wrap">
      <table className="method">
        <thead>
          <tr>
            <th scope="col">Result</th>
            <th scope="col">Compared with</th>
            <th scope="col">Model</th>
            <th scope="col">Numbers</th>
            <th scope="col">Sources</th>
          </tr>
        </thead>
        <tbody>
          {list.map((m) => (
            <tr key={m.key}>
              <th scope="row">
                {m.label}
                {!m.scored && <span className="tag">not scored</span>}
              </th>
              <td data-label="Compared with">{m.method.population}</td>
              <td data-label="Model">{m.method.model}</td>
              <td data-label="Numbers">{m.method.numbers}</td>
              <td data-label="Sources">
                <ul>
                  {m.method.sources.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HowItWorks({ onBack }: { onBack: () => void }) {
  const examples = [0.5, 0.16, 0.02, 0.001];
  return (
    <article className="how" aria-labelledby="how-title">
      <button type="button" className="secondary back" id="how-back" onClick={onBack}>
        Back to character
      </button>
      <h1 id="how-title">How it works</h1>

      <section aria-labelledby="how-scoring">
        <h2 id="how-scoring">Scoring</h2>
        <dl className="formulas">
          <div>
            <dt>Top X%</dt>
            <dd>Share of the comparison group with a result at least as good as yours.</dd>
          </div>
          <div>
            <dt>Worldwide</dt>
            <dd>
              Adults 20–79 of your sex for body results, mixed by age group ({BANDS.map((b, i) => `${b}: ${pct(BAND_WEIGHTS[i])}`).join(', ')}). All adults for spirit results. "My age" uses your
              decade only.
            </dd>
          </div>
          <div>
            <dt>Score</dt>
            <dd>
              50 + 12.5 × z, where z is the standard normal quantile of your mid-rank share. {examples.map((e) => `Top ${pct(e)} → ${Math.round(scoreFromShare(e))}`).join(' · ')}.
            </dd>
          </div>
          <div>
            <dt>Subcategory</dt>
            <dd>Best score in it, plus 5% of every other result's points above 50 (at most +4).</dd>
          </div>
          <div>
            <dt>Body, Spirit</dt>
            <dd>The five subcategories sorted best first, weighted {CATEGORY_WEIGHTS.map((w) => `${Math.round(w * 100)}%`).join(' / ')}. Empty ones count as 0.</dd>
          </div>
          <div>
            <dt>Level</dt>
            <dd>60% of the stronger side + 40% of the other, rounded down, 1 to 99.</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="how-tiers">
        <h2 id="how-tiers">Tiers and gear</h2>
        <div className="table-wrap">
          <table className="method tiers-table">
            <thead>
              <tr>
                <th scope="col">Tier</th>
                <th scope="col">Levels</th>
                <th scope="col">Armor</th>
                <th scope="col">Weapons</th>
              </tr>
            </thead>
            <tbody>
              {TIERS.map((t, i) => (
                <tr key={t.key}>
                  <th scope="row">
                    <span className="tier-dot" style={{ background: t.color }} aria-hidden="true" />
                    {t.name}
                  </th>
                  <td data-label="Levels">{i + 1 < TIERS.length ? `${t.min}–${TIERS[i + 1].min - 1}` : `${t.min}–99`}</td>
                  <td data-label="Armor">
                    {ARMORS.filter((a) => a.tier === t.key)
                      .map((a) => a.name)
                      .join(', ')}
                  </td>
                  <td data-label="Weapons">
                    {WEAPONS.filter((w) => w.tier === t.key)
                      .map((w) => w.name)
                      .join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="how-body">
        <h2 id="how-body">Body</h2>
        {BODY_SUBS.map((s) => (
          <div key={s.key} className="how-sub">
            <h3>{s.label}</h3>
            <MetricTable sub={s.key} />
          </div>
        ))}
      </section>

      <section aria-labelledby="how-spirit">
        <h2 id="how-spirit">Spirit</h2>
        {SPIRIT_SUBS.map((s) => (
          <div key={s.key} className="how-sub">
            <h3>{s.label}</h3>
            <MetricTable sub={s.key} />
          </div>
        ))}
      </section>

      <section aria-labelledby="how-limits">
        <h2 id="how-limits">Limits</h2>
        <ul className="limits">
          <li>Results are self-reported and not verified.</li>
          <li>World figures are modelled from the national and survey data listed above; where no world survey exists the table says so.</li>
          <li>Your data stays in this browser. A share link carries it inside the link itself.</li>
        </ul>
      </section>
    </article>
  );
}
