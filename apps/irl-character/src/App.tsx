import { useEffect, useMemo, useRef, useState } from 'react';
import type { Profile } from './model/types';
import { scoreProfile } from './model/scoring';
import { compare } from './model/compare';
import { BLANK, EXAMPLE, normalizeProfile } from './model/example';
import { languageTag } from './model/mind';
import { decodeShare, encodeShare } from './model/share';
import type { FigureParams } from './three/figure';
import { StageView } from './components/StageView';
import { SheetView } from './components/SheetView';
import { Editor } from './components/Editor';
import { World } from './components/World';
import { Method } from './components/Method';

const STORE = 'irl-character:v1';

export const RANK_COLOR: Record<string, string> = {
  Rookie: '#c3c9d6',
  Novice: '#9fdcff',
  Adept: '#6cc3ff',
  Veteran: '#ffd166',
  Elite: '#ff9a52',
  Master: '#ff6f86',
  Legend: '#fff2a8',
};

interface Hot {
  snapshot?: (fn: () => unknown) => void;
}
const host = () => (window as unknown as { claude?: { hot?: Hot } }).claude;
const hot = (): Hot | undefined => host()?.hot;
/** Inside Claude's artifact viewer the page has no address of its own to share, so share links are hidden there. */
const canShare = () => !host();

interface Boot {
  profile: Profile;
  example: boolean;
  /** Viewing someone's share link: not saved until edited. */
  shared: boolean;
  /** The visitor's own saved character, to go back to from a shared one. */
  mine: Profile | null;
}

function readSaved(): Profile | null {
  try {
    const raw = window.localStorage.getItem(STORE);
    return raw ? normalizeProfile(JSON.parse(raw)) : null;
  } catch {
    return null; // storage can be missing or blocked; the page still works
  }
}

function boot(data: unknown): Boot {
  const saved = readSaved();
  const fromLink = decodeShare(window.location.hash);
  if (fromLink) return { profile: fromLink, example: false, shared: true, mine: saved };
  const d = data as { profile?: unknown; example?: boolean; shared?: boolean; mine?: unknown } | undefined;
  const restored = normalizeProfile(d?.profile);
  if (restored) return { profile: restored, example: !!d?.example, shared: !!d?.shared, mine: normalizeProfile(d?.mine) ?? saved };
  if (saved) return { profile: saved, example: false, shared: false, mine: saved };
  return { profile: EXAMPLE, example: true, shared: false, mine: null };
}

export function App({ data }: { data?: unknown }) {
  const [start] = useState(() => boot(data));
  const [profile, setProfile] = useState<Profile>(start.profile);
  const [example, setExample] = useState(start.example);
  const [shared, setShared] = useState(start.shared);
  const [sharedNote, setSharedNote] = useState(start.shared);
  const [mine, setMine] = useState(start.mine);
  const [confirmBlank, setConfirmBlank] = useState(false);
  const [link, setLink] = useState<{ url: string; copied: boolean } | null>(null);

  const state = useRef({ profile, example, shared, mine });
  state.current = { profile, example, shared, mine };
  useEffect(() => {
    hot()?.snapshot?.(() => state.current);
  }, []);

  // Open share links: on first load, and when a link is pasted into a tab that already has the page open.
  useEffect(() => {
    const clearHash = () => {
      try {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // Some hosts do not allow changing the address; the shared view still works.
      }
    };
    if (start.shared) clearHash();
    const onHash = () => {
      const p = decodeShare(window.location.hash);
      if (!p) return;
      setMine(readSaved());
      setProfile(p);
      setExample(false);
      setShared(true);
      setSharedNote(true);
      setLink(null);
      clearHash();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [start.shared]);

  useEffect(() => {
    if (example || shared) return;
    try {
      window.localStorage.setItem(STORE, JSON.stringify(profile));
    } catch {
      // Not saved, but the page keeps working.
    }
  }, [profile, example, shared]);

  useEffect(() => {
    if (!confirmBlank) return;
    const t = setTimeout(() => setConfirmBlank(false), 4000);
    return () => clearTimeout(t);
  }, [confirmBlank]);

  useEffect(() => {
    if (!link?.copied) return;
    const t = setTimeout(() => setLink(null), 6000);
    return () => clearTimeout(t);
  }, [link]);

  const sheet = useMemo(() => scoreProfile(profile), [profile]);
  const facts = useMemo(() => compare(profile, sheet), [profile, sheet]);
  const params = useMemo<FigureParams>(
    () => ({
      heightM: profile.heightCm / 100,
      sex: profile.sex,
      muscle: sheet.body.muscle,
      fat: sheet.body.fat,
      skin: profile.skin,
      degree: profile.degree,
      certs: profile.certs.map((c) => c.tier),
      languages: profile.languages.filter((l) => l.name.trim()).map((l) => ({ tag: languageTag(l.name), level: l.level })),
      aura: RANK_COLOR[sheet.rank] ?? '#ffffff',
    }),
    [profile, sheet],
  );

  const change = (p: Profile) => {
    setProfile(p);
    setExample(false);
    setShared(false);
    setSharedNote(false);
    setLink(null);
  };

  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#${encodeShare(profile)}`;
    try {
      await navigator.clipboard.writeText(url);
      setLink({ url, copied: true });
    } catch {
      setLink({ url, copied: false });
    }
  };

  return (
    <div className="app">
      <header className="top">
        <p className="brand">IRL Character</p>
        <nav className="actions" aria-label="Character">
          <button type="button" className="secondary" id="load-example" onClick={() => (change(EXAMPLE), setExample(true))}>
            Example
          </button>
          <button
            type="button"
            className="secondary"
            id="start-blank"
            onClick={() => {
              if (!confirmBlank) return setConfirmBlank(true);
              setConfirmBlank(false);
              change({ ...BLANK, languages: [{ ...BLANK.languages[0] }] });
            }}
          >
            {confirmBlank ? 'Tap again to clear' : 'Start blank'}
          </button>
          {canShare() && (
            <button type="button" className="primary" id="copy-link" onClick={copyLink}>
              Share link
            </button>
          )}
        </nav>
      </header>
      <main className="layout">
        <div className="stage-col">
          <StageView params={params} level={sheet.level} progress={sheet.progress} rank={sheet.rank} title={sheet.title} name={profile.name} heightCm={profile.heightCm} />
        </div>
        <div className="content-col">
          {example && <p className="sample">Example character. Replace the numbers with your own and your character reshapes as you type.</p>}
          <SheetView sheet={sheet} />
          <Editor profile={profile} sheet={sheet} onChange={change} />
          <World facts={facts} />
          <Method />
        </div>
      </main>
      <div className="toasts">
        {link && (
          <div className="banner" role="status">
            {link.copied ? (
              <span>Link copied. Anyone who opens it sees this character; the stats travel inside the link.</span>
            ) : (
              <label htmlFor="share-url">
                Copy this link:
                <input id="share-url" readOnly value={link.url} onFocus={(e) => e.target.select()} />
              </label>
            )}
            <button type="button" className="link" id="dismiss-link" onClick={() => setLink(null)}>
              Close
            </button>
          </div>
        )}
        {sharedNote && (
          <div className="banner" role="status">
            <span>
              You're viewing a shared character. It isn't saved unless you edit it{mine ? ', and then it replaces your own' : ''}.
            </span>
            {mine && (
              <button type="button" className="link" id="back-to-mine" onClick={() => change(mine)}>
                Back to mine
              </button>
            )}
            <button type="button" className="link" id="dismiss-shared" onClick={() => setSharedNote(false)}>
              Got it
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
