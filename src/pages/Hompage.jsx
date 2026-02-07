import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";
// import UserDisplayer from "./../components/UserDisplayer/UserDisplayer";
function HomePage() {
    const { isLoggedIn } = useAuth();

  //   if (!isLoggedIn) {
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

    // <p className="HomeLogin">

    //   Please <Link to="/login">Log in</Link>
    // </p>
  );
}
//   return <UserDisplayer />;
// }

export default HomePage;
