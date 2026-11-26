// Saisie d'une durée de course : heures + minutes, en grands chiffres avec clavier numérique.
// La valeur échangée reste au format "HH:MM" (comme l'ancien champ heure) : rien ne change pour les calculs.
import { useState } from "react";

interface DurationInputProps {
  id: string;                          // id du champ des heures (pour le <label htmlFor>)
  value: string;                       // "01:45", ou "" si vide
  onChange: (value: string) => void;
}

function DurationInput({ id, value, onChange }: DurationInputProps) {
  // Texte saisi dans chaque case (gardé tel quel pendant la frappe)
  const [hours, setHours] = useState(() => (value ? String(Number(value.split(":")[0])) : ""));
  const [minutes, setMinutes] = useState(() => (value ? value.split(":")[1] : ""));

  // Envoie la durée au format "HH:MM" (vide si les deux cases sont vides, minutes limitées à 59)
  const emit = (h: string, m: string) =>
    onChange(h === "" && m === "" ? "" : `${String(Number(h || 0)).padStart(2, "0")}:${String(Math.min(59, Number(m || 0))).padStart(2, "0")}`);

  return (
    <div className="durationInput">
      <input
        id={id}
        className="textInput durationPart"
        inputMode="numeric"
        aria-label="heures"
        placeholder="–"
        maxLength={1}
        value={hours}
        onChange={(event) => {
          const h = event.target.value.replace(/\D/g, "");   // chiffres uniquement (0 à 9 h)
          setHours(h);
          emit(h, minutes);
        }}
      />
      <span className="durationUnit">h</span>
      <input
        className="textInput durationPart"
        inputMode="numeric"
        aria-label="minutes"
        placeholder="–"
        maxLength={2}
        value={minutes}
        onChange={(event) => {
          const m = event.target.value.replace(/\D/g, "");
          setMinutes(m);
          emit(hours, m);
        }}
      />
      <span className="durationUnit">min</span>
    </div>
  );
}

export default DurationInput;
