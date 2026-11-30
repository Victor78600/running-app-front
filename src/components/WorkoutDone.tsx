// Bloc « séance faite » de la carte du jour : bouton pour la marquer, puis ressenti facultatif (1 à 5).
import { useState } from "react";
import axios from "axios";
import type { DoneWorkout } from "../hooks/useWorkouts";

// Ressenti de 1 (très facile) à 5 (très dur)
const FEELINGS = [
  { value: 1, emoji: "😌", label: "Très facile" },
  { value: 2, emoji: "🙂", label: "Facile" },
  { value: 3, emoji: "😐", label: "Moyen" },
  { value: 4, emoji: "😓", label: "Dur" },
  { value: 5, emoji: "🥵", label: "Très dur" },
];

interface WorkoutDoneProps {
  done?: DoneWorkout;                              // séance déjà marquée (sinon undefined)
  canMark: boolean;                                // jour passé ou de la semaine en cours
  onMark: (feeling?: number) => Promise<void>;     // marque, ou change le ressenti
  onRemove: () => Promise<void>;                   // annule
}

function WorkoutDone({ done, canMark, onMark, onRemove }: WorkoutDoneProps) {
  const [error, setError] = useState("");

  // Exécute l'action et affiche le message du serveur en cas de refus
  const run = async (action: () => Promise<void>) => {
    setError("");
    try {
      await action();
    } catch (err) {
      setError(axios.isAxiosError(err) && err.response?.data?.message ? err.response.data.message : "Impossible d'enregistrer, réessaie.");
    }
  };

  if (!done) {
    if (!canMark) return <p className="workoutHint">Tu pourras la marquer comme faite la semaine de la séance.</p>;
    return (
      <div className="workoutDone">
        <button type="button" className="btnPrimary workoutButton" onClick={() => run(() => onMark())}>✓ Marquer comme faite</button>
        {error && <p className="formError" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="workoutDone">
      <div className="workoutDoneHeader">
        <span className="workoutDoneLabel">✓ Séance faite</span>
        <button type="button" className="textLink workoutUndo" onClick={() => run(onRemove)}>Annuler</button>
      </div>
      <p className="workoutHint">Ressenti (facultatif)</p>
      <div className="chips">
        {FEELINGS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-label={f.label}
            title={f.label}
            aria-pressed={done.feeling === f.value}
            className={`chip feelingChip ${done.feeling === f.value ? "selected" : ""}`}
            // Un 2e clic sur le ressenti choisi le retire
            onClick={() => run(() => onMark(done.feeling === f.value ? undefined : f.value))}
          >
            {f.emoji}
          </button>
        ))}
      </div>
      {error && <p className="formError" role="alert">{error}</p>}
    </div>
  );
}

export default WorkoutDone;
