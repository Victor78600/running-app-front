// Calculs de la section « Ma progression » (sans affichage : testables à part).

export interface WeekProgress {
  start: string;      // lundi de la semaine "AAAA-MM-JJ"
  planned: number;    // séances prévues (repos exclus)
  done: number;       // séances marquées comme faites
  feelings: number[]; // ressentis renseignés (1 à 5)
  isCurrent: boolean; // semaine en cours (pas encore terminée)
}

export interface ProgressSummary {
  rate: number | null;     // part des séances faites sur les 4 dernières semaines terminées (0 à 1)
  streak: number;          // semaines terminées consécutives avec au moins 75 % des séances faites
  feeling: number | null;  // ressenti moyen sur les 4 dernières semaines (semaine en cours comprise)
}

export const STREAK_THRESHOLD = 0.75;

// weeks : de la plus ancienne à la semaine en cours (dernière)
export const summarizeProgress = (weeks: WeekProgress[]): ProgressSummary => {
  const finished = weeks.filter((w) => !w.isCurrent && w.planned > 0);
  const last4 = finished.slice(-4);
  const planned = last4.reduce((t, w) => t + w.planned, 0);
  const done = last4.reduce((t, w) => t + Math.min(w.done, w.planned), 0);

  // Série : on remonte depuis la dernière semaine terminée tant que le seuil est atteint
  let streak = 0;
  for (let i = finished.length - 1; i >= 0 && finished[i].done / finished[i].planned >= STREAK_THRESHOLD; i--) streak++;

  const feelings = weeks.slice(-4).flatMap((w) => w.feelings);
  return {
    rate: planned ? done / planned : null,
    streak,
    feeling: feelings.length ? feelings.reduce((a, b) => a + b, 0) / feelings.length : null,
  };
};
