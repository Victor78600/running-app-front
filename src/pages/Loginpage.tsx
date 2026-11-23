// Page de connexion (/login) : envoie identifiant + mot de passe au backend,
// enregistre le token reçu puis ouvre la page profil.
import { useRef, useState } from "react";
import myApi from "../service/Service";
import { useNavigate } from "react-router-dom";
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
    <form className="home-login" onSubmit={handleSubmit}>
      <div className="login-input">
        <label htmlFor="username">Username </label>
        <br />
        <input type="text" ref={usernameInput} id="username" autoComplete="off" />
      </div>
      <div className="login-input">
        <label htmlFor="password">Password </label>
        <br />
        <input type="password" ref={passwordInput} id="password" />
      </div>
      <button className="login-input">Login</button>
      <p className="error">{error}</p>
    </form>
  );
}

export default LoginPage;
