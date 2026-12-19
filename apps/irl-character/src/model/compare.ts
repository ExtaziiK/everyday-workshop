import type { Profile } from './types';
import type { Sheet } from './scoring';
import { LIFTS } from './strength';
import { formatEventValue } from './events';
import { DEGREE_BY_KEY, foreignLanguages } from './mind';
import { formatTime } from './util';
import {
  EU_NO_FOREIGN_LANGUAGE,
  EU_THREE_PLUS_TOP,
  FFMI_NORMAL_RANGE,
  HEIGHT_SD,
  MARATHON_AVERAGE,
  OECD_AT_LEAST,
  OECD_NO_UPPER_SECONDARY,
  WORLD_HEIGHT,
} from '../data/reference';

export interface Fact {
  key: string;
  label: string;
  headline: string;
  /** Optional 0-100 position for a bar. */
  pct?: number;
  lines?: string[];
  note: string;
}

/** Standard normal CDF (Abramowitz and Stegun 7.1.26). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

const people = (p: Profile) => (p.sex === 'male' ? 'men' : 'women');

export function compare(p: Profile, s: Sheet): Fact[] {
  const facts: Fact[] = [];

  const pct = Math.round(100 * normalCdf((p.heightCm - WORLD_HEIGHT[p.sex]) / HEIGHT_SD[p.sex]));
  const clampedPct = Math.min(99, Math.max(1, pct));
  facts.push({
    key: 'height',
    label: 'Height',
    headline:
      clampedPct >= 50
        ? `Taller than about ${clampedPct}% of ${people(p)} worldwide`
        : `Shorter than about ${100 - clampedPct}% of ${people(p)} worldwide`,
    pct: clampedPct,
    note: `World average for adults born in 1996: ${WORLD_HEIGHT.male} cm for men, ${WORLD_HEIGHT.female} cm for women (NCD-RisC). Spread assumed to be ±${HEIGHT_SD[p.sex]} cm.`,
  });

  const [lo, hi] = FFMI_NORMAL_RANGE[p.sex];
  facts.push({
    key: 'build',
    label: 'Muscle',
    headline:
      s.body.bodyFatSource === 'bmi'
        ? `Fat-free mass index about ${s.body.ffmi.toFixed(1)}, estimated`
        : `${s.muscleBand} · fat-free mass index ${s.body.ffmi.toFixed(1)}`,
    lines: [
      s.body.bodyFatSource === 'bmi'
        ? `Body fat about ${s.body.bodyFat.toFixed(1)}%, estimated from BMI. Add a tape measure or a known body fat for a real reading.`
        : `Body fat ${s.body.bodyFat.toFixed(1)}%${s.body.bodyFatSource === 'tape' ? ' (tape-measure estimate)' : ''}`,
    ],
    note: `Typical range for ${people(p)} with a normal BMI: ${lo}–${hi} (Kyle et al., 2003). Values above about 25 are rare without drugs (Kouri et al., 1995).`,
  });

  if (s.lifts.length) {
    const label = (k: string) => LIFTS.find((l) => l.key === k)?.label ?? k;
    facts.push({
      key: 'strength',
      label: 'Strength',
      headline: s.dots ? `DOTS score ${Math.round(s.dots)} for your squat + bench + deadlift total` : 'Lifts compared with common gym standards',
      lines: s.lifts.map((l) =>
        l.key === 'pullups' ? `${label(l.key)}: ${l.ratio} reps · ${l.tier}` : `${label(l.key)}: ${l.ratio.toFixed(2)}× body weight · ${l.tier}`,
      ),
      note: 'No survey measures how much the general population can lift, so lifts are compared with standards used by gyms, adjusted for body weight, sex and age.',
    });
  }

  for (const sp of s.performances) {
    const { event, perf, result } = sp;
    const shown = event.kind === 'time' ? formatTime(perf.value) : formatEventValue(event, perf.value);
    const lines: string[] = [];
    if (event.key === 'runMarathon') {
      const avg = p.sex === 'male' ? MARATHON_AVERAGE.male : MARATHON_AVERAGE.all;
      const diff = Math.round((avg - perf.value) / 60);
      lines.push(
        diff >= 0
          ? `${diff} min faster than the average ${p.sex === 'male' ? 'male ' : ''}finisher worldwide (${formatTime(avg)}, RunRepeat)`
          : `${-diff} min slower than the average ${p.sex === 'male' ? 'male ' : ''}finisher worldwide (${formatTime(avg)}, RunRepeat)`,
      );
    }
    facts.push({
      key: `sport-${perf.id}`,
      label: event.label,
      headline:
        result.ageGrade != null
          ? `${shown} · ${Math.round(result.ageGrade * 100)}% age grade · ${result.band}`
          : `${shown} · ${result.band}`,
      pct: result.ageGrade != null ? Math.min(100, Math.round(result.ageGrade * 100)) : undefined,
      lines,
      note:
        result.ageGrade != null
          ? 'Age grade compares your result with about world-record level for your age and sex: 60% local, 70% regional, 80% national, 90% world class.'
          : `${event.sport} skill is scored from your grade or rating on a scale up to the world's best.`,
    });
  }

  const d = p.degree;
  const edu =
    d === 'doctorate'
      ? `About ${OECD_AT_LEAST.doctorate}% of adults in OECD countries hold a doctorate`
      : d === 'master'
        ? `About ${OECD_AT_LEAST.master}% of adults in OECD countries hold a master's or higher`
        : d === 'bachelor'
          ? `About ${OECD_AT_LEAST.bachelor}% of adults in OECD countries hold a bachelor's or higher`
          : d === 'shortcycle'
            ? `About ${OECD_AT_LEAST.tertiary}% of adults in OECD countries hold a tertiary degree`
            : d === 'none'
              ? `About ${OECD_NO_UPPER_SECONDARY}% of adults in OECD countries did not finish upper secondary`
              : `About ${OECD_AT_LEAST.upperSecondary}% of adults in OECD countries finished at least upper secondary`;
  facts.push({
    key: 'education',
    label: 'Education',
    headline: edu,
    lines: [`Your highest: ${DEGREE_BY_KEY[d].label}${p.extraDegrees ? ` (+${p.extraDegrees} more)` : ''}`],
    note: 'OECD average for adults aged 25–64 (Education at a Glance 2025 and 2024). Figures are rounded.',
  });

  const foreign = foreignLanguages(p.languages).length;
  const langLines =
    foreign >= 3
      ? [`Even in the leading EU countries, ${EU_THREE_PLUS_TOP.map((c) => `${c.country} (${Math.round(c.pct)}%)`).join(' and ')}, only about half of adults know three or more.`]
      : [];
  facts.push({
    key: 'languages',
    label: 'Languages',
    headline:
      foreign === 0
        ? `About 1 in 4 adults in the EU (${EU_NO_FOREIGN_LANGUAGE}%) know no foreign language`
        : `You know ${foreign} foreign language${foreign > 1 ? 's' : ''}; about 3 in 4 adults in the EU know at least one`,
    lines: langLines,
    note: 'Eurostat Adult Education Survey 2022, ages 25–64, self-reported.',
  });

  facts.push({
    key: 'certs',
    label: 'Certificates',
    headline: p.certs.length ? `${p.certs.length} certificate${p.certs.length > 1 ? 's' : ''}, weighted by difficulty` : 'No certificates yet',
    note: 'Issuers rarely publish how many people hold each certificate, so these are compared with other players once leaderboards open.',
  });

  return facts;
}
