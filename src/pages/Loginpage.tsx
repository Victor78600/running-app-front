import { useRef, useState } from "react";
import myApi from "../service/Service";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import axios from "axios";

function LoginPage() {
  const usernameInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { authenticateUser } = useAuth();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    console.log("handleSubmit")
    const username = usernameInput.current!.value;
    const password = passwordInput.current!.value;
    try {
      const response = await myApi.post<{ token: string }>("/auth/login", { username, password });
      localStorage.setItem("authToken", response.data.token);
      const user = await authenticateUser();
      console.log(user)
      if (user?._id) {
        navigate(`/${user._id}`);
      }
    } catch (err) {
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
