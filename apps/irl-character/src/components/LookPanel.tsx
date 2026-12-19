import type { CSSProperties, ReactNode } from 'react';
import type { Build, Look, Profile } from '../model/types';
import type { Sheet } from '../model/scoring';
import { TIERS } from '../model/tiers';
import { BUILDS, EYE_STYLES, HAIR_STYLES, SUIT_STYLES } from '../sprite/art';
import { ARMORS, WEAPONS, resolveArmor, resolveWeapon, tierIndex } from '../sprite/gear';
import { EYE_COLORS, HAIR_COLORS, SKINS, SUIT_COLORS } from '../sprite/palette';
import { Segmented } from './fields';
import { Sprite, type Crop } from './Sprite';

const HEAD: Crop = { x: 16, y: 3, w: 32, h: 30 };
const EYES: Crop = { x: 22, y: 17, w: 20, h: 12 };
const OUTFIT: Crop = { x: 18, y: 28, w: 28, h: 30 };
const WEAPON: Crop = { x: 4, y: 0, w: 40, h: 58 };

function Group({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="look-group" role="radiogroup" aria-labelledby={`${id}-label`}>
      <h3 className="look-label" id={`${id}-label`}>
        {label}
      </h3>
      <div className="look-options">{children}</div>
    </div>
  );
}

function Swatches({ id, label, colors, value, onPick }: { id: string; label: string; colors: Array<{ label: string; color: string }>; value: number; onPick: (i: number) => void }) {
  return (
    <Group id={id} label={label}>
      {colors.map((c, i) => (
        <button key={c.label} id={`${id}-${i}`} type="button" role="radio" aria-checked={value === i} aria-label={c.label} title={c.label} className={`swatch${value === i ? ' on' : ''}`} style={{ '--swatch': c.color } as CSSProperties} onClick={() => onPick(i)} />
      ))}
    </Group>
  );
}

function Option({ id, on, label, onPick, children, locked, lockText }: { id: string; on: boolean; label: string; onPick: () => void; children: ReactNode; locked?: boolean; lockText?: string }) {
  return (
    <button id={id} type="button" role="radio" aria-checked={on} aria-disabled={locked || undefined} className={`option${on ? ' on' : ''}${locked ? ' locked' : ''}`} onClick={() => !locked && onPick()} title={locked ? `${label} (${lockText})` : label}>
      <span className="option-art">{children}</span>
      <span className="option-label">{label}</span>
      {locked && <span className="lock">{lockText}</span>}
    </button>
  );
}

export function LookPanel({ profile, sheet, onChange }: { profile: Profile; sheet: Sheet; onChange: (p: Profile) => void }) {
  const look = profile.look;
  const set = (patch: Partial<Look>) => onChange({ ...profile, look: { ...look, ...patch } });
  const plain: Look = { ...look, armor: 'none', weapon: 'none' };
  const unlocked = sheet.tierIndex;
  const wornArmor = resolveArmor(look.armor, unlocked);
  const wornWeapon = resolveWeapon(look.weapon, unlocked);

  return (
    <div className="panel look">
      <label className="field name-field" htmlFor="name">
        <span className="field-label">Name</span>
        <span className="field-box">
          <input id="name" name="name" value={profile.name} maxLength={40} placeholder="Your character" autoComplete="off" onChange={(e) => onChange({ ...profile, name: e.target.value })} />
        </span>
      </label>

      <Swatches id="skin" label="Skin" colors={SKINS.map((s) => ({ label: s.label, color: s.ramp[1] }))} value={look.skin} onPick={(skin) => set({ skin })} />

      <Segmented<Build> id="build" label="Build" value={look.build} options={BUILDS.map((b) => ({ value: b.key, label: b.label }))} onChange={(build) => set({ build })} />

      <Group id="hair" label="Hair">
        {HAIR_STYLES.map((h) => (
          <Option key={h.key} id={`hair-${h.key}`} on={look.hair === h.key} label={h.label} onPick={() => set({ hair: h.key })}>
            <Sprite look={{ ...plain, hair: h.key }} unlocked={0} scale={2} crop={HEAD} shadow={false} />
          </Option>
        ))}
      </Group>
      <Swatches id="hair-color" label="Hair colour" colors={HAIR_COLORS.map((c) => ({ label: c.label, color: c.ramp[1] }))} value={look.hairColor} onPick={(hairColor) => set({ hairColor })} />

      <Group id="eyes" label="Eyes">
        {EYE_STYLES.map((e) => (
          <Option key={e.key} id={`eyes-${e.key}`} on={look.eyes === e.key} label={e.label} onPick={() => set({ eyes: e.key })}>
            <Sprite look={{ ...plain, eyes: e.key }} unlocked={0} scale={3} crop={EYES} shadow={false} />
          </Option>
        ))}
      </Group>
      <Swatches id="eye-color" label="Eye colour" colors={EYE_COLORS.map((c) => ({ label: c.label, color: c.iris }))} value={look.eyeColor} onPick={(eyeColor) => set({ eyeColor })} />

      <Group id="suit" label="Bodysuit">
        {SUIT_STYLES.map((s) => (
          <Option key={s.key} id={`suit-${s.key}`} on={look.suit === s.key} label={s.label} onPick={() => set({ suit: s.key })}>
            <Sprite look={{ ...plain, suit: s.key }} unlocked={0} scale={2} crop={OUTFIT} shadow={false} />
          </Option>
        ))}
      </Group>
      <Swatches id="suit-color" label="Bodysuit colour" colors={SUIT_COLORS.map((c) => ({ label: c.label, color: c.ramp[1] }))} value={look.suitColor} onPick={(suitColor) => set({ suitColor })} />

      <section className="gear-group" aria-labelledby="armor-label">
        <div className="gear-head">
          <h3 className="look-label" id="armor-label">
            Armor
          </h3>
          <p className="wearing">{wornArmor ? wornArmor.name : 'None'}</p>
        </div>
        <div className="gear-tiers" role="radiogroup" aria-labelledby="armor-label">
          <div className="gear-row special">
            <Option id="armor-auto" on={look.armor === 'auto'} label="Best unlocked" onPick={() => set({ armor: 'auto' })}>
              <span className="option-word">Auto</span>
            </Option>
            <Option id="armor-none" on={look.armor === 'none'} label="No armor" onPick={() => set({ armor: 'none' })}>
              <span className="option-word">None</span>
            </Option>
          </div>
          {TIERS.map((t, ti) => (
            <div className="gear-row" key={t.key}>
              <span className="gear-tier" style={{ '--tier': t.color } as CSSProperties}>
                {t.name}
              </span>
              {ARMORS.filter((a) => a.tier === t.key).map((a) => (
                <Option key={a.id} id={`armor-${a.id}`} on={look.armor === a.id} label={a.name} onPick={() => set({ armor: a.id })} locked={ti > unlocked} lockText={`Lv ${t.min}`}>
                  <Sprite look={look} armor={a.id} weapon="none" unlocked={tierIndex(a.tier)} scale={2} />
                </Option>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="gear-group" aria-labelledby="weapon-label">
        <div className="gear-head">
          <h3 className="look-label" id="weapon-label">
            Weapon
          </h3>
          <p className="wearing">{wornWeapon ? wornWeapon.name : 'None'}</p>
        </div>
        <div className="gear-tiers" role="radiogroup" aria-labelledby="weapon-label">
          <div className="gear-row special">
            <Option id="weapon-auto" on={look.weapon === 'auto'} label="Best unlocked" onPick={() => set({ weapon: 'auto' })}>
              <span className="option-word">Auto</span>
            </Option>
            <Option id="weapon-none" on={look.weapon === 'none'} label="No weapon" onPick={() => set({ weapon: 'none' })}>
              <span className="option-word">None</span>
            </Option>
          </div>
          {TIERS.map((t, ti) => (
            <div className="gear-row" key={t.key}>
              <span className="gear-tier" style={{ '--tier': t.color } as CSSProperties}>
                {t.name}
              </span>
              {WEAPONS.filter((w) => w.tier === t.key).map((w) => (
                <Option key={w.id} id={`weapon-${w.id}`} on={look.weapon === w.id} label={w.name} onPick={() => set({ weapon: w.id })} locked={ti > unlocked} lockText={`Lv ${t.min}`}>
                  <Sprite look={plain} armor="none" weapon={w.id} unlocked={tierIndex(w.tier)} scale={2} crop={WEAPON} shadow={false} />
                </Option>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
