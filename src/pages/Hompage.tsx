// Page d'accueil (/) : présentation pour les visiteurs ; un utilisateur connecté est renvoyé vers son plan.
import { useAuth } from "../context/AuthContext";
import { Link, Navigate } from "react-router-dom";

function HomePage() {
  const { isLoggedIn, user } = useAuth();

  // Connecté : l'accueil, c'est son plan
  if (isLoggedIn && user?._id) return <Navigate to={`/${user._id}`} replace />;

  return (
    <main className="page" style={{ textAlign: "center", marginTop: 48 }}>
      <img src="src/assets/logorunapp.png" style={{ maxHeight:100, fontSize: 48, margin: "auto",  }}/>
      <h1 className="pageTitle">Ton plan de course, adapté à toi</h1>
      <p className="pageSubtitle">
        5 km, 10 km, semi ou marathon : un plan basé sur ta VMA, tes jours disponibles et ton objectif.
      </p>
      <Link to="/signup" className="btnPrimary" style={{ display: "block", marginBottom: 10 }}>Créer mon plan</Link>
      <Link to="/login" className="textLink">J'ai déjà un compte</Link>
    </main>
  );
}

export default HomePage;
