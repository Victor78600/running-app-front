import { useRef, useState } from "react";
import myApi from "../service/Service";
import axios from "axios";
import "./Loginpage.css";
import { Link } from "react-router-dom";
import "./SignupPage.css";

const date = new Date();
const today = date.toISOString().split("T")[0];

date.setFullYear(date.getFullYear() + 1);
const endDate = date.toISOString().split("T")[0];

type Goal = "course" | "improve" | null;

function SignupPage() {
  const firstnameInput = useRef<HTMLInputElement>(null);
  const lastnameInput = useRef<HTMLInputElement>(null);
  const usernameInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const birthdayInput = useRef<HTMLInputElement>(null);
  // const courseInput = useRef<HTMLButtonElement>(null);
  // const { user, setUser } = useAuth();
  const [error, setError] = useState("");
  const [goal, setGoal] = useState<Goal>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  const [birthday, setBirthday] = useState<string>("");
  const [targetTime, setTargetTime] = useState<string>("");
  const [courseDate, setCourseDate] = useState<string>(today);
  const [sessionsPerWeek, setSessionsPerWeek] = useState<number | null>(null);
  const [availableDays, setAvailableDays] = useState<string[]>([]);
  const [longRunDay, setLongRunDay] = useState<string>("");
  let [vmaDirect, setVmaDirect] = useState<number | null>(null);
  const [demiCooperDistance, setDemiCooperDistance] = useState<number | null>(null);
  const [step, setStep] = useState(1);
  const [userId, setUserId] = useState<string | null>(null);

  function showError(message: string) {
    setError(message);
    setTimeout(() => setError(""), 3000);
  }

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


  async function handleSubmitStep(event: React.FormEvent<HTMLFormElement>, index: number) {
    event.preventDefault();
    const errorDay = document.querySelector<HTMLElement>(".available-day.ra-hide");
    const errorVMA = document.querySelector<HTMLElement>(".vma-error.ra-hide");
    // console.log("availableDays :", availableDays[0] === null)
    if( !!sessionsPerWeek && ((index=== 8 && goal === "course") || (index === 7 && goal === "improve")) && availableDays.length < sessionsPerWeek){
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

    if(step === 5 && goal === "improve"){
      if (!(!!distance && (!!targetTime || targetTime !== "")) && !vmaDirect &&  !demiCooperDistance){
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
    
    console.log("step", index);
    try {
      setStep(index + 1);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        showError(err.response?.data?.message ?? "Erreur");
      }
    }
  }

  function toggleDay(day: string) {
    setAvailableDays((prevDays) =>
      prevDays.includes(day) ? prevDays.filter((item) => item !== day) : [...prevDays, day]
    );
  }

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

  async function handleSubmitFinalStep(event: React.FormEvent<HTMLFormElement>, index: number) {
    const errorElement = document.querySelector<HTMLElement>(".long-run-day-error.ra-hide");
    event.preventDefault();
    if(!availableDays.includes(longRunDay)){
      showError("Le nombre de sessions par semaine est inférieur au nombre de jours choisis");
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

    if(vmaDirect === null){
      if (distance !== null && targetTime !== null) {
        const parts = targetTime.split(":");
      
        const heures = parseInt(parts[0]);
        const minutes = parseInt(parts[1] || "0");
        const totalMinutes = heures * 60 + minutes;
    
        const allureMinParKm = totalMinutes / distance;
        const vma = 60 / allureMinParKm;
    
        const vmaCoefficients: Record<number, number> = {
          5: 0.95,
          10: 0.9,
          21: 0.85,
          42: 0.80,
        };
    
        if (distance in vmaCoefficients) {
          vmaDirect = parseFloat(Number((vma / vmaCoefficients[distance])).toFixed(1));
        }
      }
    
      if(demiCooperDistance !== null){
        vmaDirect = demiCooperDistance / 100
      }
  }

    try {
      await myApi.put(`/users/${userId}`, {
        birthday,
        course: goal,
        distance,
        level,
        targetTime,
        courseDate,
        sessionsPerWeek,
        availableDays,
        longRunDay,
        vmaDirect,
        demiCooperDistance,
      });
      setStep(index + 1);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        showError(err.response?.data?.message ?? "Erreur lors de la sauvegarde des informations");
      }
    }
  }

  const showSessionStep =
    (goal === "course" && step >= 7 && step <= 11) ||
    (goal === "improve" && step >= 6 && step <= 11);

  const showAvailableDaysStep =
    (goal === "course" && step >= 8 && step <= 11) ||
    (goal === "improve" && step >= 7 && step <= 11);

  const showLongRunDay =
    (goal === "course" && step >= 9 && step <= 11) ||
    (goal === "improve" && step >= 8 && step <= 11);

  const showFinalStep =
    (goal === "course" && step >= 10 ) ||
    (goal === "improve" && step >= 9);

  return (
    <div className="form-wrapper">
      {step > 2 && step <= 11 && (
        <button className="previous-step" onClick={(event) => handlePreviousStep(event, step)}>
          <p>prev</p>
        </button>
      )}
      <div className="form-slider" style={{ transform: `translateX(-${(step - 1) * 100}%)` }}>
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
            <p className="error">{error}</p>
          </form>
        )}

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

        {step >= 4 && step <= 11 && goal === "improve" && (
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
        )}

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

        {step >= 5 && step <= 11 && goal === "improve" && (
          <form className="form-step step-five" onSubmit={(event) => handleSubmitStep(event, step)}>
            <h3>3 options s'offrent à toi</h3>
            <div>
              <h2>
                Quelle est votre meilleur temps durant les derniers mois sur une des distances suivante ?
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

        {step >= 6 && step <= 11 && goal === "course" && (
          <form className="form-step step-six" onSubmit={(event) => handleSubmitStep(event, step)}>
            <label htmlFor="courseDate">Quelle est la date de ta course ?</label>
            <input
              type="date"
              id="courseDate"
              name="course date"
              value={courseDate}
              onChange={(event) => setCourseDate(event.target.value)}
              min={today}
              max={endDate}
            />
            <button className="form-input">Etape suivante</button>
          </form>
        )}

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

        {showFinalStep && (
          <div className="form-step step-success">
            <h3>Inscription terminée !</h3>
            <p>Vos informations ont bien été enregistrées en base de données.</p>
            <Link to="/login">Connectez-vous</Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default SignupPage;
