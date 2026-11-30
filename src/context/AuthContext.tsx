// Contexte d'authentification : garde l'utilisateur connecté en mémoire et le rend
// accessible à toutes les pages via useAuth().
import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import myApi from "./../service/Service";
import type { User } from "./../service/Service";

// Ce que useAuth() renvoie
interface AuthContextType {
  user: User | null; // utilisateur connecté (null si personne)
  isLoggedIn: boolean;
  isLoading: boolean; // true tant qu'on vérifie le token au démarrage
  authenticateUser: () => Promise<User | undefined>; // relit l'utilisateur depuis le backend
  setUser: React.Dispatch<React.SetStateAction<User | null>>; // met à jour l'utilisateur après une modification
}

const AuthContext = createContext<AuthContextType | null>(null);

// Utilisateur correspondant au token enregistré. undefined = pas de token, token expiré ou invalide,
// compte supprimé, ou serveur injoignable : l'utilisateur est alors considéré comme déconnecté
async function loadUser(): Promise<User | undefined> {
  if (!localStorage.getItem("authToken")) return undefined;
  try {
    return await myApi.getUserInfos();
  } catch (error) {
    console.log(error);
    return undefined;
  }
}

// Hook à utiliser dans les composants : const { user } = useAuth();
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthContextWrapper");
  return context;
}

// Composant qui entoure toute l'appli (voir main.tsx) et fournit le contexte
function AuthContextWrapper({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  // Chargement en cours seulement s'il y a un token à vérifier au démarrage
  const [isLoading, setIsLoading] = useState(() => !!localStorage.getItem("authToken"));

  // Enregistre le résultat de la vérification (undefined = déconnecté)
  function applyUser(fetchedUser: User | undefined) {
    setUser(fetchedUser ?? null);
    setIsLoggedIn(!!fetchedUser);
    setIsLoading(false);
  }

  // Vérifie le token enregistré auprès du backend et récupère l'utilisateur.
  // Appelée au démarrage, et après la connexion / l'inscription.
  async function authenticateUser(): Promise<User | undefined> {
    const fetchedUser = await loadUser();
    applyUser(fetchedUser);
    return fetchedUser;
  }

  // Au chargement de l'appli : reconnecte automatiquement si un token est enregistré
  useEffect(() => {
    if (localStorage.getItem("authToken")) loadUser().then(applyUser);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoggedIn, isLoading, authenticateUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContextWrapper;
