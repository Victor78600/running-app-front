import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import myApi from "./../service/Service";
import type { User } from "./../service/Service";

interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  authenticateUser: () => Promise<User | undefined>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthContextWrapper");
  return context;
}

function AuthContextWrapper({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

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
      setUser(fetchedUser ?? null);
      setIsLoggedIn(true);
      setIsLoading(false);
      return fetchedUser;
    } catch (error) {
      setUser(null);
      setIsLoggedIn(false);
      setIsLoading(false);
      console.log(error);
    }
  }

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
