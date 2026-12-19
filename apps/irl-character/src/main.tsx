import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

type HotHost = { ready?: (start: (data: unknown) => void) => void; data?: unknown };
const hot = (window as unknown as { claude?: { hot?: HotHost } }).claude?.hot;

function start(data: unknown) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App data={data} />
    </StrictMode>,
  );
}

// When hosted where the page can be live-reloaded, restore what the person had typed.
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
