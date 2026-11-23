// Client HTTP vers le backend (axios) : toutes les pages passent par myApi
// pour appeler l'API, le token de connexion est ajouté automatiquement.
import axios, { AxiosInstance } from "axios";

// Utilisateur tel que renvoyé par le backend (voir User.model.ts côté back)
export interface User {
  _id: string;
  firstname: string;
  lastname: string;
  username: string;
  birthday?: string;
  course?: string;
  level?: number;
  targetTime?: string;
  distance?: number;
  courseDate?: string;
  sessionsPerWeek?: number;
  availableDays?: string[];
  longRunDay?: string;
  vmaDirect?: number;
  demiCooperDistance?: number;
}

// Données envoyées à l'inscription
export interface UserInfos {
  firstname: string;
  lastname: string;
  username: string;
  password: string;
}

// Instance axios enrichie de deux raccourcis (getUserInfos, signup)
interface MyApi extends AxiosInstance {
  getUserInfos(): Promise<User | undefined>;
  signup(userInfos: UserInfos): Promise<unknown>;
}

// Toutes les URL sont relatives à l'adresse du backend (fichier .env : VITE_BACKEND_URL)
const myApi = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL,
}) as MyApi;

// Utilisateur connecté (d'après le token), ou undefined si le token est absent ou invalide
myApi.getUserInfos = function () {
  return myApi
    .get<User>("/auth/verify")
    .then((response) => response.data)
    .catch((error) => {
      console.log(error);
      return undefined;
    });
};

// Création de compte : renvoie { token, userId }
myApi.signup = async function (userInfos: UserInfos) {
  const response = await myApi.post("/auth/signup", userInfos);
  return response.data;
};

// Avant chaque requête : ajoute le token enregistré dans le navigateur (en-tête Authorization)
myApi.interceptors.request.use((request) => {
  const token = localStorage.getItem("authToken");
  if (!token) return request;
  request.headers.Authorization = `Bearer ${token}`;
  return request;
});

export default myApi;
