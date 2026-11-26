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
import { useAuth } from "../context/AuthContext";
import { formatLongDate, timeUntil } from "../utils/trainingDates";

// Utilisateur tel que renvoyé par GET /users/:id (avec beginningDate et signupDate calculées)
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
  signupDate?: string; // date d'inscription d'origine (début des blocs de base)
}

// Mise en forme de la carte « Mon objectif »
const GOAL_LABEL: Record<number, string> = { 5: "5 km", 10: "10 km", 21: "Semi", 42: "Marathon" };
const LEVEL_LABEL: Record<number, string> = { 1: "Débutant", 2: "Intermédiaire", 3: "Avancé" };
// "01:45" → "1h45", "00:22" → "22min"
const formatTime = (time: string) => {
  const [h, m] = time.split(":");
  return Number(h) > 0 ? `${Number(h)}h${m}` : `${Number(m)}min`;
};
function ProfilPage() {
  const [user, setUser] = useState<User | null>(null);
  // const [comments, setComments] = useState(null);
  const { id } = useParams(); // id de l'utilisateur dans l'URL
  const navigate = useNavigate();
  const { authenticateUser } = useAuth();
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
  // Objectif : « Semi en 1h45 » avec une course, « Progresser sur semi (1h45) » sinon
  const goalName = GOAL_LABEL[Number(user.distance)] ?? "Semi";   // même valeur par défaut que le plan
  const objective = user.courseDate
    ? `${goalName}${user.targetTime ? ` en ${formatTime(user.targetTime)}` : ""}`
    : `Progresser sur ${goalName === "Semi" || goalName === "Marathon" ? goalName.toLowerCase() : goalName}${user.targetTime ? ` (${formatTime(user.targetTime)})` : ""}`;

  return (
    <>
      {/* Résumé de l'objectif : compact, lisible sur mobile */}
      <section className="goalCard">
        <div className="goalCardHeader">
          <p className="goalCardLabel">Mon objectif</p>
          {imEditor && <button type="button" className="goalCardEdit" onClick={handleEditPreferences}>Modifier</button>}
        </div>
        <p className="goalCardTitle">{objective}</p>
        {user.courseDate && <p className="goalCardDate">{formatLongDate(user.courseDate)} · {timeUntil(user.courseDate)}</p>}
        <div className="goalCardStats">
          <div>
            <p className="goalStatLabel">VMA</p>
            <p className="goalStatValue">{user.vmaDirect ? `${String(user.vmaDirect).replace(".", ",")} km/h` : "—"}</p>
          </div>
          <div>
            <p className="goalStatLabel">Niveau</p>
            <p className="goalStatValue">{LEVEL_LABEL[user.level ?? 0] ?? "—"}</p>
          </div>
          <div>
            <p className="goalStatLabel">Semaine</p>
            <p className="goalStatValue">{user.sessionsPerWeek ?? "—"} séances</p>
            {user.longRunDay && <p className="goalStatSub">sortie longue le {user.longRunDay}</p>}
          </div>
        </div>
      </section>

      {/* Plan d'entraînement et calendrier */}
      {/* Après un test VMA : on recharge le profil (dates et jours calculés par le backend, nouvelles allures)
          et l'utilisateur partagé (pour que la page des préférences affiche la nouvelle VMA) */}
      <TrainingApp user={user} onUserUpdated={() => { fetchUser(); authenticateUser(); }} />
    </>
  );
}

export default ProfilPage;
