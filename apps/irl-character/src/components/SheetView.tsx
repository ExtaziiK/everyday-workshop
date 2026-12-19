import type { Sheet } from '../model/scoring';
import type { AttrKey } from '../model/types';

const EMPTY_HINT: Record<AttrKey, string> = {
  str: 'Add a lift',
  end: 'Add a run, swim, row or ride',
  spd: 'Add a sprint',
  bld: '',
  skl: 'Add climbing, golf or tennis',
  edu: 'Add your degree',
  exp: 'Add a certificate',
  lng: 'Add a language',
};

export function SheetView({ sheet }: { sheet: Sheet }) {
  const groups = [
    { key: 'physique' as const, label: 'Physique', score: sheet.physique },
    { key: 'mind' as const, label: 'Mind', score: sheet.mind },
  ];
  return (
    <section className="sheet" aria-label="Attributes">
      {groups.map((g) => (
        <div className="group" key={g.key}>
          <div className="group-head">
            <h2>{g.label}</h2>
            <span className="group-score">{Math.round(g.score)}</span>
          </div>
          <ul className="attrs">
            {sheet.attributes
              .filter((a) => a.group === g.key)
              .map((a) => (
                <li key={a.key} className={a.score == null ? 'empty' : ''}>
                  <span className="code">{a.code}</span>
                  <span className="name">
                    {a.label}
                    {a.score == null && <span className="hint">{EMPTY_HINT[a.key]}</span>}
                  </span>
                  <span className="bar" aria-hidden="true">
                    <span style={{ width: `${a.score ?? 0}%` }} />
                  </span>
                  <span className="num">{a.score ?? '–'}</span>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
