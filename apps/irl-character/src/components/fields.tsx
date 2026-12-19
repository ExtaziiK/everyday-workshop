import { useEffect, useState, type ReactNode } from 'react';
import type { Limit } from '../model/profile';
import { formatTime, parseTime } from '../model/util';

const inRange = (n: number, lim?: Limit) => !lim || (n >= lim.min && n <= lim.max);

interface NumberFieldProps {
  id: string;
  label: string;
  value: number | undefined;
  /** Called with undefined when the box is cleared or the number is out of range (unless `required`). */
  onChange: (v: number | undefined) => void;
  unit?: string;
  limit?: Limit;
  placeholder?: string;
  /** Basics like age: an unusable entry keeps the last good value instead of clearing it. */
  required?: boolean;
  hideLabel?: boolean;
}

/** Number input that keeps what the person is typing ("1.", "") and reports usable numbers. */
export function NumberField({ id, label, value, onChange, unit, limit, placeholder, required, hideLabel }: NumberFieldProps) {
  const [text, setText] = useState(value == null ? '' : String(value));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    const parsed = text.trim() === '' ? undefined : Number(text.replace(',', '.'));
    if (parsed !== value && !(bad && value == null)) {
      setText(value == null ? '' : String(value));
      setBad(false);
    }
    // Only resync when the value changes from outside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className="field" htmlFor={id}>
      <span className={hideLabel ? 'sr-only' : 'field-label'}>{label}</span>
      <span className={`field-box${bad ? ' bad' : ''}`}>
        <input
          id={id}
          name={id}
          inputMode="decimal"
          type="text"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          aria-invalid={bad || undefined}
          onChange={(e) => {
            const t = e.target.value;
            setText(t);
            if (t.trim() === '') {
              setBad(false);
              if (!required) onChange(undefined);
              return;
            }
            const n = Number(t.replace(',', '.'));
            const ok = Number.isFinite(n) && inRange(n, limit);
            setBad(!ok);
            if (ok) onChange(limit?.int ? Math.round(n) : n);
            else if (!required) onChange(undefined);
          }}
        />
        {unit && <span className="unit">{unit}</span>}
      </span>
    </label>
  );
}

interface TimeFieldProps {
  id: string;
  label: string;
  value: number | undefined;
  onChange: (seconds: number | undefined) => void;
  limit?: Limit;
  placeholder?: string;
  hideLabel?: boolean;
}

/** Accepts h:mm:ss, m:ss or seconds; shows the parsed time back on blur. */
export function TimeField({ id, label, value, onChange, limit, placeholder, hideLabel }: TimeFieldProps) {
  const [text, setText] = useState(value == null ? '' : formatTime(value));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (parseTime(text) !== (value ?? null) && !(bad && value == null)) {
      setText(value == null ? '' : formatTime(value));
      setBad(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className="field" htmlFor={id}>
      <span className={hideLabel ? 'sr-only' : 'field-label'}>{label}</span>
      <span className={`field-box${bad ? ' bad' : ''}`}>
        <input
          id={id}
          name={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          aria-invalid={bad || undefined}
          onChange={(e) => {
            const t = e.target.value;
            setText(t);
            if (t.trim() === '') {
              setBad(false);
              return onChange(undefined);
            }
            const s = parseTime(t);
            const ok = s != null && inRange(s, limit);
            setBad(!ok);
            onChange(ok ? s : undefined);
          }}
          onBlur={() => {
            const s = parseTime(text);
            if (s != null && inRange(s, limit)) setText(formatTime(s));
          }}
        />
      </span>
    </label>
  );
}

interface SegmentedProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  hideLabel?: boolean;
}

export function Segmented<T extends string>({ id, label, value, options, onChange, hideLabel }: SegmentedProps<T>) {
  return (
    <div className="field" role="radiogroup" aria-labelledby={`${id}-label`}>
      <span className={hideLabel ? 'sr-only' : 'field-label'} id={`${id}-label`}>
        {label}
      </span>
      <span className="segmented">
        {options.map((o) => (
          <button key={o.value} id={`${id}-${o.value}`} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </span>
    </div>
  );
}

interface SelectProps<T extends string> {
  id: string;
  label: string;
  value: T | '';
  options: Array<{ value: T; label: string }>;
  onChange: (v: T | '') => void;
  /** Adds an empty first option with this text. */
  empty?: string;
  hideLabel?: boolean;
}

export function Select<T extends string>({ id, label, value, options, onChange, empty, hideLabel }: SelectProps<T>) {
  return (
    <label className="field" htmlFor={id}>
      <span className={hideLabel ? 'sr-only' : 'field-label'}>{label}</span>
      <span className="field-box select">
        <select id={id} name={id} value={value} onChange={(e) => onChange(e.target.value as T | '')}>
          {empty != null && <option value="">{empty}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

/** "Top 3%" chip, or an empty slot when there is nothing to compare yet. */
export function TopChip({ top, muted, title }: { top: string | null; muted?: boolean; title?: string }) {
  if (!top) return <span className="chip empty" aria-hidden="true" />;
  return (
    <span className={`chip${muted ? ' muted' : ''}`} title={title}>
      {top}
    </span>
  );
}

/** One input line with its result chip on the right. */
export function Row({ children, chip, className }: { children: ReactNode; chip: ReactNode; className?: string }) {
  return (
    <div className={`row${className ? ` ${className}` : ''}`}>
      <div className="row-input">{children}</div>
      {chip}
    </div>
  );
}
