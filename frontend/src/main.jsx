// ============================================================
// main.jsx — punto de entrada de React
// ============================================================

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/hero.css';
import './styles/sections.css';

const verificationCode = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION;
if (verificationCode) {
  const verificationMeta = document.createElement('meta');
  verificationMeta.name = 'google-site-verification';
  verificationMeta.content = verificationCode;
  document.head.appendChild(verificationMeta);
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
