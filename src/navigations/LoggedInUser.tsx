// Garde des pages privées : n'affiche la page que si l'utilisateur est connecté,
// sinon renvoie vers l'accueil.
import { useAuth } from "../context/AuthContext";
import { Navigate, Outlet } from "react-router-dom";

function LoggedInUser() {
  const { isLoggedIn, isLoading } = useAuth();

  // Vérification du token en cours : on attend avant de décider
  if (isLoading) {
    return <p>Loading... </p>;
  }

  if (!isLoggedIn) {
    return <Navigate to="/" />;
  }

  return <Outlet />; // la page demandée
}

export default LoggedInUser;
