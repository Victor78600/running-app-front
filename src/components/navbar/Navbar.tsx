// Barre de navigation en haut de toutes les pages (voir Layout.tsx) :
// logo à gauche (accueil, ou profil si connecté), actions à droite selon la connexion.
import { Link, NavLink } from "react-router-dom";
import "./Navbar.css";
import { useAuth } from "./../../context/AuthContext";

function Navbar() {
  const { isLoggedIn, authenticateUser, user } = useAuth();

  // Déconnexion : on supprime le token, puis authenticateUser remet l'utilisateur à null
  const handleLogout = () => {
    localStorage.removeItem("authToken");
    authenticateUser();
  };

  return (
    <header className="Navbar">
      {/* Logo : accueil, ou profil si connecté */}
      <Link to={isLoggedIn && user ? `/${user._id}` : "/"} className="navBrand">
      <img className="runapp-logo" src="src/assets/logorunapp.png" alt="Logo RunApp" />
       <h2>RunApp</h2>
       </Link>
      <nav className="navActions">
        {isLoggedIn ? (
          <>
            {user && <span className="navUser">{user.firstname}</span>}
            <button type="button" className="navButton" onClick={handleLogout}>Déconnexion</button>
          </>
        ) : (
          <>
            <NavLink to="/login" className="navLink">Connexion</NavLink>
            <NavLink to="/signup" className="navLink navLinkPrimary">Inscription</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}

export default Navbar;
