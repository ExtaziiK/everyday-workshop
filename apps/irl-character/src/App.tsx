import { useEffect, useMemo, useRef, useState } from 'react';
import type { BodySub, Profile, Scope, SpiritSub } from './model/types';
import { scoreProfile } from './model/scoring';
import { EXAMPLE, blankProfile, normalizeProfile } from './model/profile';
import { decodeShare, encodeShare } from './model/share';
import { Card } from './components/Card';
import { BodyPanel, SpiritPanel } from './components/Stats';
import { LookPanel } from './components/LookPanel';
import { HowItWorks } from './components/HowItWorks';

const STORE = 'irl-character:v2';
const OLD_STORE = 'irl-character:v1';
const HOW = '#how-it-works';

type Tab = 'body' | 'spirit' | 'look';
const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'body', label: 'Body' },
  { key: 'spirit', label: 'Spirit' },
  { key: 'look', label: 'Look' },
];

interface Hot {
  snapshot?: (fn: () => unknown) => void;
}
const host = () => (window as unknown as { claude?: { hot?: Hot } }).claude;
const hot = (): Hot | undefined => host()?.hot;
/** Inside Claude's artifact viewer the page has no address of its own to share, so share links are hidden there. */
const canShare = () => !host();

function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const q = window.matchMedia?.(query);
    if (!q) return;
    const change = () => setOn(q.matches);
    change();
    q.addEventListener?.('change', change);
    return () => q.removeEventListener?.('change', change);
  }, [query]);
  return on;
}

function readSaved(): Profile | null {
  try {
    const raw = window.localStorage.getItem(STORE) ?? window.localStorage.getItem(OLD_STORE);
    return raw ? normalizeProfile(JSON.parse(raw)) : null;
  } catch {
    return null; // storage can be missing or blocked; the page still works
  }
}

const pick = <T extends string>(v: unknown, keys: readonly T[], d: T): T => (keys.includes(v as T) ? (v as T) : d);

interface View {
  tab: Tab;
  bodySub: BodySub;
  spiritSub: SpiritSub;
  scope: Scope;
  how: boolean;
}

interface Boot extends View {
  profile: Profile;
  example: boolean;
  /** Viewing someone's share link: not saved until edited. */
  shared: boolean;
  /** The visitor's own saved character, to go back to from a shared one. */
  mine: Profile | null;
}

function boot(data: unknown): Boot {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const view: View = {
    tab: pick(d.tab, ['body', 'spirit', 'look'] as const, 'body'),
    bodySub: pick(d.bodySub, ['strength', 'endurance', 'stamina', 'flexibility', 'physique'] as const, 'strength'),
    spiritSub: pick(d.spiritSub, ['education', 'certifications', 'languages', 'reading', 'chess'] as const, 'education'),
    scope: d.scope === 'age' ? 'age' : 'world',
    how: window.location.hash === HOW || d.how === true,
  };
  const saved = readSaved();
  const fromLink = decodeShare(window.location.hash);
  if (fromLink) return { ...view, how: false, profile: fromLink, example: false, shared: true, mine: saved };
  const restored = normalizeProfile(d.profile);
  if (restored) return { ...view, profile: restored, example: !!d.example, shared: !!d.shared, mine: normalizeProfile(d.mine) ?? saved };
  if (saved) return { ...view, profile: saved, example: false, shared: false, mine: saved };
  return { ...view, profile: EXAMPLE, example: true, shared: false, mine: null };
}

const clearHash = () => {
  try {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    // Some hosts do not allow changing the address; the page still works.
  }
};

export function App({ data }: { data?: unknown }) {
  const [start] = useState(() => boot(data));
  const [profile, setProfile] = useState<Profile>(start.profile);
  const [example, setExample] = useState(start.example);
  const [shared, setShared] = useState(start.shared);
  const [sharedNote, setSharedNote] = useState(start.shared);
  const [mine, setMine] = useState(start.mine);
  const [tab, setTab] = useState<Tab>(start.tab);
  const [bodySub, setBodySub] = useState<BodySub>(start.bodySub);
  const [spiritSub, setSpiritSub] = useState<SpiritSub>(start.spiritSub);
  const [scope, setScope] = useState<Scope>(start.scope);
  const [how, setHow] = useState(start.how);
  const [confirmBlank, setConfirmBlank] = useState(false);
  const [link, setLink] = useState<{ url: string; copied: boolean } | null>(null);
  const compact = useMedia('(max-width: 760px)');
  const pushedHow = useRef(false);

  const state = useRef({});
  state.current = { profile, example, shared, mine, tab, bodySub, spiritSub, scope, how };
  useEffect(() => {
    hot()?.snapshot?.(() => state.current);
  }, []);

  // Share links and the "How it works" page both live in the address hash.
  useEffect(() => {
    if (start.shared) clearHash();
    const onHash = () => {
      if (window.location.hash === HOW) {
        setHow(true);
        return;
      }
      const p = decodeShare(window.location.hash);
      if (p) {
        setMine(readSaved());
        setProfile(p);
        setExample(false);
        setShared(true);
        setSharedNote(true);
        setLink(null);
        setHow(false);
        clearHash();
        return;
      }
      setHow(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [start.shared]);

  useEffect(() => {
    if (example || shared) return;
    try {
      window.localStorage.setItem(STORE, JSON.stringify(profile));
      window.localStorage.removeItem(OLD_STORE);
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

  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [how]);

  // The level always uses the worldwide comparison; "My age" only changes what the Body tab shows.
  const sheet = useMemo(() => scoreProfile(profile, 'world'), [profile]);
  const shown = useMemo(() => (scope === 'age' ? scoreProfile(profile, 'age') : sheet), [profile, scope, sheet]);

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

  const openHow = () => {
    pushedHow.current = true;
    window.location.hash = HOW.slice(1);
    setHow(true);
  };
  const closeHow = () => {
    if (pushedHow.current && window.location.hash === HOW) {
      pushedHow.current = false;
      history.back();
    } else {
      clearHash();
    }
    setHow(false);
  };

  const moveTab = (dir: number) => {
    const i = TABS.findIndex((t) => t.key === tab);
    const next = TABS[(i + dir + TABS.length) % TABS.length].key;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const tabScore = (k: Tab) => (k === 'body' ? Math.round(sheet.body) : k === 'spirit' ? Math.round(sheet.spirit) : null);

  return (
    <div className="app">
      <header className="top">
        <p className="brand">IRL Character</p>
        <nav className="actions" aria-label="Character">
          <button type="button" className={`link-btn${how ? ' on' : ''}`} id="how-it-works" aria-pressed={how} onClick={() => (how ? closeHow() : openHow())}>
            How it works
          </button>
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
              change(blankProfile());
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

      {how ? (
        <main className="how-main">
          <HowItWorks onBack={closeHow} />
        </main>
      ) : (
        <main className="layout">
          <div className="card-col">
            <Card profile={profile} sheet={sheet} example={example} compact={compact} />
          </div>
          <div className="work-col">
            <div className="tabs" role="tablist" aria-label="Sections">
              {TABS.map((t) => {
                const score = tabScore(t.key);
                const on = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    id={`tab-${t.key}`}
                    aria-selected={on}
                    aria-controls={`panel-${t.key}`}
                    tabIndex={on ? 0 : -1}
                    className={`tab${on ? ' on' : ''}`}
                    onClick={() => setTab(t.key)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight') (e.preventDefault(), moveTab(1));
                      if (e.key === 'ArrowLeft') (e.preventDefault(), moveTab(-1));
                    }}
                  >
                    <span>{t.label}</span>
                    {score != null && <span className="tab-score">{score}</span>}
                  </button>
                );
              })}
            </div>
            <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tab-panel">
              {tab === 'body' && <BodyPanel profile={profile} sheet={shown} onChange={change} sub={bodySub} onSub={setBodySub} scope={scope} onScope={setScope} />}
              {tab === 'spirit' && <SpiritPanel profile={profile} sheet={sheet} onChange={change} sub={spiritSub} onSub={setSpiritSub} />}
              {tab === 'look' && <LookPanel profile={profile} sheet={sheet} onChange={change} />}
            </section>
          </div>
        </main>
      )}

      <div className="toasts">
        {link && (
          <div className="banner" role="status">
            {link.copied ? (
              <span>Link copied. The stats travel inside the link.</span>
            ) : (
              <label htmlFor="share-url">
                Copy this link:
                <input id="share-url" readOnly value={link.url} onFocus={(e) => e.target.select()} />
              </label>
            )}
            <button type="button" className="link-btn" id="dismiss-link" onClick={() => setLink(null)}>
              Close
            </button>
          </div>
        )}
        {sharedNote && (
          <div className="banner" role="status">
            <span>Shared character. Not saved unless you edit it{mine ? ', which replaces yours' : ''}.</span>
            {mine && (
              <button type="button" className="link-btn" id="back-to-mine" onClick={() => change(mine)}>
                Back to mine
              </button>
            )}
            <button type="button" className="link-btn" id="dismiss-shared" onClick={() => setSharedNote(false)}>
              Got it
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
