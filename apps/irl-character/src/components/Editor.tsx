import { useState } from 'react';
import type { CertDomain, CertTier, DegreeLevel, LangLevel, LiftKey, Performance, Profile } from '../model/types';
import type { Sheet } from '../model/scoring';
import { EVENTS, EVENT_BY_KEY, type SportEvent } from '../model/events';
import { LIFTS } from '../model/strength';
import { CERT_CATALOG, DEGREES, DOMAINS, DOMAIN_BY_KEY, LEVELS, TIERS } from '../model/mind';
import { SKINS } from '../model/example';
import { uid } from '../model/util';
import { NumberField, Segmented, TimeField } from './fields';

type Tab = 'body' | 'strength' | 'sports' | 'mind';
const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'body', label: 'Body' },
  { key: 'strength', label: 'Strength' },
  { key: 'sports', label: 'Sports' },
  { key: 'mind', label: 'Mind' },
];

interface Props {
  profile: Profile;
  sheet: Sheet;
  onChange: (p: Profile) => void;
}

export function Editor({ profile, sheet, onChange }: Props) {
  const [tab, setTab] = useState<Tab>('body');
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => onChange({ ...profile, [k]: v });
  return (
    <section className="editor" aria-labelledby="editor-title">
      <h2 id="editor-title">Your stats</h2>
      <div className="tabs" role="tablist" aria-label="Stat groups">
        {TABS.map((t) => (
          <button
            key={t.key}
            id={`tab-${t.key}`}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            className={tab === t.key ? 'on' : ''}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'body' && <BodyTab profile={profile} sheet={sheet} set={set} />}
        {tab === 'strength' && <StrengthTab profile={profile} sheet={sheet} set={set} />}
        {tab === 'sports' && <SportsTab profile={profile} sheet={sheet} set={set} />}
        {tab === 'mind' && <MindTab profile={profile} set={set} />}
      </div>
    </section>
  );
}

type Setter = <K extends keyof Profile>(k: K, v: Profile[K]) => void;

function BodyTab({ profile: p, sheet, set }: { profile: Profile; sheet: Sheet; set: Setter }) {
  const src = sheet.body.bodyFatSource;
  return (
    <div className="grid">
      <label className="field wide" htmlFor="name">
        <span className="field-label">Character name</span>
        <span className="field-box">
          <input id="name" name="name" type="text" value={p.name} maxLength={40} placeholder="Your name or nickname" onChange={(e) => set('name', e.target.value)} />
        </span>
      </label>
      <div className="wide">
        <Segmented id="sex" label="Body type" value={p.sex} onChange={(v) => set('sex', v)} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
      </div>
      <NumberField id="age" label="Age" value={p.age} min={10} max={100} unit="years" onChange={(v) => v != null && set('age', v)} />
      <NumberField id="height" label="Height" value={p.heightCm} min={120} max={230} unit="cm" onChange={(v) => v != null && set('heightCm', v)} />
      <NumberField id="weight" label="Weight" value={p.weightKg} min={30} max={250} unit="kg" onChange={(v) => v != null && set('weightKg', v)} />
      <div className="wide">
        <Segmented
          id="bf-mode"
          label="Body fat"
          value={p.bodyFatMode}
          onChange={(v) => set('bodyFatMode', v)}
          options={[
            { value: 'known', label: 'I know it' },
            { value: 'tape', label: 'Tape measure' },
            { value: 'estimate', label: 'Estimate it' },
          ]}
        />
      </div>
      {p.bodyFatMode === 'known' && (
        <NumberField id="bf" label="Body fat" value={p.bodyFatPct} min={3} max={60} unit="%" placeholder="18" onChange={(v) => set('bodyFatPct', v)} />
      )}
      {p.bodyFatMode === 'tape' && (
        <>
          <NumberField id="waist" label="Waist, at the navel" value={p.waistCm} min={40} max={200} unit="cm" placeholder="84" onChange={(v) => set('waistCm', v)} />
          <NumberField id="neck" label="Neck" value={p.neckCm} min={20} max={70} unit="cm" placeholder="38" onChange={(v) => set('neckCm', v)} />
          {p.sex === 'female' && <NumberField id="hip" label="Hips, widest point" value={p.hipCm} min={50} max={200} unit="cm" placeholder="98" onChange={(v) => set('hipCm', v)} />}
        </>
      )}
      <p className="note wide">
        {src === 'bmi'
          ? `Estimated ${sheet.body.bodyFat.toFixed(1)}% from your BMI. That's rough and too high for muscular people, so Build stays capped until you use a tape measure or enter a known body fat.`
          : src === 'tape'
            ? `About ${sheet.body.bodyFat.toFixed(1)}% with the US Navy tape method.`
            : 'From a smart scale, calipers or a DEXA scan.'}{' '}
        Lean mass {sheet.body.leanKg.toFixed(1)} kg, BMI {sheet.body.bmi.toFixed(1)}.
      </p>
      <div className="field wide" role="radiogroup" aria-labelledby="skin-label">
        <span className="field-label" id="skin-label">
          Skin tone
        </span>
        <span className="swatches">
          {SKINS.map((c, i) => (
            <button
              key={c}
              id={`skin-${i}`}
              type="button"
              role="radio"
              aria-checked={p.skin === c}
              aria-label={`Skin tone ${i + 1}`}
              className={p.skin === c ? 'on' : ''}
              style={{ background: c }}
              onClick={() => set('skin', c)}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

function StrengthTab({ profile: p, sheet, set }: { profile: Profile; sheet: Sheet; set: Setter }) {
  const setLift = (k: LiftKey, v: number | undefined) => {
    const lifts = { ...p.lifts };
    if (v == null) delete lifts[k];
    else lifts[k] = v;
    set('lifts', lifts);
  };
  return (
    <div className="grid">
      <p className="note wide">Your best single rep (1RM). If you only know a set of several reps, enter weight × (1 + reps ÷ 30).</p>
      {LIFTS.map((l) => {
        const r = sheet.lifts.find((x) => x.key === l.key);
        return (
          <NumberField
            key={l.key}
            id={`lift-${l.key}`}
            label={l.label}
            value={p.lifts[l.key]}
            min={0}
            max={l.key === 'pullups' ? 100 : 600}
            unit={l.unit}
            placeholder={l.placeholder}
            onChange={(v) => setLift(l.key, v)}
            hint={r ? (l.key === 'pullups' ? r.tier : `${r.ratio.toFixed(2)}× body weight · ${r.tier}`) : undefined}
          />
        );
      })}
      {sheet.dots != null && <p className="note wide">DOTS {Math.round(sheet.dots)}: the score powerlifting federations use to compare totals across body weights.</p>}
    </div>
  );
}

function valueInput(e: SportEvent, perf: Performance, onValue: (v: number) => void) {
  const id = `perf-${perf.id}`;
  if (e.kind === 'time') return <TimeField id={id} label="Time" value={perf.value} placeholder={e.placeholder} onChange={onValue} />;
  if (e.kind === 'grade')
    return (
      <label className="field" htmlFor={id}>
        <span className="field-label">Grade</span>
        <span className="field-box">
          <select id={id} name={id} value={Math.round(perf.value)} onChange={(ev) => onValue(Number(ev.target.value))}>
            {e.grades!.map((g, i) => (
              <option key={g} value={i}>
                {g}
              </option>
            ))}
          </select>
        </span>
      </label>
    );
  const label = e.kind === 'ftp' ? 'Power' : e.kind === 'handicap' ? 'Index (plus handicaps as negative)' : 'Rating';
  return <NumberField id={id} label={label} value={perf.value} min={e.min} max={e.max} unit={e.unit} placeholder={e.placeholder} onChange={(v) => v != null && onValue(v)} />;
}

const DEFAULT_VALUE: Record<string, number> = {
  run100: 13.5, run400: 65, runMile: 420, run5k: 1620, run10k: 3300, runHalf: 7200, runMarathon: 15000,
  swim50: 38, swim100: 85, swim400: 420, swim1500: 1800, row2k: 480, ftp: 220, boulder: 3, sport: 7, golf: 20, tennis: 5,
};

function SportsTab({ profile: p, sheet, set }: { profile: Profile; sheet: Sheet; set: Setter }) {
  const sports = [...new Set(EVENTS.map((e) => e.sport))];
  const update = (id: string, value: number) => set('sports', p.sports.map((s) => (s.id === id ? { ...s, value } : s)));
  return (
    <div className="stack-list">
      {p.sports.length === 0 && <p className="note">Add your best result in any sport you do. Older results still count; enter your best recent one.</p>}
      {p.sports.map((perf) => {
        const e = EVENT_BY_KEY[perf.event];
        if (!e) return null;
        const r = sheet.performances.find((x) => x.perf.id === perf.id)?.result;
        return (
          <div className="row sport" key={perf.id}>
            <div className="row-head">
              <strong>{e.label}</strong>
              <span className="muted">{e.sport}</span>
              <span className="chip" aria-live="polite">
                {r ? `${r.band} · ${Math.round(r.score)}` : 'Enter a result'}
              </span>
            </div>
            <div className="row-body">
              {valueInput(e, perf, (v) => update(perf.id, v))}
              <button type="button" className="ghost" id={`remove-${perf.id}`} aria-label={`Remove ${e.label}`} onClick={() => set('sports', p.sports.filter((s) => s.id !== perf.id))}>
                Remove
              </button>
            </div>
          </div>
        );
      })}
      <label className="field" htmlFor="add-sport">
        <span className="field-label">Add a result</span>
        <span className="field-box">
          <select
            id="add-sport"
            name="add-sport"
            value=""
            onChange={(ev) => {
              const key = ev.target.value;
              if (!key) return;
              set('sports', [...p.sports, { id: uid(), event: key, value: DEFAULT_VALUE[key] ?? 1 }]);
            }}
          >
            <option value="">Choose a sport or distance…</option>
            {sports.map((s) => (
              <optgroup key={s} label={s}>
                {EVENTS.filter((e) => e.sport === s).map((e) => (
                  <option key={e.key} value={e.key}>
                    {e.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </span>
      </label>
    </div>
  );
}

function MindTab({ profile: p, set }: { profile: Profile; set: Setter }) {
  const [customName, setCustomName] = useState('');
  const [customTier, setCustomTier] = useState<CertTier>('associate');
  const [customDomain, setCustomDomain] = useState<CertDomain>('other');
  const owned = new Set(p.certs.map((c) => c.name));
  return (
    <div className="stack-list">
      <div className="grid">
        <label className="field wide" htmlFor="degree">
          <span className="field-label">Highest degree</span>
          <span className="field-box">
            <select id="degree" name="degree" value={p.degree} onChange={(e) => set('degree', e.target.value as DegreeLevel)}>
              {DEGREES.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
          </span>
        </label>
        <NumberField id="extra-degrees" label="Other degrees" value={p.extraDegrees} min={0} max={10} placeholder="0" onChange={(v) => set('extraDegrees', v ?? 0)} hint="A second master's, a double degree…" />
      </div>

      <h3>Certificates</h3>
      {p.certs.map((c) => (
        <div className="row" key={c.id}>
          <div className="row-head">
            <strong>{c.name}</strong>
            <span className="muted">
              {TIERS.find((t) => t.key === c.tier)?.label} · {DOMAIN_BY_KEY[c.domain]?.label}
            </span>
          </div>
          <button type="button" className="ghost" id={`remove-${c.id}`} aria-label={`Remove ${c.name}`} onClick={() => set('certs', p.certs.filter((x) => x.id !== c.id))}>
            Remove
          </button>
        </div>
      ))}
      <label className="field" htmlFor="add-cert">
        <span className="field-label">Add a certificate</span>
        <span className="field-box">
          <select
            id="add-cert"
            name="add-cert"
            value=""
            onChange={(ev) => {
              const c = CERT_CATALOG.find((x) => x.name === ev.target.value);
              if (c) set('certs', [...p.certs, { ...c, id: uid() }]);
            }}
          >
            <option value="">Choose from the list…</option>
            {DOMAINS.filter((d) => CERT_CATALOG.some((c) => c.domain === d.key)).map((d) => (
              <optgroup key={d.key} label={d.label}>
                {CERT_CATALOG.filter((c) => c.domain === d.key && !owned.has(c.name)).map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </span>
      </label>
      <form
        className="custom"
        onSubmit={(e) => {
          e.preventDefault();
          const name = customName.trim();
          if (!name) return;
          set('certs', [...p.certs, { id: uid(), name, tier: customTier, domain: customDomain }]);
          setCustomName('');
        }}
      >
        <label className="field" htmlFor="custom-cert">
          <span className="field-label">Not in the list?</span>
          <span className="field-box">
            <input id="custom-cert" name="custom-cert" type="text" value={customName} maxLength={80} placeholder="Certificate name" onChange={(e) => setCustomName(e.target.value)} />
          </span>
        </label>
        <label className="field" htmlFor="custom-tier">
          <span className="field-label">Level</span>
          <span className="field-box">
            <select id="custom-tier" name="custom-tier" value={customTier} onChange={(e) => setCustomTier(e.target.value as CertTier)}>
              {TIERS.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label className="field" htmlFor="custom-domain">
          <span className="field-label">Field</span>
          <span className="field-box">
            <select id="custom-domain" name="custom-domain" value={customDomain} onChange={(e) => setCustomDomain(e.target.value as CertDomain)}>
              {DOMAINS.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
          </span>
        </label>
        <button type="submit" className="primary" id="add-custom-cert">
          Add
        </button>
      </form>

      <h3>Languages</h3>
      {p.languages.map((l) => (
        <div className="row lang" key={l.id}>
          <label className="field" htmlFor={`lang-${l.id}`}>
            <span className="field-label">Language</span>
            <span className="field-box">
              <input
                id={`lang-${l.id}`}
                name={`lang-${l.id}`}
                type="text"
                value={l.name}
                maxLength={30}
                placeholder="French"
                onChange={(e) => set('languages', p.languages.map((x) => (x.id === l.id ? { ...x, name: e.target.value } : x)))}
              />
            </span>
          </label>
          <label className="field" htmlFor={`level-${l.id}`}>
            <span className="field-label">Level</span>
            <span className="field-box">
              <select
                id={`level-${l.id}`}
                name={`level-${l.id}`}
                value={l.level}
                onChange={(e) => set('languages', p.languages.map((x) => (x.id === l.id ? { ...x, level: e.target.value as LangLevel } : x)))}
              >
                {LEVELS.map((lv) => (
                  <option key={lv.key} value={lv.key}>
                    {lv.label}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <button type="button" className="ghost" id={`remove-${l.id}`} aria-label={`Remove ${l.name || 'language'}`} onClick={() => set('languages', p.languages.filter((x) => x.id !== l.id))}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" className="secondary" id="add-language" onClick={() => set('languages', [...p.languages, { id: uid(), name: '', level: 'B1' }])}>
        Add a language
      </button>
    </div>
  );
}
