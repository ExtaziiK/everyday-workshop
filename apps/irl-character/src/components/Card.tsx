import type { CSSProperties } from 'react';
import type { Profile } from '../model/types';
import type { Sheet } from '../model/scoring';
import { TIERS } from '../model/tiers';
import { resolveArmor, resolveWeapon } from '../sprite/gear';
import { Sprite } from './Sprite';

const tierStyle = (color: string) => ({ '--tier': color }) as CSSProperties;

function Meter({ label, value }: { label: string; value: number }) {
  const v = Math.round(value);
  return (
    <div className="meter">
      <span className="meter-label">{label}</span>
      <span className="meter-bar" aria-hidden="true">
        <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </span>
      <span className="meter-value" aria-label={`${label} ${v} of 100`}>
        {v}
      </span>
    </div>
  );
}

export function Card({ profile, sheet, example, compact }: { profile: Profile; sheet: Sheet; example: boolean; compact: boolean }) {
  const armor = resolveArmor(profile.look.armor, sheet.tierIndex);
  const weapon = resolveWeapon(profile.look.weapon, sheet.tierIndex);
  const name = profile.name.trim() || 'Your character';
  const next = sheet.next;
  const label = `${name}: level ${sheet.level} ${sheet.tier.name}, ${armor ? armor.name : 'no armor'}${weapon ? `, ${weapon.name}` : ''}`;

  return (
    <section className="card" aria-label="Character">
      <div className={`stage stage-${sheet.tier.key}`}>
        <Sprite look={profile.look} unlocked={sheet.tierIndex} scale={compact ? 3 : 5} animate label={label} className="hero" />
        {example && <span className="stage-tag">Example</span>}
      </div>
      <div className="card-body">
        <div className="who">
          <h1 className="name">{name}</h1>
          <p className="title">{sheet.title}</p>
        </div>
        <div className="level-row">
          <p className="level">
            <span className="lv">Lv</span>
            <span id="level-value">{sheet.level}</span>
          </p>
          <span className="tier-pill" style={tierStyle(sheet.tier.color)} id="tier-name">
            {sheet.tier.name}
          </span>
        </div>
        <div className="xp" role="progressbar" aria-label="Progress to the next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(sheet.progress * 100)}>
          <span style={{ width: `${sheet.progress * 100}%` }} />
        </div>
        <p className="next">{next ? `${next.name} at Lv ${next.min}` : 'Highest tier'}</p>
        <div className="meters">
          <Meter label="Body" value={sheet.body} />
          <Meter label="Spirit" value={sheet.spirit} />
        </div>
        {!compact && (
          <>
            <ol className="tier-track" aria-label="Tiers">
              {TIERS.map((t, i) => (
                <li key={t.key} className={i <= sheet.tierIndex ? 'on' : ''} style={tierStyle(t.color)} aria-current={i === sheet.tierIndex ? 'step' : undefined}>
                  <span>{t.name}</span>
                  <span className="min">{t.min}</span>
                </li>
              ))}
            </ol>
            <p className="gear">
              {armor ? armor.name : 'No armor'} · {weapon ? weapon.name : 'No weapon'}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
