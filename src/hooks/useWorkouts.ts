// Séances faites de l'utilisateur sur la période affichée par le calendrier, avec marquage et annulation.
// L'affichage est mis à jour tout de suite ; si le serveur refuse, on revient à l'état précédent.
import { useEffect, useState } from "react";
import myApi from "../service/Service";

export interface DoneWorkout {
  date: string;      // "AAAA-MM-JJ"
  type: string;      // type de séance (EF, Fractionné…)
  feeling?: number;  // ressenti de 1 (très facile) à 5 (très dur)
}

export function useWorkouts(from: string, to: string) {
  const [workouts, setWorkouts] = useState<Record<string, DoneWorkout>>({});

  // Charge les séances faites de la période (et à chaque nouvelle semaine chargée dans le calendrier)
  useEffect(() => {
    let cancelled = false;
    myApi
      .get<DoneWorkout[]>("/workouts", { params: { from, to } })
      .then((response) => {
        if (!cancelled) setWorkouts((previous) => ({ ...previous, ...Object.fromEntries(response.data.map((w) => [w.date, w])) }));
      })
      .catch((error) => console.log(error));
    return () => { cancelled = true; };
  }, [from, to]);

  // Remet une séance dans l'état où elle était (présente ou absente)
  const restore = (date: string, previous?: DoneWorkout) =>
    setWorkouts((current) => {
      const next = { ...current };
      if (previous) next[date] = previous;
      else delete next[date];
      return next;
    });

  // Marque la séance comme faite (ou change son ressenti)
  const save = async (date: string, type: string, feeling?: number) => {
    const previous = workouts[date];
    setWorkouts((current) => ({ ...current, [date]: { date, type, feeling } }));
    try {
      await myApi.put(`/workouts/${date}`, { type, feeling: feeling ?? null });
    } catch (error) {
      restore(date, previous);
      throw error;
    }
  };

  // Annule : la séance redevient « non marquée »
  const remove = async (date: string) => {
    const previous = workouts[date];
    restore(date, undefined);
    try {
      await myApi.delete(`/workouts/${date}`);
    } catch (error) {
      restore(date, previous);
      throw error;
    }
  };

  return { workouts, save, remove };
}
