import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { startLoop } from './store';
import { App } from './ui/App';

startLoop();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
