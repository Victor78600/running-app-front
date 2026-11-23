// Page d'inscription (/signup) : formulaire en plusieurs étapes qui défilent horizontalement.
// Étape 1 : création du compte. Étapes suivantes : profil et préférences d'entraînement,
// enregistrés à la fin (handleSubmitFinalStep).
// Parcours « course » : 1 compte, 2 naissance, 3 objectif, 4 distance, 5 temps visé, 6 date de course,
//                       7 séances/semaine, 8 jours disponibles, 9 jour de sortie longue, 10 terminé.
// Parcours « améliorer » : 1, 2, 3, 4 temps/VMA/demi-Cooper, 5 séances, 6 jours, 7 sortie longue, 8 terminé.
import { useRef, useState } from "react";
import myApi from "../service/Service";
import axios from "axios";
import { Link } from "react-router-dom";
import "./SignupPage.css";
import { checkCourseDate, getMinCourseDate, toLocalISO } from "../utils/trainingDates";
import { levelFromVma, vmaFromTargetTime } from "../utils/vma";

// Objectif choisi à l'étape 3 : préparer une course ou s'améliorer
type Goal = "course" | "improve" | null;

function SignupPage() {
  // Aujourd'hui et dans un an (bornes des champs date), en date locale AAAA-MM-JJ.
  // Calculées à chaque affichage et non au chargement du fichier, pour rester justes après minuit.
  const now = new Date();
  const today = toLocalISO(now);
  const endDate = toLocalISO(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));

  // Champs lus à l'envoi de l'étape (non contrôlés par React)
  const firstnameInput = useRef<HTMLInputElement>(null);
  const lastnameInput = useRef<HTMLInputElement>(null);
  const usernameInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const birthdayInput = useRef<HTMLInputElement>(null);
  // const courseInput = useRef<HTMLButtonElement>(null);
  // const { user, setUser } = useAuth();
  // Réponses de l'utilisateur, mémorisées d'une étape à l'autre
  const [error, setError] = useState("");
  const [goal, setGoal] = useState<Goal>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [level] = useState<number | null>(null); // fixé uniquement par l'ancienne étape « niveau », désactivée
  const [birthday, setBirthday] = useState<string>("");
  const [targetTime, setTargetTime] = useState<string>("");
  const [courseDate, setCourseDate] = useState<string>("");
  const [beginningDate] = useState<string>(today);
  const [sessionsPerWeek, setSessionsPerWeek] = useState<number | null>(null);
  const [availableDays, setAvailableDays] = useState<string[]>([]);
  const [longRunDay, setLongRunDay] = useState<string>("");
  const [vmaDirect, setVmaDirect] = useState<number | null>(null);
  const [demiCooperDistance, setDemiCooperDistance] = useState<number | null>(null);
  const [step, setStep] = useState(1); // étape affichée (1 = création du compte)
  const [userId, setUserId] = useState<string | null>(null); // id du compte créé à l'étape 1, pour enregistrer la suite

  // Affiche un message d'erreur pendant 3 secondes
  function showError(message: string) {
    setError(message);
    setTimeout(() => setError(""), 3000);
  }

  // Étape 1 : crée le compte (le token reçu connecte l'utilisateur) puis passe à l'étape 2
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const firstname = firstnameInput.current!.value;
    const lastname = lastnameInput.current!.value;
    const username = usernameInput.current!.value;
    const password = passwordInput.current!.value;
    try {
      const { token, userId: id } = await myApi.signup({ firstname, lastname, username, password }) as { token: string; userId: string };
      localStorage.setItem("authToken", token);
      setUserId(id);
      setStep(2);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        showError(err.response?.data?.message ?? "Erreur lors de l'inscription");
      }
    }
  }

  // Étape 2 : date de naissance obligatoire
  async function handleSubmitStepTwo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const birthdayValue = birthdayInput.current?.value ?? "";
    const errorElement = document.querySelector<HTMLElement>(".birthdate-error.ra-hide");
    if (!birthdayValue) {
      showError("Veuillez saisir votre date de naissance");
      if (errorElement) {
        errorElement.style.display = "block";
      }
      return;
    } else {
      if (errorElement && errorElement.style.display === "block") {
        errorElement.style.display = "none";
      }
    }

    setBirthday(birthdayValue);
    setStep(3);
  }


  // Étapes intermédiaires : contrôle les réponses de l'étape en cours puis passe à la suivante.
  // index = numéro de l'étape envoyée.
  async function handleSubmitStep(event: React.FormEvent<HTMLFormElement>, index: number) {
    event.preventDefault();
    // Date de course trop proche (minimum de semaines de préparation selon la distance)
    if (goal === "course" && step >= 6) {
      const dateError = checkCourseDate(courseDate, distance);
      if (dateError) { showError(dateError); return; }
    }
    const errorDay = document.querySelector<HTMLElement>(".available-day.ra-hide");
    const errorVMA = document.querySelector<HTMLElement>(".vma-error.ra-hide");
    // console.log("availableDays :", availableDays[0] === null)
    // Étape « jours disponibles » : il faut au moins autant de jours que de séances par semaine
    if( !!sessionsPerWeek && ((index=== 8 && goal === "course") || (index === 6 && goal === "improve")) && availableDays.length < sessionsPerWeek){
      showError("Le nombre de sessions par semaine est inférieur au nombre de jours choisis");
      if (errorDay) {
        errorDay.style.display = "block";
      }
      return;
    } else {
      if (errorDay && errorDay.style.display === "block") {
        errorDay.style.display = "none";
      }
    }

    // Parcours « améliorer » : distance obligatoire (elle choisit le plan), puis au moins
    // un moyen d'estimer la VMA (meilleur temps sur cette distance, VMA, ou demi-Cooper)
    if(step === 4 && goal === "improve"){
      if (!distance) {
        showError("Choisis la distance sur laquelle tu veux progresser.");
        return;
      }
      if (!targetTime && !vmaDirect && !demiCooperDistance){
        if (errorVMA) {
          errorVMA.style.display = "block";
        }
        return;
      } else {
        if (errorVMA && errorVMA.style.display === "block") {
          errorVMA.style.display = "none";
        }
      }
    }

    try {
      setStep(index + 1);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        showError(err.response?.data?.message ?? "Erreur");
      }
    }
  }

  // Coche / décoche un jour disponible
  function toggleDay(day: string) {
    setAvailableDays((prevDays) =>
      prevDays.includes(day) ? prevDays.filter((item) => item !== day) : [...prevDays, day]
    );
  }

  // Bouton « prev » : revient à l'étape précédente
  async function handlePreviousStep(event: React.MouseEvent<HTMLButtonElement>, index: number) {
    event.preventDefault();
    try {
      setStep(index - 1);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        showError(err.response?.data?.message ?? "Erreur");
      }
    }
  }

  // Dernière étape (jour de sortie longue) : contrôles finaux, calcul de la VMA et du niveau,
  // puis enregistrement de toutes les réponses (PUT /users/:id)
  async function handleSubmitFinalStep(event: React.FormEvent<HTMLFormElement>, index: number) {
    const errorElement = document.querySelector<HTMLElement>(".long-run-day-error.ra-hide");
    event.preventDefault();
    if (goal === "course" && step >= 6) {
      const dateError = checkCourseDate(courseDate, distance);
      if (dateError) { showError(dateError); return; }
    }
    // Le jour de sortie longue doit faire partie des jours disponibles
    if(!availableDays.includes(longRunDay)){
      showError("Le jour choisi pour le run long ne fait pas partie des jours souhaités pour courir");
      if (errorElement) {
        errorElement.style.display = "block";
      }
      return;
    } else {
      if (errorElement && errorElement.style.display === "block") {
        errorElement.style.display = "none";
      }
    }

    if (!userId) {
      showError("Impossible de sauvegarder les informations utilisateur.");
      return;
    }

    // 1. VMA : saisie directe, sinon test demi-Cooper, sinon estimée depuis le temps.
    //    Variable locale : modifier l'état vmaDirect ne serait pris en compte qu'au prochain rendu.
    let finalVma = vmaDirect;
    if (finalVma === null) {
      if (demiCooperDistance !== null) {
        // Demi-Cooper : km parcourus en 6 min × 10 = VMA en km/h (ex : 1,5 km → 15 km/h)
        finalVma = demiCooperDistance * 10;
      } else if (distance !== null && targetTime) {
        finalVma = vmaFromTargetTime(distance, targetTime);
      }
    }

    // 2. Niveau : déduit de la VMA (sauf s'il a été choisi par l'utilisateur)
    const finalLevel = level ?? (finalVma ? levelFromVma(finalVma) : 1);

    // Enregistre toutes les réponses puis affiche l'écran « Inscription terminée »
    try {
      await myApi.put(`/users/${userId}`, {
        birthday,
        course: goal,
        distance,
        level: finalLevel,
        targetTime,
        courseDate,
        beginningDate,
        sessionsPerWeek,
        availableDays,
        longRunDay,
        vmaDirect: finalVma,
        demiCooperDistance,
      });
      setStep(index + 1);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        showError(err.response?.data?.message ?? "Erreur lors de la sauvegarde des informations");
      }
    }
  }

  // À partir de l'étape 5, les numéros d'étape diffèrent selon le parcours :
  // ces booléens indiquent quand afficher chaque étape commune aux deux parcours.
  const showSessionStep =
    (goal === "course" && step >= 7 && step <= 11) ||
    (goal === "improve" && step >= 5 && step <= 11);

  const showAvailableDaysStep =
    (goal === "course" && step >= 8 && step <= 11) ||
    (goal === "improve" && step >= 6 && step <= 11);

  const showLongRunDay =
    (goal === "course" && step >= 9 && step <= 11) ||
    (goal === "improve" && step >= 7 && step <= 11);

  const showFinalStep =
    (goal === "course" && step >= 10 ) ||
    (goal === "improve" && step >= 8);

  return (
    <div className="form-wrapper">
      {/* Bouton retour, à partir de l'étape 3 */}
      {step > 2 && step <= 11 && (
        <button className="previous-step" onClick={(event) => handlePreviousStep(event, step)}>
          <p>prev</p>
        </button>
      )}
      {/* Bande qui glisse vers la gauche d'un écran par étape (styles dans SignupPage.css) */}
      <div className="form-slider" style={{ transform: `translateX(-${(step - 1) * 100}%)` }}>
        {/* Étape 1 : création du compte */}
        {step >= 1 && step <= 11 && (
          <form className="form-step step-one" onSubmit={handleSubmit}>
            <div className="form-input">
              <label htmlFor="firstname">Firstname </label>
              <input type="text" ref={firstnameInput} id="firstname" autoComplete="off" />
            </div>
            <div className="form-input">
              <label htmlFor="lastname">Lastname </label>
              <input type="text" ref={lastnameInput} id="lastname" autoComplete="off" />
            </div>
            <div className="form-input">
              <label htmlFor="username">Username </label>
              <input type="text" ref={usernameInput} id="username" autoComplete="off" />
            </div>
            <div className="form-input">
              <label htmlFor="password">Password </label>
              <input type="password" ref={passwordInput} id="password" />
            </div>
            <button className="form-input">Signup</button>
          </form>
        )}

        {/* Étape 2 : date de naissance */}
        {step >= 2 && step <= 11 && (
          <form className="form-step step-two" onSubmit={handleSubmitStepTwo}>
            <div className="form-input">
              <h3>Quel est ta date de naissance ?</h3>
              <input
                type="date"
                id="birthday"
                ref={birthdayInput}
                name="trip-start"
                min="1900-01-01"
                max={today}
              />
            </div>
            <p className="birthdate-error ra-hide">Veuillez saisir votre date de naissance</p>
            <button className="form-input">Etape suivante</button>
          </form>
        )}

        {/* Étape 3 : objectif (course ou amélioration) */}
        {step >= 3 && step <= 11 && (
          <form className="form-step step-three" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h3>Quel est ton objectif ?</h3>
            <button
              className={`form-input ${goal === "course" ? "selected" : ""}`}
              onClick={() => setGoal("course")}
            >
              Course de prévue
            </button>
            <button
              className={`form-input ${goal === "improve" ? "selected" : ""}`}
              onClick={() => setGoal("improve")}
            >
              S'améliorer en course à pied
            </button>
          </form>
        )}

        {/* Étape 4 « course » : distance */}
        {step >= 4 && step <= 11 && goal === "course" && (
          <form className="form-step step-four" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h3>Quelle distance de course prévois-tu ?</h3>
            <button className="form-input" onClick={() => setDistance(5)}>
              5K
            </button>
            <button className="form-input" onClick={() => setDistance(10)}>
              10K
            </button>
            <button className="form-input" onClick={() => setDistance(21)}>
              21K
            </button>
            <button className="form-input" onClick={() => setDistance(42)}>
              42K
            </button>
          </form>
        )}

        {/* Ancienne étape 4 « améliorer » (choix du niveau), désactivée : le niveau est déduit de la VMA */}
        {/* {step >= 4 && step <= 11 && goal === "improve" && (
          <form className="form-step step-four" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h3>Quel est ton niveau de course ?</h3>
            <button className="form-input" onClick={() => setLevel(1)}>
              Débutant
            </button>
            <button className="form-input" onClick={() => setLevel(2)}>
              Intermédiaire
            </button>
            <button className="form-input" onClick={() => setLevel(3)}>
              Avancé
            </button>
          </form>
        )} */}

                {/* Étape 4 « améliorer » : meilleur temps récent, VMA connue, ou test demi-Cooper */}
                {step >= 4 && step <= 11 && goal === "improve" && (
          <form className="form-step step-five" onSubmit={(event) => handleSubmitStep(event, step)}>
            <div>
              <h2>
                Sur quelle distance veux-tu progresser ?
              </h2>
              <div>
                <input type="radio" id="distance-5k" name="scales" onClick={() => setDistance(5)}/>
                <label htmlFor="distance-5k">5K</label>
              </div>
              <div>
                <input type="radio" id="distance-10k" name="scales" onClick={() => setDistance(10)}/>
                <label htmlFor="distance-10k">10K</label>
              </div>
              <div>
                <input type="radio" id="distance-21k" name="scales" onClick={() => setDistance(21)}/>
                <label htmlFor="distance-21k">21K</label>
              </div>
              <div>
                <input type="radio" id="distance-42k" name="scales" onClick={() => setDistance(42)}/>
                <label htmlFor="distance-42k">42K</label>
              </div>
            </div>
            <h3>Pour estimer ta VMA, 3 options s'offrent à toi</h3>
            <div>
              <label htmlFor="appt">Ton meilleur temps de ces derniers mois sur cette distance</label>
              <input
              type="time"
              id="appt"
              name="appt"
              min="00:10"
              max="10:00"
              value={targetTime}
              onChange={(event) => setTargetTime(event.target.value)}
            />
            </div>
            <div>
              <label htmlFor="vma-direct">Si tu connais ta VMA, tu peux la remplir directement ici</label>
              <input
                type="number"
                id="vma-direct"
                name="distance"
                min="0"
                max="400"
                value={vmaDirect ?? ""}
                onChange={(event) => setVmaDirect(event.target.value ? Number(event.target.value) : null)}
              />
            </div>
            <div>
              <h2>Sinon tu peux faire le test VMA "demi-Cooper"</h2>
              <p>
                Le test du demi-Cooper consiste à parcourir la plus grande distance possible sur une durée de 6 minutes, à vitesse constante.
              </p>
              <label htmlFor="demi-cooper">Quelle est la distance totale parcourue en km en 6 minutes?</label>
              <input
                type="number"
                id="demi-cooper"
                name="distance"
                min="0"
                max="4"
                step="0.1"
                value={demiCooperDistance ?? ""}
                onChange={(event) => setDemiCooperDistance(event.target.value ? Number(event.target.value) : null)}
              />
            </div>
            <p className="vma-error ra-hide">Il faut remplir au moins une des trois possibilité</p>
            <button className="form-input">Etape suivante</button>
          </form>
        )}

        {/* Étape 5 « course » : temps visé */}
        {step >= 5 && step <= 11 && goal === "course" && (
          <form className="form-step step-five" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h3>Quelle est ton objectif de temps pour cette distance ?</h3>
            <input
              type="time"
              id="appt"
              name="appt"
              min="00:10"
              max="10:00"
              value={targetTime}
              onChange={(event) => setTargetTime(event.target.value)}
              required
            />
            <button className="form-input">Etape suivante</button>
          </form>
        )}

        {/* Étape 6 « course » : date de la course (pas avant le minimum de préparation) */}
        {step >= 6 && step <= 11 && goal === "course" && (
          <form className="form-step step-six" onSubmit={(event) => handleSubmitStep(event, step)}>
            <label htmlFor="courseDate">Quelle est la date de ta course ?</label>
            <input
              type="date"
              id="courseDate"
              name="course date"
              value={courseDate}
              onChange={(event) => setCourseDate(event.target.value)}
              min={getMinCourseDate(distance)}
              max={endDate}
              required
            />
            <button className="form-input">Etape suivante</button>
          </form>
        )}

        {/* Nombre de séances par semaine */}
        {showSessionStep && (
          <form className="form-step step-seven" onSubmit={(event) => handleSubmitStep(event, step)}>
            <label htmlFor="sessions">Combien de séances souhaites tu réaliser par semaine ?</label>
            <button className="form-input" onClick={() => setSessionsPerWeek(2)}>
              2
            </button>
            <button className="form-input" onClick={() => setSessionsPerWeek(3)}>
              3
            </button>
            <button className="form-input" onClick={() => setSessionsPerWeek(4)}>
              4
            </button>
            <button className="form-input" onClick={() => setSessionsPerWeek(5)}>
              5
            </button>
            <button className="form-input" onClick={() => setSessionsPerWeek(6)}>
              6
            </button>
          </form>
        )}

        {/* Jours où l'utilisateur peut courir */}
        {showAvailableDaysStep && (
          <form className="form-step step-height" onSubmit={(event) => handleSubmitStep(event, step)}>
            <label>Les jours ou tu souhaites courir ?</label>
            <div>
              <input
                type="checkbox"
                id="lundi"
                name="lundi"
                checked={availableDays.includes("lundi")}
                onChange={() => toggleDay("lundi")}
              />
              <label htmlFor="lundi">Lundi</label>
            </div>
            <div>
              <input
                type="checkbox"
                id="mardi"
                name="mardi"
                checked={availableDays.includes("mardi")}
                onChange={() => toggleDay("mardi")}
              />
              <label htmlFor="mardi">Mardi</label>
            </div>
            <div>
              <input
                type="checkbox"
                id="mercredi"
                name="mercredi"
                checked={availableDays.includes("mercredi")}
                onChange={() => toggleDay("mercredi")}
              />
              <label htmlFor="mercredi">Mercredi</label>
            </div>
            <div>
              <input
                type="checkbox"
                id="jeudi"
                name="jeudi"
                checked={availableDays.includes("jeudi")}
                onChange={() => toggleDay("jeudi")}
              />
              <label htmlFor="jeudi">Jeudi</label>
            </div>
            <div>
              <input
                type="checkbox"
                id="vendredi"
                name="vendredi"
                checked={availableDays.includes("vendredi")}
                onChange={() => toggleDay("vendredi")}
              />
              <label htmlFor="vendredi">Vendredi</label>
            </div>
            <div>
              <input
                type="checkbox"
                id="samedi"
                name="samedi"
                checked={availableDays.includes("samedi")}
                onChange={() => toggleDay("samedi")}
              />
              <label htmlFor="samedi">Samedi</label>
            </div>
            <div>
              <input
                type="checkbox"
                id="dimanche"
                name="dimanche"
                checked={availableDays.includes("dimanche")}
                onChange={() => toggleDay("dimanche")}
              />
              <label htmlFor="dimanche">Dimanche</label>
            </div>
            <p className="available-day ra-hide">Le nombre de sessions par semaine est inférieur au nombre de jours choisis</p>
            <button className="form-input">Etape suivante</button>
          </form>
        )}

        {/* Jour de la sortie longue (dernière étape : enregistre tout) */}
        {showLongRunDay && (
          <form className="form-step step-nine" onSubmit={(event) => handleSubmitFinalStep(event, step)}>
            <label>As tu une préférence de jour pour un run long</label>
            <button className="form-input" onClick={() => setLongRunDay("lundi")}>
              Lundi
            </button>
            <button className="form-input" onClick={() => setLongRunDay("mardi")}>
              Mardi
            </button>
            <button className="form-input" onClick={() => setLongRunDay("mercredi")}>
              Mercredi
            </button>
            <button className="form-input" onClick={() => setLongRunDay("jeudi")}>
              Jeudi
            </button>
            <button className="form-input" onClick={() => setLongRunDay("vendredi")}>
              Vendredi
            </button>
            <button className="form-input" onClick={() => setLongRunDay("samedi")}>
              Samedi
            </button>
            <button className="form-input" onClick={() => setLongRunDay("dimanche")}>
              Dimanche
            </button>
            <p className="long-run-day-error ra-hide">Le jour choisi pour le run long ne fait pas partie des jours souhaités pour courir</p>
          </form>
        )}

        {/* Écran de fin */}
        {showFinalStep && (
          <div className="form-step step-success">
            <h3>Inscription terminée !</h3>
            <p>Vos informations ont bien été enregistrées en base de données.</p>
            <Link to="/login">Connectez-vous</Link>
          </div>
        )}
      </div>
      {/* Message d'erreur commun à toutes les étapes (hors de la bande qui défile, donc toujours visible) */}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export default SignupPage;
