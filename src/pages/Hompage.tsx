// Page d'accueil (/) : message différent selon que l'utilisateur est connecté ou non.
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";

function HomePage() {
  const { isLoggedIn } = useAuth();

  return (
    <>
      {isLoggedIn ? (
        <>
          <h1>Page d'acceuil de l'utilisateur</h1>
          <p>Les différents plannings et activités de l'utilisateur</p>
        </>
      ) : (
        <>
          <h1>App de running</h1>
          <p>Créer ton planning adapté à ton niveau</p>
          <Link to="/login">Connectez-vous</Link>
        </>
      )}
    </>
  );
}

export default HomePage;
