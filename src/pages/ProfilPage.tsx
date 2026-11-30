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
import { formatLongDate, timeUntil, toLocalISO } from "../utils/trainingDates";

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

  // Lit le profil (avec beginningDate et signupDate calculées par le backend) et l'affiche
  function fetchUser() {
    return myApi.get<User>(`/users/${id}`)
      .then((response) => setUser(response.data))
      .catch((error) => console.log(error));
  }
  // Recharge le profil à l'ouverture de la page et quand l'id de l'URL change.
  // ignore : une réponse arrivée après un changement de page n'écrase pas le nouveau profil
  useEffect(() => {
    let ignore = false;
    myApi.get<User>(`/users/${id}`)
      .then((response) => { if (!ignore) setUser(response.data); })
      .catch((error) => console.log(error));
    return () => { ignore = true; };
  }, [id]);

  if (!user) {
    return <p>Loading...</p>;
  }

  //Manage Edit profile button
  const handleEditPreferences = () => {
    navigate(`/${id}/edit`);
  };
  // Objectif : « Semi en 1h45 » avec une course, « Progresser sur semi (1h45) » sinon
  const goalName = GOAL_LABEL[Number(user.distance)] ?? "Semi";   // même valeur par défaut que le plan
  const objective = user.courseDate
    ? `${goalName}${user.targetTime ? ` en ${formatTime(user.targetTime)}` : ""}`
    : `Progresser sur ${goalName === "Semi" || goalName === "Marathon" ? goalName.toLowerCase() : goalName}${user.targetTime ? ` (${formatTime(user.targetTime)})` : ""}`;
  // Course passée : le plan continue (récupération puis blocs d'amélioration), on propose un nouvel objectif
  const racePassed = !!user.courseDate && user.courseDate < toLocalISO(new Date());

  // Résumé de l'objectif : compact, lisible sur mobile (affiché par TrainingApp sous le calendrier)
  const goalCard = (
      <section className="goalCard">
        <div className="goalCardHeader">
          <p className="goalCardLabel">{racePassed ? "Course terminée" : "Mon objectif"}</p>
          {imEditor && <button type="button" className="goalCardEdit" onClick={handleEditPreferences}>Modifier</button>}
        </div>
        <p className="goalCardTitle">{objective}{racePassed && " ✓"}</p>
        {user.courseDate && <p className="goalCardDate">{formatLongDate(user.courseDate)} · {timeUntil(user.courseDate)}</p>}
        {racePassed && (
          <div className="goalCardNext">
            <p>Bravo ! Ton plan continue avec de la récupération, puis des blocs pour progresser.</p>
            {imEditor && <button type="button" className="btnPrimary" onClick={handleEditPreferences}>Choisir une nouvelle course</button>}
          </div>
        )}
        <div className="goalCardStats">
          <div>
            <p className="goalStatLabel">VMA estimé</p>
            <p className="goalStatValue">{user.vmaDirect ? `${String(user.vmaDirect).replace(".", ",")} km/h` : "—"}</p>
          </div>
          <div>
            <p className="goalStatLabel">Niveau estimé</p>
            <p className="goalStatValue">{LEVEL_LABEL[user.level ?? 0] ?? "—"}</p>
          </div>
          <div>
            <p className="goalStatLabel">Semaine</p>
            <p className="goalStatValue">{user.sessionsPerWeek ?? "—"} séances</p>
            {user.longRunDay && <p className="goalStatSub">sortie longue le {user.longRunDay}</p>}
          </div>
        </div>
      </section>
  );

  return (
    <>
      {/* Plan d'entraînement et calendrier, avec la carte objectif sous le calendrier */}
      {/* Après un test VMA : on recharge le profil (dates et jours calculés par le backend, nouvelles allures)
          et l'utilisateur partagé (pour que la page des préférences affiche la nouvelle VMA) */}
      <TrainingApp user={user} goalCard={goalCard} onUserUpdated={() => { fetchUser(); authenticateUser(); }} />
    </>
  );
}

export default ProfilPage;
