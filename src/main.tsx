// Point d'entrée du front : monte l'application React dans la div #root d'index.html,
// entourée des « fournisseurs » dont toute l'appli a besoin.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from "react-router-dom";
import './index.css'
import App from './App'
import AuthContextWrapper from "./context/AuthContext";

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element not found');

createRoot(rootElement).render(
  // StrictMode : vérifications supplémentaires en développement (les effets s'exécutent 2 fois)
  <StrictMode>
    {/* Navigation entre les pages via l'URL */}
    <BrowserRouter>
      {/* Utilisateur connecté accessible partout via useAuth() */}
      <AuthContextWrapper>
        <App />
      </AuthContextWrapper>
    </BrowserRouter>
  </StrictMode>
)
