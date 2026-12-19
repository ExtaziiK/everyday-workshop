import type { Fact } from '../model/compare';

export function World({ facts }: { facts: Fact[] }) {
  return (
    <section className="world" aria-labelledby="world-title">
      <h2 id="world-title">You vs the world</h2>
      <p className="lede">How your numbers compare with published statistics. Everything here is self-reported for now.</p>
      <div className="facts">
        {facts.map((f) => (
          <article className="fact" key={f.key}>
            <h3>{f.label}</h3>
            <p className="headline">{f.headline}</p>
            {f.pct != null && (
              <div className="meter" role="img" aria-label={`${f.pct} on a scale of 100`}>
                <span style={{ width: `${f.pct}%` }} />
              </div>
            )}
            {f.lines?.map((l) => (
              <p className="line" key={l}>
                {l}
              </p>
            ))}
            <p className="src">{f.note}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
