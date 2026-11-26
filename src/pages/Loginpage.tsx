// Page de connexion (/login) : envoie identifiant + mot de passe au backend,
// enregistre le token reçu puis ouvre la page profil.
import { useRef, useState } from "react";
import myApi from "../service/Service";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import axios from "axios";

function LoginPage() {
  // Références vers les champs du formulaire (lus seulement à l'envoi)
  const usernameInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { authenticateUser } = useAuth();

  // Envoi du formulaire
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // empêche le rechargement de la page
    const username = usernameInput.current!.value;
    const password = passwordInput.current!.value;
    try {
      const response = await myApi.post<{ token: string }>("/auth/login", { username, password });
      // Le token est gardé dans le navigateur : il sera ajouté à chaque requête (voir Service.ts)
      localStorage.setItem("authToken", response.data.token);
      const user = await authenticateUser(); // met à jour l'utilisateur connecté dans le contexte
      if (user?._id) {
        navigate(`/${user._id}`);
      }
    } catch (err) {
      // Message d'erreur du backend (ex : « Wrong credentials »), effacé après 3 s
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message ?? "Erreur de connexion");
      }
      setTimeout(() => setError(""), 3000);
    }
  }

  return (
    <main className="page">
      <h1 className="pageTitle">Connexion</h1>
      <p className="pageSubtitle">Retrouve ton plan d'entraînement.</p>
      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="username" className="fieldLabel">Nom d'utilisateur</label>
          <input type="text" ref={usernameInput} id="username" className="textInput" autoComplete="username" />
        </div>
        <div className="field">
          <label htmlFor="password" className="fieldLabel">Mot de passe</label>
          <input type="password" ref={passwordInput} id="password" className="textInput" autoComplete="current-password" />
        </div>
        <button type="submit" className="btnPrimary">Se connecter</button>
        {error && <p className="formError" role="alert">{error}</p>}
      </form>
      <p className="pageSubtitle" style={{ marginTop: 16 }}>
        Pas encore de compte ? <Link to="/signup" className="textLink">Inscris-toi</Link>
      </p>
    </main>
  );
}

export default LoginPage;
