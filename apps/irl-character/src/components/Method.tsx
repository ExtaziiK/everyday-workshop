import { SOURCES } from '../data/reference';

const RULES = [
  ['Level', 'The stronger of Physique and Mind counts 65%, the other 35%, so a specialist on one side is not stuck at the bottom.'],
  ['Physique and Mind', 'Your best attribute counts most (60%), then the next ones less and less. A marathoner who never lifts still scores well.'],
  ['Strength', 'Each lift as a multiple of body weight against common gym standards, from beginner to elite, adjusted for body weight, sex and age. 100 is world-class.'],
  ['Endurance and speed', 'Age-graded: your time as a share of about world-record level for your age and sex, the way masters athletics compares runners. Cycling uses watts per kilo.'],
  ['Build', 'Muscle from your fat-free mass index, normalised to 1.80 m, scaled down when body fat is far from an athletic range. With body fat only estimated from BMI, Build stays capped, because BMI cannot tell muscle from fat.'],
  ['Sport skill', 'Climbing grade, golf handicap or tennis UTR, on a scale up to the best in the world.'],
  ['Education', 'Your highest degree, plus a little for each additional one.'],
  ['Expertise', 'Certificates weighted by level. Each extra one counts 80% of the one before, so a pile of entry-level certificates cannot beat a few hard ones.'],
  ['Languages', 'CEFR levels. Your mother tongue gives a small base, and each extra language counts a bit less than the one before.'],
];

export function Method() {
  return (
    <section className="method" aria-labelledby="method-title">
      <h2 id="method-title">How the scores work</h2>
      <dl className="rules">
        {RULES.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h3>Coming next: leaderboards you can trust</h3>
      <p>
        Every stat will be marked self-reported or verified. The open leaderboard counts everything but rejects impossible numbers. The verified
        leaderboard counts only stats that were checked: certificate badge links, official competition results, a lift video showing a code from
        the site, and document review for degrees.
      </p>
      <p className="muted">Your character is saved in this browser only. Nothing is uploaded.</p>
      <h3>Sources</h3>
      <ul className="sources">
        {SOURCES.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          </li>
        ))}
        <li>Body fat: US Navy tape formula; Deurenberg et al. (1991) from BMI. Muscle ranges: Kyle et al. (2003); Kouri et al. (1995).</li>
        <li>Lift totals: DOTS formula. Reference times: about world-record level, rounded.</li>
      </ul>
    </section>
  );
}
