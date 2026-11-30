// Page « Edit preferences » (/:id/edit) : modifier son objectif et ses préférences d'entraînement,
// ou supprimer son compte. Les champs sont pré-remplis avec les valeurs actuelles.
import { useRef, FormEvent, useState, useEffect } from "react";
import axios from "axios";
// import { useAuth } from "../context/AuthContext.jsx";
import myApi, { User } from "./../service/Service.ts";
import { useNavigate, useParams, Navigate } from "react-router-dom";
import { useAuth } from "./../context/AuthContext";
import { checkCourseDate } from "../utils/trainingDates";
import DurationInput from "../components/DurationInput";
import CourseDateHint from "../components/CourseDateHint";
import { checkTargetTime, levelFromVma, targetTimeFromVma, vmaFromDemiCooper, vmaFromTargetTime } from "../utils/vma";

// Choix proposés sous forme de pastilles
const DISTANCES = [{ value: 5, label: "5 km" }, { value: 10, label: "10 km" }, { value: 21, label: "Semi" }, { value: 42, label: "Marathon" }];
const WEEK = [["lundi", "Lun"], ["mardi", "Mar"], ["mercredi", "Mer"], ["jeudi", "Jeu"], ["vendredi", "Ven"], ["samedi", "Sam"], ["dimanche", "Dim"]];

function EditPreferences() {
  const { user, setUser } = useAuth();
  // Champs texte lus seulement à l'envoi (useRef) ; boutons et cases à cocher suivis en direct (useState)
  const [distanceInput, setDistance] = useState<number | null>(() => user?.distance ?? null);
  const levelInput = useRef<HTMLSelectElement>(null);
  const [targetTimeValue, setTargetTimeValue] = useState(() => user?.targetTime ?? "");
  const [courseDateValue, setCourseDateValue] = useState(() => user?.courseDate ?? "");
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
    let targetTime = targetTimeValue;
    const courseDate = courseDateValue;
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
    let vmaDirect = (vmaDirectInput.current?.value || "").replace(",", ".");   // « 14,1 » accepté
    const vmaEditedByHand = vmaDirect !== String(user?.vmaDirect ?? "");
    const timeEditedByHand = targetTime !== (user?.targetTime ?? "");
    const distanceChanged = Number(distance) !== Number(user?.distance);
    // Temps modifié à la main : il doit rester atteignable pour la distance
    // (si seule la distance change, le temps est recalculé à partir de la VMA, étape 3)
    if (targetTime && timeEditedByHand) {
      const timeError = checkTargetTime(Number(distance), targetTime);
      if (timeError) { setError(timeError); return; }
    }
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
      const vma = vmaFromDemiCooper(Number(demiCooperDistance));
      if (vma) vmaDirect = String(vma);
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
      // Refus du serveur (ex : valeur hors limites) : on affiche son message au lieu de ne rien faire
      setError(axios.isAxiosError(error) && error.response?.data?.message ? error.response.data.message : "Erreur lors de l'enregistrement.");
    }
  }

  //delete user button
  // Supprime le compte, déconnecte l'utilisateur et revient à l'accueil
  const handleDelete = async () => {
    // Suppression définitive : on demande confirmation (un clic par erreur effaçait tout)
    if (!window.confirm("Supprimer définitivement ton compte et ton plan d'entraînement ? Cette action est irréversible.")) {
      return;
    }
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
    <main className="page">
      <button type="button" className="textLink backLink" onClick={() => navigate(-1)}>← Retour</button>
      <h1 className="pageTitle">Mes préférences</h1>
      <p className="pageSubtitle">Le plan, les allures et le niveau sont recalculés à l'enregistrement.</p>
      {isMe && (
        <>
          <form onSubmit={handleUpdateProfile}>
            <h2 className="sectionTitle">Objectif</h2>
            <div className="field">
              <span className="fieldLabel">Distance</span>
              <div className="chips">
                {DISTANCES.map((d) => (
                  <button key={d.value} type="button" aria-pressed={distanceInput === d.value}
                    className={`chip ${distanceInput === d.value ? "selected" : ""}`} onClick={() => setDistance(d.value)}>
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="targetTime" className="fieldLabel">Temps visé</label>
              <DurationInput id="targetTime" value={targetTimeValue} onChange={setTargetTimeValue} />
            </div>
            <div className="field">
              <label htmlFor="courseDate" className="fieldLabel">Date de la course (vide si pas de course prévue)</label>
              <input type="date" id="courseDate" className="textInput" value={courseDateValue} onChange={(event) => setCourseDateValue(event.target.value)} />
              <CourseDateHint courseDate={courseDateValue} distance={distanceInput} />
            </div>

            <h2 className="sectionTitle">Ma semaine</h2>
            <div className="field">
              <label htmlFor="sessionsPerWeek" className="fieldLabel">Séances par semaine</label>
              <select id="sessionsPerWeek" className="textInput" defaultValue={user?.sessionsPerWeek ?? ""} ref={sessionsPerWeekInput}>
                <option value="">—</option>
                {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="field">
              <span className="fieldLabel">Jours où je peux courir</span>
              <div className="chips">
                {WEEK.map(([day, label]) => (
                  <button key={day} type="button" aria-pressed={availableDaysInput.includes(day)}
                    className={`chip ${availableDaysInput.includes(day) ? "selected" : ""}`} onClick={() => toggleDay(day)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="fieldLabel">Jour de la sortie longue</span>
              <div className="chips">
                {WEEK.map(([day, label]) => (
                  <button key={day} type="button" aria-pressed={longRunDayInput === day}
                    className={`chip ${longRunDayInput === day ? "selected" : ""}`} onClick={() => setLongRunDay(day)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <h2 className="sectionTitle">Ma forme</h2>
            <div className="field">
              <label htmlFor="vmaDirect" className="fieldLabel">VMA (km/h)</label>
              <input type="text" inputMode="decimal" id="vmaDirect" className="textInput" defaultValue={user?.vmaDirect} ref={vmaDirectInput} />
            </div>
            <div className="field">
              <label htmlFor="demiCooperDistance" className="fieldLabel">Test demi-Cooper : km parcourus en 6 min</label>
              <input type="text" inputMode="decimal" id="demiCooperDistance" className="textInput" defaultValue={user?.demiCooperDistance} ref={demiCooperDistanceInput} />
            </div>
            <div className="field">
              <label htmlFor="level" className="fieldLabel">Niveau (recalculé si la VMA change)</label>
              <select id="level" className="textInput" defaultValue={user?.level ?? ""} ref={levelInput}>
                <option value="">—</option>
                <option value="1">Débutant</option>
                <option value="2">Intermédiaire</option>
                <option value="3">Avancé</option>
              </select>
            </div>

            <button type="submit" className="btnPrimary">Enregistrer</button>
            {error && <p className="formError" role="alert">{error}</p>}
          </form>

          {/* Zone séparée : suppression du compte (avec confirmation) */}
          <section className="dangerZone">
            <h2 className="sectionTitle">Compte</h2>
            <button type="button" className="btnDanger" onClick={handleDelete}>Supprimer mon compte</button>
          </section>
        </>
      )}
    </main>
  );
}

export default EditPreferences;
