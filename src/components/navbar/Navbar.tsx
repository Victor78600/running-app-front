// Barre de navigation en haut de toutes les pages (voir Layout.tsx) :
// bouton Home, titre au centre, et liens différents selon la connexion.
import { Link, NavLink } from "react-router-dom";
import "./Navbar.css";
import { useAuth } from "./../../context/AuthContext";
import { useNavigate } from "react-router-dom";

function Navbar() {
  const { isLoggedIn, authenticateUser, user } = useAuth();
  const navigate = useNavigate();

  // Déconnexion : on supprime le token, puis authenticateUser remet l'utilisateur à null
  const handleLogout = () => {
    localStorage.removeItem("authToken");
    authenticateUser();
  };

  const title = user ? `Hello ${user.firstname}` : "RunApp";

  const handleHomeButton = () => {
    navigate("/");
  };

  return (
    <div className="Navbar">
      <nav>
        <ul>
          <li>
            <button id="homeButton" className="NavButton" onClick={handleHomeButton}>
              Home
            </button>
          </li>
        </ul>
      </nav>
      {isLoggedIn ? (
        <>
          {/* Connecté : le titre mène au profil, bouton de déconnexion */}
          <Link to={user ? `/${user._id}` : "/"}>
            <p className="title">{title}</p>
          </Link>
          <nav>
            <ul>
              <li>
                <button className="NavButton" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </ul>
          </nav>
        </>
      ) : (
        <>
          {/* Non connecté : liens vers la connexion et l'inscription */}
          <Link to="/">
            <p className="title">{title}</p>
          </Link>
          <nav>
            <ul>
              <li>
                <NavLink to="/login">Login</NavLink>
              </li>
              <li>
                <NavLink to="/signup">Signup</NavLink>
              </li>
            </ul>
          </nav>
        </>
      )}
    </div>
  );
}

export default Navbar;
