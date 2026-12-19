import { useState } from 'react';
import type { BodyInputs, BodySub, Cert, CertTier, Profile, Scope, SpiritInputs, SpiritSub, SubKey } from '../model/types';
import type { Sheet } from '../model/scoring';
import { BANDS, BODY_SUBS, SPIRIT_SUBS, bandOf, bodyFat, ffmi, totalDegrees } from '../model/metrics';
import { CERT_CATALOG, CERT_TIERS, CHESS_PLATFORMS, DEGREES, LANG_LEVELS } from '../model/catalog';
import { LIMITS } from '../model/profile';
import { formatTop } from '../model/stats';
import { uid } from '../model/util';
import { NumberField, Row, Segmented, Select, TimeField, TopChip } from './fields';

interface SubTilesProps<K extends SubKey> {
  id: string;
  label: string;
  subs: Array<{ key: K; label: string }>;
  sheet: Sheet;
  active: K;
  onPick: (k: K) => void;
}

/** The five subcategories as tabs, each showing its best standing. */
function SubTiles<K extends SubKey>({ id, label, subs, sheet, active, onPick }: SubTilesProps<K>) {
  const move = (dir: number) => {
    const i = subs.findIndex((s) => s.key === active);
    const next = subs[(i + dir + subs.length) % subs.length];
    onPick(next.key);
    document.getElementById(`${id}-${next.key}`)?.focus();
  };
  return (
    <div className="subs" role="tablist" aria-label={label}>
      {subs.map((s) => {
        const r = sheet.subs[s.key];
        const on = s.key === active;
        return (
          <button
            key={s.key}
            id={`${id}-${s.key}`}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={`${id}-panel`}
            tabIndex={on ? 0 : -1}
            className={`sub${on ? ' on' : ''}${r.score == null ? ' unset' : ''}`}
            onClick={() => onPick(s.key)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') (e.preventDefault(), move(1));
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') (e.preventDefault(), move(-1));
            }}
          >
            <span className="sub-label">{s.label}</span>
            <span className="sub-top">{r.top != null ? formatTop(r.top) : '–'}</span>
            <span className="sub-bar" aria-hidden="true">
              <span style={{ width: `${r.score ?? 0}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

const topOf = (sheet: Sheet, key: string) => {
  const m = sheet.metrics[key];
  return m ? formatTop(m.top) : null;
};

interface PanelProps<K> {
  profile: Profile;
  sheet: Sheet;
  onChange: (p: Profile) => void;
  sub: K;
  onSub: (k: K) => void;
}

export function BodyPanel({ profile, sheet, onChange, sub, onSub, scope, onScope }: PanelProps<BodySub> & { scope: Scope; onScope: (s: Scope) => void }) {
  const b = profile.body;
  const set = (patch: Partial<BodyInputs>) => onChange({ ...profile, body: { ...b, ...patch } });
  const chip = (key: string) => <TopChip top={topOf(sheet, key)} />;
  const people = profile.sex === 'male' ? 'Men' : 'Women';
  const fat = bodyFat(profile);
  const lean = ffmi(profile);

  return (
    <div className="panel">
      <div className="basics">
        <Segmented
          id="sex"
          label="Sex"
          value={profile.sex}
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
          ]}
          onChange={(sex) => onChange({ ...profile, sex })}
        />
        <NumberField id="age" label="Age" value={profile.age} limit={LIMITS.age} required onChange={(v) => v != null && onChange({ ...profile, age: v })} />
        <NumberField id="height" label="Height" unit="cm" value={profile.heightCm} limit={LIMITS.heightCm} required onChange={(v) => v != null && onChange({ ...profile, heightCm: v })} />
        <NumberField id="weight" label="Weight" unit="kg" value={profile.weightKg} limit={LIMITS.weightKg} required onChange={(v) => v != null && onChange({ ...profile, weightKg: v })} />
      </div>

      <Segmented
        id="scope"
        label="Compared with"
        value={scope}
        options={[
          { value: 'world', label: `${people} worldwide` },
          { value: 'age', label: `${people} ${BANDS[bandOf(profile.age)]}` },
        ]}
        onChange={onScope}
      />

      <SubTiles id="body-sub" label="Body" subs={BODY_SUBS} sheet={sheet} active={sub} onPick={onSub} />

      <div className="rows" role="tabpanel" id="body-sub-panel" aria-labelledby={`body-sub-${sub}`}>
        {sub === 'strength' && (
          <>
            <Row chip={chip('bench')}>
              <NumberField id="bench" label="Bench press" unit="kg" placeholder="1RM" limit={LIMITS.bench} value={b.bench} onChange={(v) => set({ bench: v })} />
            </Row>
            <Row chip={chip('squat')}>
              <NumberField id="squat" label="Back squat" unit="kg" placeholder="1RM" limit={LIMITS.squat} value={b.squat} onChange={(v) => set({ squat: v })} />
            </Row>
            <Row chip={chip('deadlift')}>
              <NumberField id="deadlift" label="Deadlift" unit="kg" placeholder="1RM" limit={LIMITS.deadlift} value={b.deadlift} onChange={(v) => set({ deadlift: v })} />
            </Row>
            <Row chip={chip('ohp')}>
              <NumberField id="ohp" label="Overhead press" unit="kg" placeholder="1RM" limit={LIMITS.ohp} value={b.ohp} onChange={(v) => set({ ohp: v })} />
            </Row>
            <Row chip={chip('grip')}>
              <NumberField id="grip" label="Grip, best hand" unit="kg" limit={LIMITS.grip} value={b.grip} onChange={(v) => set({ grip: v })} />
            </Row>
          </>
        )}
        {sub === 'endurance' && (
          <>
            <Row chip={chip('run5k')}>
              <TimeField id="run5k" label="5 km" placeholder="25:00" limit={LIMITS.run5k} value={b.run5k} onChange={(v) => set({ run5k: v })} />
            </Row>
            <Row chip={chip('run10k')}>
              <TimeField id="run10k" label="10 km" placeholder="52:00" limit={LIMITS.run10k} value={b.run10k} onChange={(v) => set({ run10k: v })} />
            </Row>
            <Row chip={chip('runHalf')}>
              <TimeField id="runHalf" label="Half marathon" placeholder="1:55:00" limit={LIMITS.runHalf} value={b.runHalf} onChange={(v) => set({ runHalf: v })} />
            </Row>
            <Row chip={chip('runMarathon')}>
              <TimeField id="runMarathon" label="Marathon" placeholder="3:59:00" limit={LIMITS.runMarathon} value={b.runMarathon} onChange={(v) => set({ runMarathon: v })} />
            </Row>
            <Row chip={chip('vo2max')}>
              <NumberField id="vo2max" label="VO2max" unit="ml/kg/min" limit={LIMITS.vo2max} value={b.vo2max} onChange={(v) => set({ vo2max: v })} />
            </Row>
            <Row chip={chip('ftp')}>
              <NumberField id="ftp" label="Cycling FTP" unit="W" limit={LIMITS.ftp} value={b.ftp} onChange={(v) => set({ ftp: v })} />
            </Row>
          </>
        )}
        {sub === 'stamina' && (
          <>
            <Row chip={chip('pushups')}>
              <NumberField id="pushups" label="Push-ups in a row" unit="reps" limit={LIMITS.pushups} value={b.pushups} onChange={(v) => set({ pushups: v })} />
            </Row>
            <Row chip={chip('pullups')}>
              <NumberField id="pullups" label="Strict pull-ups" unit="reps" limit={LIMITS.pullups} value={b.pullups} onChange={(v) => set({ pullups: v })} />
            </Row>
          </>
        )}
        {sub === 'flexibility' && (
          <Row chip={chip('sitReach')}>
            <NumberField id="sitReach" label="Sit and reach, past toes" unit="cm" placeholder="−5 if short" limit={LIMITS.sitReach} value={b.sitReach} onChange={(v) => set({ sitReach: v })} />
          </Row>
        )}
        {sub === 'physique' && (
          <>
            <Segmented
              id="fat-mode"
              label="Body fat"
              value={b.bodyFatMode}
              options={[
                { value: 'known', label: 'I know it' },
                { value: 'tape', label: 'Tape measure' },
                { value: 'none', label: 'Skip' },
              ]}
              onChange={(bodyFatMode) => set({ bodyFatMode })}
            />
            {b.bodyFatMode === 'known' && (
              <Row chip={chip('bodyFat')}>
                <NumberField id="bodyFatPct" label="Body fat" unit="%" limit={LIMITS.bodyFatPct} value={b.bodyFatPct} onChange={(v) => set({ bodyFatPct: v })} />
              </Row>
            )}
            {b.bodyFatMode === 'tape' && (
              <>
                <Row chip={<span className="chip empty" aria-hidden="true" />}>
                  <NumberField id="waist" label="Waist at navel" unit="cm" limit={LIMITS.waistCm} value={b.waistCm} onChange={(v) => set({ waistCm: v })} />
                </Row>
                <Row chip={<span className="chip empty" aria-hidden="true" />}>
                  <NumberField id="neck" label="Neck" unit="cm" limit={LIMITS.neckCm} value={b.neckCm} onChange={(v) => set({ neckCm: v })} />
                </Row>
                {profile.sex === 'female' && (
                  <Row chip={<span className="chip empty" aria-hidden="true" />}>
                    <NumberField id="hip" label="Hips, widest" unit="cm" limit={LIMITS.hipCm} value={b.hipCm} onChange={(v) => set({ hipCm: v })} />
                  </Row>
                )}
                <Row chip={chip('bodyFat')} className="result">
                  <span className="result-label">Body fat</span>
                  <span className="result-value">{fat != null ? `${fat.toFixed(1)} %` : '–'}</span>
                </Row>
              </>
            )}
            <Row chip={chip('ffmi')} className="result">
              <span className="result-label">Muscle (FFMI)</span>
              <span className="result-value">{lean != null ? lean.toFixed(1) : '–'}</span>
            </Row>
            <Row chip={<TopChip top={topOf(sheet, 'height')} muted title="Shown, not scored" />} className="result">
              <span className="result-label">
                Height <span className="tag">not scored</span>
              </span>
              <span className="result-value">{profile.heightCm} cm</span>
            </Row>
          </>
        )}
      </div>
    </div>
  );
}

const TIER_OPTIONS = CERT_TIERS.map((t) => ({ value: t.key, label: t.label }));
const CATALOG_BY_NAME = new Map(CERT_CATALOG.map((c) => [c.name.toLowerCase(), c]));

function CertList({ certs, onChange }: { certs: Cert[]; onChange: (c: Cert[]) => void }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const name = draft.trim().slice(0, 120);
    if (!name) return;
    const known = CATALOG_BY_NAME.get(name.toLowerCase());
    onChange([...certs, { id: uid(), name: known?.name ?? name, tier: known?.tier ?? 'associate', domain: known?.domain ?? 'other' }]);
    setDraft('');
  };
  return (
    <>
      {certs.map((c, i) => (
        <div className="item" key={c.id}>
          <label className="sr-only" htmlFor={`cert-name-${c.id}`}>
            Certificate {i + 1}
          </label>
          <input id={`cert-name-${c.id}`} className="item-name" value={c.name} maxLength={120} onChange={(e) => onChange(certs.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))} />
          <Select<CertTier> id={`cert-tier-${c.id}`} label="Level" hideLabel value={c.tier} options={TIER_OPTIONS} onChange={(tier) => tier && onChange(certs.map((x) => (x.id === c.id ? { ...x, tier } : x)))} />
          <button type="button" className="remove" aria-label={`Remove ${c.name}`} onClick={() => onChange(certs.filter((x) => x.id !== c.id))}>
            ×
          </button>
        </div>
      ))}
      <form
        className="item add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label className="sr-only" htmlFor="cert-new">
          Add a certificate
        </label>
        <input id="cert-new" className="item-name" list="cert-catalog" placeholder="Add a certificate" value={draft} maxLength={120} onChange={(e) => setDraft(e.target.value)} />
        <datalist id="cert-catalog">
          {CERT_CATALOG.map((c) => (
            <option key={c.name} value={c.name} />
          ))}
        </datalist>
        <button type="submit" className="secondary" id="cert-add" disabled={!draft.trim()}>
          Add
        </button>
      </form>
    </>
  );
}

const LEVEL_OPTIONS = LANG_LEVELS.map((l) => ({ value: l.key, label: l.label }));

export function SpiritPanel({ profile, sheet, onChange, sub, onSub }: PanelProps<SpiritSub>) {
  const s = profile.spirit;
  const set = (patch: Partial<SpiritInputs>) => onChange({ ...profile, spirit: { ...s, ...patch } });
  const chip = (key: string) => <TopChip top={topOf(sheet, key)} />;

  return (
    <div className="panel">
      <p className="scope-note">Compared with adults worldwide</p>
      <SubTiles id="spirit-sub" label="Spirit" subs={SPIRIT_SUBS} sheet={sheet} active={sub} onPick={onSub} />

      <div className="rows" role="tabpanel" id="spirit-sub-panel" aria-labelledby={`spirit-sub-${sub}`}>
        {sub === 'education' && (
          <>
            <Row chip={chip('degree')}>
              <Select id="degree" label="Highest degree" value={s.degree ?? ''} empty="Not set" options={DEGREES.map((d) => ({ value: d.key, label: d.label }))} onChange={(v) => set({ degree: v || undefined })} />
            </Row>
            <Row chip={<TopChip top={null} />}>
              <NumberField id="extraDegrees" label="Other degrees or diplomas" limit={LIMITS.extraDegrees} value={s.extraDegrees || undefined} placeholder="0" onChange={(v) => set({ extraDegrees: v ?? 0 })} />
            </Row>
            <Row chip={chip('degrees')} className="result">
              <span className="result-label">Degrees after school</span>
              <span className="result-value" id="degrees-total">{totalDegrees(profile)}</span>
            </Row>
          </>
        )}
        {sub === 'certifications' && (
          <>
            <Row chip={chip('certs')} className="result">
              <span className="result-label">Certificates</span>
              <span className="result-value">{s.certs.length}</span>
            </Row>
            <CertList certs={s.certs} onChange={(certs) => set({ certs })} />
          </>
        )}
        {sub === 'languages' && (
          <>
            <Row chip={chip('languages')} className="result">
              <span className="result-label">Languages</span>
              <span className="result-value">{s.languages.filter((l) => l.name.trim()).length}</span>
            </Row>
            {s.languages.map((l, i) => (
              <div className="item" key={l.id}>
                <label className="sr-only" htmlFor={`lang-name-${l.id}`}>
                  Language {i + 1}
                </label>
                <input id={`lang-name-${l.id}`} className="item-name" placeholder="Language" value={l.name} maxLength={40} onChange={(e) => set({ languages: s.languages.map((x) => (x.id === l.id ? { ...x, name: e.target.value } : x)) })} />
                <Select id={`lang-level-${l.id}`} label="Level" hideLabel value={l.level} options={LEVEL_OPTIONS} onChange={(level) => level && set({ languages: s.languages.map((x) => (x.id === l.id ? { ...x, level } : x)) })} />
                <button type="button" className="remove" aria-label={`Remove ${l.name || 'language'}`} onClick={() => set({ languages: s.languages.filter((x) => x.id !== l.id) })}>
                  ×
                </button>
              </div>
            ))}
            {s.languages.length < 20 && (
              <button type="button" className="secondary add-btn" id="lang-add" onClick={() => set({ languages: [...s.languages, { id: uid(), name: '', level: 'B1' }] })}>
                Add language
              </button>
            )}
          </>
        )}
        {sub === 'reading' && (
          <Row chip={chip('books')}>
            <NumberField id="books" label="Books finished, last 12 months" limit={LIMITS.books} value={s.books} onChange={(v) => set({ books: v })} />
          </Row>
        )}
        {sub === 'chess' && (
          <>
            <Row chip={<span className="chip empty" aria-hidden="true" />}>
              <Select id="chessPlatform" label="Rating type" value={s.chessPlatform} options={CHESS_PLATFORMS.map((c) => ({ value: c.key, label: c.label }))} onChange={(v) => v && set({ chessPlatform: v })} />
            </Row>
            <Row chip={chip('chess')}>
              <NumberField id="chessRating" label="Rating" limit={LIMITS.chessRating} value={s.chessRating} onChange={(v) => set({ chessRating: v })} />
            </Row>
          </>
        )}
      </div>
    </div>
  );
}

