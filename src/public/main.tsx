import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import PublicCommissionScreen from '@/screens/PublicCommissionScreen';
import '../index.css';

// Página pública do link do acompanhamento no Cigam: entrada separada, sem login nem o restante do SACP.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PublicCommissionScreen />
  </StrictMode>,
);
