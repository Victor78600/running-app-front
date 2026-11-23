// Garde des pages inscription / connexion : un utilisateur déjà connecté
// est renvoyé directement vers son profil.
import { useAuth } from "../context/AuthContext";
import { Navigate, Outlet } from "react-router-dom";

function LoggedOutUser() {
  const { isLoggedIn, isLoading, user } = useAuth();

  // Vérification du token en cours : on n'affiche rien
  if (isLoading) {
    return null;
  }

  if (isLoggedIn && user?._id) {
    return <Navigate to={`/${user._id}`} />;
  }

  return <Outlet />; // la page demandée (inscription ou connexion)
}

export default LoggedOutUser;
