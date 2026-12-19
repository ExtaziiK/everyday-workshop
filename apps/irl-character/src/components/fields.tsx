import { useEffect, useState } from 'react';
import { formatTime, parseTime } from '../model/util';

interface NumberFieldProps {
  id: string;
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  unit?: string;
  min?: number;
  max?: number;
  placeholder?: string;
  hint?: string;
}

/** Number input that keeps what the person is typing (empty, "1.", ...) and reports valid numbers. */
export function NumberField({ id, label, value, onChange, unit, min, max, placeholder, hint }: NumberFieldProps) {
  const [text, setText] = useState(value == null ? '' : String(value));
  useEffect(() => {
    const parsed = text.trim() === '' ? undefined : Number(text.replace(',', '.'));
    if (parsed !== value) setText(value == null ? '' : String(value));
    // Only resync when the value changes from outside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className="field" htmlFor={id}>
      <span className="field-label">{label}</span>
      <span className="field-box">
        <input
          id={id}
          name={id}
          inputMode="decimal"
          type="text"
          value={text}
          placeholder={placeholder}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => {
            const t = e.target.value;
            setText(t);
            if (t.trim() === '') return onChange(undefined);
            const n = Number(t.replace(',', '.'));
            if (!Number.isFinite(n)) return;
            if (min != null && n < min) return;
            if (max != null && n > max) return;
            onChange(n);
          }}
        />
        {unit && <span className="unit">{unit}</span>}
      </span>
      {hint && (
        <span className="field-hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
    </label>
  );
}

interface TimeFieldProps {
  id: string;
  label: string;
  value: number;
  onChange: (seconds: number) => void;
  placeholder?: string;
}

/** Accepts h:mm:ss, m:ss or seconds; shows the parsed time back on blur. */
export function TimeField({ id, label, value, onChange, placeholder }: TimeFieldProps) {
  const [text, setText] = useState(formatTime(value));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (parseTime(text) !== value) setText(formatTime(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className="field" htmlFor={id}>
      <span className="field-label">{label}</span>
      <span className={`field-box${bad ? ' bad' : ''}`}>
        <input
          id={id}
          name={id}
          type="text"
          inputMode="decimal"
          value={text}
          placeholder={placeholder}
          aria-invalid={bad}
          onChange={(e) => {
            setText(e.target.value);
            const s = parseTime(e.target.value);
            setBad(s == null && e.target.value.trim() !== '');
            if (s != null) onChange(s);
          }}
          onBlur={() => {
            const s = parseTime(text);
            if (s != null) setText(formatTime(s));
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
}

export function Segmented<T extends string>({ id, label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="field" role="radiogroup" aria-labelledby={`${id}-label`}>
      <span className="field-label" id={`${id}-label`}>
        {label}
      </span>
      <span className="segmented">
        {options.map((o) => (
          <button
            key={o.value}
            id={`${id}-${o.value}`}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className={value === o.value ? 'on' : ''}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </span>
    </div>
  );
}
