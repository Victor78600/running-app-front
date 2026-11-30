// Page d'inscription (/signup) : formulaire en plusieurs étapes qui défilent horizontalement.
// Étape 1 : création du compte. Étapes suivantes : profil et préférences d'entraînement,
// enregistrés à la fin (handleSubmitFinalStep).
// Parcours « course » : 1 compte, 2 naissance, 3 objectif, 4 distance, 5 temps visé, 6 date de course,
//                       7 séances/semaine, 8 jours disponibles, 9 jour de sortie longue, 10 terminé.
// Parcours « améliorer » : 1, 2, 3, 4 temps/VMA/demi-Cooper, 5 séances, 6 jours, 7 sortie longue, 8 terminé.
import { useRef, useState } from "react";
import myApi from "../service/Service";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import "./SignupPage.css";
import { checkCourseDate, getMinCourseDate, toLocalISO } from "../utils/trainingDates";
import { checkTargetTime, levelFromVma, vmaFromDemiCooper, vmaFromTargetTime } from "../utils/vma";
import DurationInput from "../components/DurationInput";
import CourseDateHint from "../components/CourseDateHint";

// Objectif choisi à l'étape 3 : préparer une course ou s'améliorer
type Goal = "course" | "improve" | null;

// Choix proposés sous forme de boutons / pastilles
const DISTANCES = [{ value: 5, label: "5 km" }, { value: 10, label: "10 km" }, { value: 21, label: "Semi-marathon" }, { value: 42, label: "Marathon" }];
const WEEK = [["lundi", "Lun"], ["mardi", "Mar"], ["mercredi", "Mer"], ["jeudi", "Jeu"], ["vendredi", "Ven"], ["samedi", "Sam"], ["dimanche", "Dim"]];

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
  const { authenticateUser } = useAuth();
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
  const errorTimer = useRef<number | undefined>(undefined);
  function showError(message: string) {
    setError(message);
    window.clearTimeout(errorTimer.current);                 // une nouvelle erreur remplace la précédente
    errorTimer.current = window.setTimeout(() => setError(""), 4000);
  }
  // Change d'étape et efface l'erreur affichée
  function goTo(nextStep: number) {
    window.clearTimeout(errorTimer.current);
    setError("");
    setStep(nextStep);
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
      goTo(2);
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
    if (!birthdayValue) {
      showError("Saisis ta date de naissance.");
      return;
    }

    setBirthday(birthdayValue);
    goTo(3);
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
    // Étape « jours disponibles » : il faut au moins autant de jours que de séances par semaine
    if( !!sessionsPerWeek && ((index=== 8 && goal === "course") || (index === 6 && goal === "improve")) && availableDays.length < sessionsPerWeek){
      showError("Choisis au moins autant de jours que de séances par semaine.");
      return;
    }

    // Parcours « améliorer » : distance obligatoire (elle choisit le plan), puis au moins
    // un moyen d'estimer la VMA (meilleur temps sur cette distance, VMA, ou demi-Cooper)
    // Parcours « course » : objectif de temps obligatoire (étape 5)
    if (step === 5 && goal === "course" && !targetTime) {
      showError("Indique ton objectif de temps.");
      return;
    }
    if(step === 4 && goal === "improve"){
      if (!distance) {
        showError("Choisis la distance sur laquelle tu veux progresser.");
        return;
      }
      if (!targetTime && !vmaDirect && !demiCooperDistance){
        showError("Remplis au moins une des trois options pour estimer ta VMA.");
        return;
      }
    }
    // Temps saisi (objectif ou meilleur temps) : il doit rester atteignable pour la distance
    if (((step === 5 && goal === "course") || (step === 4 && goal === "improve")) && targetTime && distance) {
      const timeError = checkTargetTime(distance, targetTime);
      if (timeError) { showError(timeError); return; }
    }

    goTo(index + 1);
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
    goTo(index - 1);
  }

  // Dernière étape (jour de sortie longue) : contrôles finaux, calcul de la VMA et du niveau,
  // puis enregistrement de toutes les réponses (PUT /users/:id)
  async function handleSubmitFinalStep(event: React.FormEvent<HTMLFormElement>, index: number) {
    event.preventDefault();
    if (goal === "course" && step >= 6) {
      const dateError = checkCourseDate(courseDate, distance);
      if (dateError) { showError(dateError); return; }
    }
    // Le jour de sortie longue doit faire partie des jours disponibles
    if(!availableDays.includes(longRunDay)){
      showError("Ce jour ne fait pas partie des jours où tu peux courir.");
      return;
    }

    if (!userId) {
      showError("Impossible de sauvegarder les informations utilisateur.");
      return;
    }

    // 1. VMA : saisie directe, sinon test demi-Cooper, sinon estimée depuis le temps.
    //    Variable locale : modifier l'état vmaDirect ne serait pris en compte qu'au prochain rendu.
    let finalVma = vmaDirect;
    if (finalVma === null && demiCooperDistance !== null) {
      finalVma = vmaFromDemiCooper(demiCooperDistance); // test mesuré : prioritaire
    }
    if (finalVma === null && distance !== null && targetTime) {
      finalVma = vmaFromTargetTime(distance, targetTime);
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
      goTo(index + 1);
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

  // Nombre d'étapes du parcours choisi (inconnu tant que l'objectif n'est pas choisi)
  const totalSteps = goal === "course" ? 9 : goal === "improve" ? 7 : null;

  return (
    <main className="page">
      {/* En-tête : retour (à partir de l'étape 3) et progression */}
      {!showFinalStep && (
        <div className="signupHeader">
          {step > 2 ? (
            <button type="button" className="textLink backLink" onClick={(event) => handlePreviousStep(event, step)}>← Retour</button>
          ) : <span />}
          <span className="signupProgress">Étape {step}{totalSteps ? ` / ${totalSteps}` : ""}</span>
        </div>
      )}
      {/* Erreur de l'étape en cours : en haut, toujours visible */}
      {error && <p className="formError errorBanner" role="alert">{error}</p>}
      <div className="form-wrapper">
      {/* Bande qui glisse vers la gauche d'un écran par étape (styles dans SignupPage.css) */}
      <div className="form-slider" style={{ transform: `translateX(-${(step - 1) * 100}%)` }}>
        {/* Étape 1 : création du compte */}
        {step >= 1 && step <= 11 && (
          <form className="form-step" onSubmit={handleSubmit}>
            <h1 className="pageTitle">Crée ton compte</h1>
            <p className="pageSubtitle">Quelques questions et ton plan est prêt.</p>
            <div className="field">
              <label htmlFor="firstname" className="fieldLabel">Prénom</label>
              <input type="text" ref={firstnameInput} id="firstname" className="textInput" autoComplete="given-name" />
            </div>
            <div className="field">
              <label htmlFor="lastname" className="fieldLabel">Nom</label>
              <input type="text" ref={lastnameInput} id="lastname" className="textInput" autoComplete="family-name" />
            </div>
            <div className="field">
              <label htmlFor="username" className="fieldLabel">Nom d'utilisateur</label>
              <input type="text" ref={usernameInput} id="username" className="textInput" autoComplete="username" />
            </div>
            <div className="field">
              <label htmlFor="password" className="fieldLabel">Mot de passe (6 caractères min., avec une majuscule, une minuscule et un chiffre)</label>
              <input type="password" ref={passwordInput} id="password" className="textInput" autoComplete="new-password" />
            </div>
            <button type="submit" className="btnPrimary">Continuer</button>
          </form>
        )}
        {/* Étape 2 : date de naissance */}
        {step >= 2 && step <= 11 && (
          <form className="form-step" onSubmit={handleSubmitStepTwo}>
            <h1 className="pageTitle">Ta date de naissance</h1>
            <div className="field">
              <input type="date" id="birthday" className="textInput" ref={birthdayInput} min="1900-01-01" max={today} />
            </div>
            <button type="submit" className="btnPrimary">Continuer</button>
          </form>
        )}
        {/* Étape 3 : objectif — un choix fait passer à l'étape suivante */}
        {step >= 3 && step <= 11 && (
          <form className="form-step" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h1 className="pageTitle">Quel est ton objectif&nbsp;?</h1>
            <div className="optionList">
              <button type="submit" className={`optionButton ${goal === "course" ? "selected" : ""}`} onClick={() => setGoal("course")}>
                🏁 J'ai une course prévue
              </button>
              <button type="submit" className={`optionButton ${goal === "improve" ? "selected" : ""}`} onClick={() => setGoal("improve")}>
                📈 Je veux progresser
              </button>
            </div>
          </form>
        )}
        {/* Étape 4 « course » : distance */}
        {step >= 4 && step <= 11 && goal === "course" && (
          <form className="form-step" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h1 className="pageTitle">Quelle distance&nbsp;?</h1>
            <div className="optionList">
              {DISTANCES.map((d) => (
                <button key={d.value} type="submit" className={`optionButton ${distance === d.value ? "selected" : ""}`} onClick={() => setDistance(d.value)}>
                  {d.label}
                </button>
              ))}
            </div>
          </form>
        )}
        {/* Étape 4 « améliorer » : distance à travailler, puis meilleur temps récent, VMA connue ou test demi-Cooper */}
        {step >= 4 && step <= 11 && goal === "improve" && (
          <form className="form-step" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h1 className="pageTitle">Sur quelle distance veux-tu progresser&nbsp;?</h1>
            <div className="field">
              <div className="chips">
                {DISTANCES.map((d) => (
                  <button key={d.value} type="button" aria-pressed={distance === d.value}
                    className={`chip ${distance === d.value ? "selected" : ""}`} onClick={() => setDistance(d.value)}>
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <h2 className="sectionTitle">Pour estimer ta VMA (une des trois options)</h2>
            <div className="field">
              <label htmlFor="best-time" className="fieldLabel">Ton meilleur temps récent sur cette distance</label>
              <DurationInput id="best-time" value={targetTime} onChange={setTargetTime} />
            </div>
            <div className="field">
              <label htmlFor="vma-direct" className="fieldLabel">Ou ta VMA, si tu la connais (km/h)</label>
              <input type="number" id="vma-direct" className="textInput" min="0" max="30" step="0.1" inputMode="decimal"
                value={vmaDirect ?? ""} onChange={(event) => setVmaDirect(event.target.value ? Number(event.target.value) : null)} />
            </div>
            <div className="field">
              <label htmlFor="demi-cooper" className="fieldLabel">Ou le test demi-Cooper : km parcourus en 6 min, le plus loin possible à allure régulière</label>
              <input type="number" id="demi-cooper" className="textInput" min="0" max="4" step="0.01" inputMode="decimal"
                value={demiCooperDistance ?? ""} onChange={(event) => setDemiCooperDistance(event.target.value ? Number(event.target.value) : null)} />
            </div>
            <button type="submit" className="btnPrimary">Continuer</button>
          </form>
        )}
        {/* Étape 5 « course » : temps visé */}
        {step >= 5 && step <= 11 && goal === "course" && (
          <form className="form-step" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h1 className="pageTitle">Ton objectif de temps</h1>
            <div className="field">
              <DurationInput id="target-time" value={targetTime} onChange={setTargetTime} />
            </div>
            <button type="submit" className="btnPrimary">Continuer</button>
          </form>
        )}
        {/* Étape 6 « course » : date de la course (pas avant le minimum de préparation) */}
        {step >= 6 && step <= 11 && goal === "course" && (
          <form className="form-step" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h1 className="pageTitle">La date de ta course</h1>
            <div className="field">
              <input type="date" id="courseDate" className="textInput" value={courseDate} onChange={(event) => setCourseDate(event.target.value)}
                min={getMinCourseDate(distance)} max={endDate} required />
              <CourseDateHint courseDate={courseDate} distance={distance} />
            </div>
            <button type="submit" className="btnPrimary">Continuer</button>
          </form>
        )}
        {/* Nombre de séances par semaine — un choix fait passer à l'étape suivante */}
        {showSessionStep && (
          <form className="form-step" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h1 className="pageTitle">Combien de séances par semaine&nbsp;?</h1>
            <div className="chips">
              {[2, 3, 4, 5, 6].map((n) => (
                <button key={n} type="submit" className={`chip chipLarge ${sessionsPerWeek === n ? "selected" : ""}`} onClick={() => setSessionsPerWeek(n)}>
                  {n}
                </button>
              ))}
            </div>
          </form>
        )}
        {/* Jours où l'utilisateur peut courir */}
        {showAvailableDaysStep && (
          <form className="form-step" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h1 className="pageTitle">Quels jours peux-tu courir&nbsp;?</h1>
            <p className="pageSubtitle">Au moins autant de jours que de séances.</p>
            <div className="field">
              <div className="chips">
                {WEEK.map(([day, label]) => (
                  <button key={day} type="button" aria-pressed={availableDays.includes(day)}
                    className={`chip chipLarge ${availableDays.includes(day) ? "selected" : ""}`} onClick={() => toggleDay(day)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" className="btnPrimary">Continuer</button>
          </form>
        )}
        {/* Jour de la sortie longue (dernière étape : un choix enregistre tout) */}
        {showLongRunDay && (
          <form className="form-step" onSubmit={(event) => handleSubmitFinalStep(event, step)}>
            <h1 className="pageTitle">Quel jour pour la sortie longue&nbsp;?</h1>
            <p className="pageSubtitle">Parmi les jours où tu peux courir.</p>
            <div className="chips">
              {WEEK.map(([day, label]) => (
                <button key={day} type="submit" className={`chip chipLarge ${longRunDay === day ? "selected" : ""}`} onClick={() => setLongRunDay(day)}>
                  {label}
                </button>
              ))}
            </div>
          </form>
        )}
        {/* Écran de fin */}
        {showFinalStep && (
          <div className="form-step" style={{ textAlign: "center" }}>
            <p style={{ fontSize: 48, margin: 0 }}>🎉</p>
            <h1 className="pageTitle">Inscription terminée !</h1>
            <p className="pageSubtitle">Ton plan d'entraînement est prêt.</p>
            {/* Le token est déjà enregistré depuis l'étape 1 : on met à jour l'utilisateur connecté,
                la garde des pages visiteurs renvoie alors automatiquement vers le profil */}
            <button type="button" className="btnPrimary" onClick={() => authenticateUser()}>
              Voir mon plan
            </button>
          </div>
        )}
      </div>
      </div>
    </main>
  );
}

export default SignupPage;
