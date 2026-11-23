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
  const [isLoading, setIsLoading] = useState(true);

  // Vérifie le token enregistré auprès du backend et récupère l'utilisateur.
  // Appelée au démarrage, et après la connexion / l'inscription.
  async function authenticateUser(): Promise<User | undefined> {
    const token = localStorage.getItem("authToken");
    if (!token) {
      setUser(null);
      setIsLoggedIn(false);
      setIsLoading(false);
      return;
    }
    try {
      const fetchedUser = await myApi.getUserInfos();
      // undefined = token expiré ou invalide, compte supprimé, ou serveur injoignable :
      // l'utilisateur est considéré comme déconnecté
      setUser(fetchedUser ?? null);
      setIsLoggedIn(!!fetchedUser);
      setIsLoading(false);
      return fetchedUser;
    } catch (error) {
      setUser(null);
      setIsLoggedIn(false);
      setIsLoading(false);
      console.log(error);
    }
  }

  // Au chargement de l'appli : reconnecte automatiquement si un token est enregistré
  useEffect(() => {
    const token = localStorage.getItem("authToken");
    if (token) {
      authenticateUser();
    } else {
      setIsLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoggedIn, isLoading, authenticateUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContextWrapper;
