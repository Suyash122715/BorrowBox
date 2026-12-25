import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { WishlistProvider } from './context/WishlistContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { installDemo } from './demo/install.js';
import './styles/tokens.css';
import './styles/global.css';

// The single-file demo build runs inside a sandboxed frame without real URLs, so it uses an in-memory router.
const Router = __DEMO__ ? MemoryRouter : BrowserRouter;
if (__DEMO__) installDemo();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <ToastProvider>
        <AuthProvider>
          <WishlistProvider>
            <App />
          </WishlistProvider>
        </AuthProvider>
      </ToastProvider>
    </Router>
  </React.StrictMode>
);
