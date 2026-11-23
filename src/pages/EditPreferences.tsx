// Page « Edit preferences » (/:id/edit) : modifier son objectif et ses préférences d'entraînement,
// ou supprimer son compte. Les champs sont pré-remplis avec les valeurs actuelles.
import { useRef, FormEvent, useState, useEffect } from "react";
// import { useAuth } from "../context/AuthContext.jsx";
import myApi, { User } from "./../service/Service.ts";
import { useNavigate, useParams, Navigate } from "react-router-dom";
import { useAuth } from "./../context/AuthContext";
import { checkCourseDate } from "../utils/trainingDates";
import { levelFromVma, targetTimeFromVma, vmaFromTargetTime } from "../utils/vma";

function EditPreferences() {
  const { user, setUser } = useAuth();
  // Champs texte lus seulement à l'envoi (useRef) ; boutons et cases à cocher suivis en direct (useState)
  const [distanceInput, setDistance] = useState<number | null>(() => user?.distance ?? null);
  const levelInput = useRef<HTMLSelectElement>(null);
  const targetTimeInput = useRef<HTMLInputElement>(null);
  const courseDateInput = useRef<HTMLInputElement>(null);
  const sessionsPerWeekInput = useRef<HTMLSelectElement>(null);
  const [availableDaysInput, setAvailableDays] = useState<string[]>(
    () => user?.availableDays ?? [],
  );
  const [longRunDayInput, setLongRunDay] = useState<string | null>(() => user?.longRunDay ?? null);
  const vmaDirectInput = useRef<HTMLInputElement>(null);
  const demiCooperDistanceInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  // Recopie les valeurs de l'utilisateur dans le formulaire quand elles arrivent ou changent
  useEffect(() => {
    if (user?.availableDays) {
      setAvailableDays(user.availableDays);
    }
    setDistance(user?.distance ?? null);
    setLongRunDay(user?.longRunDay ?? null);
  }, [user?.availableDays, user?.distance, user?.longRunDay]);

  const { id } = useParams();
  const navigate = useNavigate();

  // Personne de connecté : retour à l'accueil
  if (!user) {
    return <Navigate to="/" replace />;
  }
  const isMe = id === user?._id; // on ne peut modifier que son propre profil
  //Update user button with picture
  // Envoi du formulaire : contrôles, recalcul de la VMA et du niveau, puis enregistrement
  async function handleUpdateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const distance = distanceInput ?? user?.distance;
    let level = levelInput.current?.value || "";
    let targetTime = targetTimeInput.current?.value || "";
    const courseDate = courseDateInput.current?.value || "";
    // On ne contrôle le minimum que si la date ou la distance change : à l'approche
    // de la course, la date enregistrée devient forcément « trop proche ».
    const dateChanged = courseDate !== (user?.courseDate ?? "") || Number(distance) !== Number(user?.distance);
    if (courseDate && dateChanged) {
      const dateError = checkCourseDate(courseDate, Number(distance));
      if (dateError) { setError(dateError); return; }
    }
    setError("");
    const sessionsPerWeek = sessionsPerWeekInput.current?.value || "";
    const availableDays = availableDaysInput;
    const longRunDay = longRunDayInput ?? user?.longRunDay ?? "";
    // Mêmes contrôles qu'à l'inscription
    if (Number(sessionsPerWeek) > availableDays.length) {
      setError("Choisis au moins autant de jours disponibles que de séances par semaine.");
      return;
    }
    if (longRunDay && !availableDays.includes(longRunDay)) {
      setError("Le jour de la sortie longue doit faire partie des jours où tu peux courir.");
      return;
    }
    let vmaDirect = vmaDirectInput.current?.value || "";
    const vmaEditedByHand = vmaDirect !== String(user?.vmaDirect ?? "");
    const timeEditedByHand = targetTime !== (user?.targetTime ?? "");
    const distanceChanged = Number(distance) !== Number(user?.distance);
    // 1. Temps objectif modifié : on recalcule la VMA (sauf si la VMA a aussi été modifiée à la main)
    if (targetTime && timeEditedByHand && !vmaEditedByHand) {
      const vma = vmaFromTargetTime(Number(distance), targetTime);
      if (vma) vmaDirect = String(vma);
    }
    // 2. Test demi-Cooper modifié : il prime sur le temps (c'est une mesure réelle), sauf VMA saisie à la main.
    // km parcourus en 6 min × 10 = VMA en km/h (ex : 1,5 km → 15 km/h), arrondie au dixième
    const demiCooperDistance = (demiCooperDistanceInput.current?.value || "").replace(",", ".");
    const demiCooperChanged = Number(demiCooperDistance) !== Number(user?.demiCooperDistance ?? 0);
    if (Number(demiCooperDistance) > 0 && demiCooperChanged && !vmaEditedByHand) {
      vmaDirect = String(Math.round(Number(demiCooperDistance) * 100) / 10);
    }
    // 3. VMA modifiée (à la main ou par le demi-Cooper) ou distance changée, temps non modifié :
    //    le temps objectif est recalculé à partir de la VMA
    const vmaChanged = !!vmaDirect && Number(vmaDirect) !== Number(user?.vmaDirect);
    if (vmaDirect && (vmaChanged || distanceChanged) && !timeEditedByHand) {
      const time = targetTimeFromVma(Number(distance), Number(vmaDirect));
      if (time) targetTime = time;
    }
    // 4. Chaque fois que la VMA change, le niveau suit.
    if (vmaChanged) {
      level = String(levelFromVma(Number(vmaDirect)));
    }

    // Enregistre en base puis met à jour l'utilisateur partagé (contexte) et revient au profil
    try {
      if (!user?._id) {
        throw new Error("User ID is  to update profile.");
      }

      const response = await myApi.put<User>(`/users/${user._id}`, {
        distance: distance ? Number(distance) : undefined,
        level: level ? Number(level) : undefined,
        targetTime,
        courseDate: courseDate || undefined, // ne plus effacer la date
        sessionsPerWeek: sessionsPerWeek ? Number(sessionsPerWeek) : undefined,
        availableDays: availableDays.length > 0 ? availableDays : undefined,
        longRunDay,
        vmaDirect: vmaDirect ? Number(vmaDirect) : undefined,
        demiCooperDistance: demiCooperDistance
          ? Number(demiCooperDistance)
          : undefined,
      });

      if (response.data) {
        setUser(response.data);
      }
      navigate(`/${user._id}`);
    } catch (error) {
      console.log(error);
    }
  }

  //delete user button
  // Supprime le compte, déconnecte l'utilisateur et revient à l'accueil
  const handleDelete = async () => {
    try {
      if (!user?._id) {
        throw new Error("User ID is  to delete profile.");
      }
      await myApi.delete(`/users/${user._id}`);
      setUser(null);
      localStorage.removeItem("authToken");
      navigate("/");
    } catch (error) {
      console.log(error);
    }
  };

  // Coche / décoche un jour disponible
  function toggleDay(day: string) {
    setAvailableDays((prevDays) =>
      prevDays.includes(day)
        ? prevDays.filter((item) => item !== day)
        : [...prevDays, day],
    );
  }

  return (
    <div>
      <h1>Edit preferences</h1>
      {isMe && (
        <div className="FormPages">
          <h2>Update your profile</h2>
          <form className="Form" onSubmit={handleUpdateProfile}>
            {/* Distance de course (5, 10, 21 ou 42 km) */}
            <div className="distance">
              <h3>Distance</h3>

              <button
                type="button"
                className={`form-input ${distanceInput === 5 ? "selected" : ""}`}
                onClick={() => setDistance(5)}
              >
                5K
              </button>
              <button
                type="button"
                className={`form-input ${distanceInput === 10 ? "selected" : ""}`}
                onClick={() => setDistance(10)}
              >
                10K
              </button>
              <button
                type="button"
                className={`form-input ${distanceInput === 21 ? "selected" : ""}`}
                onClick={() => setDistance(21)}
              >
                21K
              </button>
              <button
                type="button"
                className={`form-input ${distanceInput === 42 ? "selected" : ""}`}
                onClick={() => setDistance(42)}
              >
                42K
              </button>
            </div>
            {/* Niveau 1 à 3 (recalculé automatiquement si la VMA change) */}
            <div className="FormElement">
              <label htmlFor="level">Niveau</label>
              <select id="level" name="level" defaultValue={user?.level ?? ""} ref={levelInput}>
                <option value="">—</option>
                <option value="1">Débutant</option>
                <option value="2">Intermédiaire</option>
                <option value="3">Avancé</option>
              </select>
            </div>
            {/* Temps visé : s'il change, la VMA est recalculée */}
            <div className="FormElement">
              <label htmlFor="targetTime">TargetTime</label>

              <input
                type="time"
                id="targetTime"
                defaultValue={user?.targetTime}
                ref={targetTimeInput}
                name="targetTime"
              ></input>
            </div>
            {/* Date de course : contrôlée seulement si elle change (minimum de préparation) */}
            <div className="FormElement">
              <label htmlFor="courseDate">Date de la course</label>

              <input
                type="date"
                id="courseDate"
                defaultValue={user?.courseDate}
                ref={courseDateInput}
                name="courseDate"
              ></input>
            </div>
            {/* Jours où l'utilisateur peut courir */}
            <div className="FormElement">
              <label>availableDays</label>
              <div>
                <input
                  type="checkbox"
                  id="lundi"
                  name="lundi"
                  checked={availableDaysInput.includes("lundi")}
                  onChange={() => toggleDay("lundi")}
                />
                <label htmlFor="lundi">Lundi</label>
              </div>
              <div>
                <input
                  type="checkbox"
                  id="mardi"
                  name="mardi"
                  checked={availableDaysInput.includes("mardi")}
                  onChange={() => toggleDay("mardi")}
                />
                <label htmlFor="mardi">Mardi</label>
              </div>
              <div>
                <input
                  type="checkbox"
                  id="mercredi"
                  name="mercredi"
                  checked={availableDaysInput.includes("mercredi")}
                  onChange={() => toggleDay("mercredi")}
                />
                <label htmlFor="mercredi">Mercredi</label>
              </div>
              <div>
                <input
                  type="checkbox"
                  id="jeudi"
                  name="jeudi"
                  checked={availableDaysInput.includes("jeudi")}
                  onChange={() => toggleDay("jeudi")}
                />
                <label htmlFor="jeudi">Jeudi</label>
              </div>
              <div>
                <input
                  type="checkbox"
                  id="vendredi"
                  name="vendredi"
                  checked={availableDaysInput.includes("vendredi")}
                  onChange={() => toggleDay("vendredi")}
                />
                <label htmlFor="vendredi">Vendredi</label>
              </div>
              <div>
                <input
                  type="checkbox"
                  id="samedi"
                  name="samedi"
                  checked={availableDaysInput.includes("samedi")}
                  onChange={() => toggleDay("samedi")}
                />
                <label htmlFor="samedi">Samedi</label>
              </div>
              <div>
                <input
                  type="checkbox"
                  id="dimanche"
                  name="dimanche"
                  checked={availableDaysInput.includes("dimanche")}
                  onChange={() => toggleDay("dimanche")}
                />
                <label htmlFor="dimanche">Dimanche</label>
              </div>
            </div>
            {/* Nombre de séances par semaine */}
            <div className="FormElement">
              <label htmlFor="sessionsPerWeek">Séances par semaine</label>
              <select id="sessionsPerWeek" name="sessionsPerWeek" defaultValue={user?.sessionsPerWeek ?? ""} ref={sessionsPerWeekInput}>
                <option value="">—</option>
                {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            {/* Jour de la sortie longue */}
            <div className="FormElement">
              <label>LongRunDay</label>
              <button
                type="button"
                className={`form-input ${longRunDayInput === "lundi" ? "selected" : ""}`}
                onClick={() => setLongRunDay("lundi")}
              >
                Lundi
              </button>
              <button
                type="button"
                className={`form-input ${longRunDayInput === "mardi" ? "selected" : ""}`}
                onClick={() => setLongRunDay("mardi")}
              >
                Mardi
              </button>
              <button
                type="button"
                className={`form-input ${longRunDayInput === "mercredi" ? "selected" : ""}`}
                onClick={() => setLongRunDay("mercredi")}
              >
                Mercredi
              </button>
              <button
                type="button"
                className={`form-input ${longRunDayInput === "jeudi" ? "selected" : ""}`}
                onClick={() => setLongRunDay("jeudi")}
              >
                Jeudi
              </button>
              <button
                type="button"
                className={`form-input ${longRunDayInput === "vendredi" ? "selected" : ""}`}
                onClick={() => setLongRunDay("vendredi")}
              >
                Vendredi
              </button>
              <button
                type="button"
                className={`form-input ${longRunDayInput === "samedi" ? "selected" : ""}`}
                onClick={() => setLongRunDay("samedi")}
              >
                Samedi
              </button>
              <button
                type="button"
                className={`form-input ${longRunDayInput === "dimanche" ? "selected" : ""}`}
                onClick={() => setLongRunDay("dimanche")}
              >
                Dimanche
              </button>
            </div>
            {/* VMA en km/h (si modifiée à la main, elle n'est pas recalculée depuis le temps visé) */}
            <div className="FormElement">
              <label htmlFor="vmaDirect">VmaDirect</label>

              <input
                type="text"
                id="vmaDirect"
                defaultValue={user?.vmaDirect}
                ref={vmaDirectInput}
                name="vmaDirect"
              ></input>
            </div>
            {/* Distance du test demi-Cooper (enregistrée telle quelle) */}
            <div className="FormElement">
              <label htmlFor="demiCooperDistance">Test demi-Cooper : km parcourus en 6 min</label>

              <input
                type="text"
                id="demiCooperDistance"
                defaultValue={user?.demiCooperDistance}
                ref={demiCooperDistanceInput}
                name="demiCooperDistance"
              ></input>
            </div>
            {/* Message d'erreur et bouton d'enregistrement */}
            <div className="FormElement">
              {error && <p className="error" role="alert">{error}</p>}
              <button type="submit">Edit Profile</button>
            </div>
            {/* Suppression du compte */}
            <div className="FormElement">
              <button type="button" onClick={handleDelete}>
                Delete Profile
              </button>
            </div>
          </form>
          {/* Retour à la page précédente sans enregistrer */}
          <button
            id="BackButton"
            onClick={() => {
              navigate(-1);
            }}
          >
            Back
          </button>
        </div>
      )}
    </div>
  );
}

export default EditPreferences;
