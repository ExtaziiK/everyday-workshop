import { useEffect, useRef, useState } from 'react';
import type { FigureParams } from '../three/figure';
import type { Stage } from '../three/stage';

interface Props {
  params: FigureParams;
  level: number;
  progress: number;
  rank: string;
  title: string;
  name: string;
  heightCm: number;
}

export function StageView({ params, level, progress, rank, title, name, heightCm }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [noGl, setNoGl] = useState(false);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useEffect(() => {
    let disposed = false;
    let created: Stage | null = null;
    // Three.js loads as its own chunk so the sheet appears before the 3D scene.
    import('../three/stage')
      .then(({ createStage }) => {
        if (disposed || !host.current) return;
        created = createStage(host.current);
        if (!created) return setNoGl(true);
        stage.current = created;
        created.update(paramsRef.current);
      })
      .catch(() => setNoGl(true));
    return () => {
      disposed = true;
      created?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    stage.current?.update(params);
  }, [params]);

  const pct = Math.round(progress * 100);
  const capped = level >= 100;
  return (
    <div className="stage">
      <div className="hud">
        <div className="level" aria-label={`Level ${level}`}>
          <span className="lv-label">Level</span>
          <span className="lv-num">{level}</span>
        </div>
        <div className="who">
          <p className="rank" style={{ background: params.aura }}>
            {rank}
          </p>
          <h1 className="title">{title}</h1>
          <p className="name">
            {name.trim() || 'Unnamed'} · {heightCm} cm
          </p>
        </div>
      </div>
      <div className="canvas-wrap">
        <div className="canvas-host" ref={host} />
        {noGl && <p className="no-gl">3D needs WebGL, which this browser has turned off. Your stats still work below.</p>}
      </div>
      <div className="stage-foot">
        <div className="xp" role="progressbar" aria-label={capped ? 'Top level reached' : `Progress to level ${level + 1}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={capped ? 100 : pct}>
          <span style={{ width: `${capped ? 100 : pct}%` }} />
        </div>
        <p className="foot-line">
          <span>{capped ? 'Top level' : `${pct}% of the way to level ${level + 1}`}</span>
          {!noGl && <span className="drag-hint">Drag to turn · pinch to zoom</span>}
        </p>
      </div>
    </div>
  );
}
