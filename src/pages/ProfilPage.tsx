// Page profil (/:id) : infos et préférences de l'utilisateur, puis son plan
// d'entraînement et son calendrier (composant TrainingApp).
import { useState, useEffect } from "react";
// import React, { useRef } from "react";
// import { useAuth } from "../context/AuthContext.jsx";
import { useParams } from "react-router-dom";
import myApi from "./../service/Service.ts";
import "./ProfilPage.css";
import { useNavigate } from "react-router-dom";
import TrainingApp from "../algorythm/generate_plan.tsx";

// Utilisateur tel que renvoyé par GET /users/:id (avec beginningDate et courseDays calculés)
interface User {
  _id?: string;
  courseDate?: string;
  beginningDate?: string;
  birthday?: string;
  distance?: string;
  targetTime?: string;
  availableDays?: string[];
  longRunDay?: string;
  sessionsPerWeek?: number;
  vmaDirect?: number;
  level?: number;
  firstname?: string;
  lastname?: string;
  courseDays?: string[]; // jours de course calculés par le backend (utilisés par le calendrier)
}

function ProfilPage() {
  const [user, setUser] = useState<User | null>(null);
  // const [comments, setComments] = useState(null);
  const { id } = useParams(); // id de l'utilisateur dans l'URL
  const navigate = useNavigate();
  const imEditor = user?._id === id; // la page affichée est bien celle de l'utilisateur connecté
  // const navigate = useNavigate();
  // const { user } = useAuth();

  //Fetch user informations
  async function fetchUser() {
    try {
      const response = await myApi.get<User>(`/users/${id}`);
      setUser(response.data);
    } catch (error) {
      console.log(error);
    }
  }
  // Recharge le profil à l'ouverture de la page et quand l'id de l'URL change
  useEffect(() => {
    fetchUser();
  }, [id]);

  if (!user) {
    return <p>Loading...</p>;
  }

  // proposer les jours de séances
  // function seanceDay{

  // }

  //Manage Edit profile button
  const handleEditPreferences = () => {
    navigate(`/${id}/edit`);
  };
  return (
    <>
      <h1>Page de chaque utilisateur </h1>
      {/* Infos et préférences de l'utilisateur */}
      <p>Nom: {user.lastname} </p>
      <p>Prénom: {user.firstname} </p>
      <p>Date de naissance: {user.birthday} </p>
      <p>Date de la course: {user.courseDate} </p>
      {user.distance && user.targetTime && (
        <p>
          Objectif: {user.distance}K en {user.targetTime}h{" "}
        </p>
      )}
      <p>
        Préférence des jours de course:{" "}
        {user.availableDays && user.availableDays.length
          ? user.availableDays.join(", ")
          : "—"}{" "}
      </p>
      <p>Jour pour le run long : {user.longRunDay}</p>
      <p>Nombre de sessions par semaine : {user.sessionsPerWeek}</p>
      <p>VMA : {user.vmaDirect}</p>
      <p>Niveau de course : {user.level}</p>
      {imEditor && (
        <button className="EditProfile" onClick={handleEditPreferences}>
          Modifier ses préférences
        </button>
      )}
      {/* Plan d'entraînement et calendrier */}
      <TrainingApp user={user} />
      <div className="calendarBox"></div>

    </>
  );
}

export default ProfilPage;
