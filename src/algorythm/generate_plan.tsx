// Générateur du plan d'entraînement + affichage (composant TrainingApp, utilisé par ProfilPage).
// 1. TYPES      : forme des données (séance, semaine, plan)
// 2. CALCULS VMA : conversion VMA → allures et temps de course
// 3. ALGORITHM  : listes de séances et construction des semaines / blocs
// 4. UI         : liste des semaines du bloc en cours + calendrier horizontal
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { RACE_PCT, targetTimeFromVma } from "../utils/vma";
import VmaTestInput from "../components/VmaTestInput";
import WorkoutDone from "../components/WorkoutDone";
import ProgressSection, { type VmaPoint } from "../components/ProgressSection";
import type { WeekProgress } from "../utils/progress";
import { useWorkouts } from "../hooks/useWorkouts";
import { toLocalISO } from "../utils/trainingDates";

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

type Level    = "beginner" | "intermediate" | "advanced"; // niveau du coureur
type Goal     = 5 | 10 | 21 | 42; // distance visée (km)
type Sessions = 2 | 3 | 4 | 5 | 6; // séances par semaine

// Types de séance (chacun a sa couleur et son icône dans l'UI)
type SessionType = "EF" | "Fractionné" | "Côtes" | "Sortie longue" | "Repos" | "Compète" | "Footing léger" | "Test VMA";

// Fourchette d'allure affichée pour une séance
interface PaceRange {
  label : string;   // ex: "EF (65–70% VMA)"
  minPace: string;  // ex: "6min 09"
  maxPace: string;  // ex: "5min 42"
  minSpeed: string; // ex: "9.75 km/h"
  maxSpeed: string; // ex: "10.5 km/h"
}

// Une séance d'entraînement
interface Session {
  type      : SessionType;
  detail    : string;
  duration? : string;
  allure?   : string[];  // % de VMA ou distance cible, converti en allures par getPaces
  paces?    : PaceRange[]; // allures calculées selon la VMA
}

// Une semaine du plan
interface Week {
  week     : number; // numéro dans le bloc (1 à 13, 14 = semaine tranquille)
  sessions : Session[];
  note?    : string; // explication affichée quand la semaine est ouverte
  badge?   : string;   // étiquette courte affichée dans la liste (Compète, Affûtage, Récup…)
}

// course = prépa avec affûtage et compète en S13 ; amelioration = bloc sans affûtage, sortie longue en S13
type PlanMode = "course" | "amelioration";

// Un bloc de 13 semaines
interface Plan {
  id      : string;
  level   : Level;
  goal    : Goal;
  sessions: Sessions;
  weeks   : Week[];
}

// ─────────────────────────────────────────────────────────────────────────────
// CALCULS VMA
// ─────────────────────────────────────────────────────────────────────────────

// Convertit une vitesse km/h en allure min/km formatée "Xmin Ysec"
const speedToPace = (speedKmh: number): string => {
  const secsPerKm = Math.round(3600 / speedKmh);
  const mins      = Math.floor(secsPerKm / 60);
  const secs      = secsPerKm % 60;
  return `${mins}min ${String(secs).padStart(2, "0")}`;
};

// Génère un PaceRange à partir d'un % min et max de VMA
const calcPace = (vma: number, pctMin: number, pctMax: number, label: string): PaceRange => {
  const sMin = vma * pctMin;
  const sMax = vma * pctMax;
  return {
    label,
    minPace : speedToPace(sMin),
    maxPace : speedToPace(sMax),
    minSpeed: `${sMin.toFixed(2)} km/h`,
    maxSpeed: `${sMax.toFixed(2)} km/h`,
  };
};

// Nom affiché de chaque distance
const GOAL_NAME: Record<Goal, string> = { 5: "5km", 10: "10km", 21: "Semi", 42: "Marathon" };

// Allures par type de séance selon VMA
const getPaces = (vma: number, type: SessionType, goal: Goal, allure?: string[]): PaceRange[] => {
  if (!vma || vma <= 0) return [];
  const racePct = RACE_PCT[goal];
  switch (type) {
    case "EF":
      return [calcPace(vma, 0.65, 0.70, "EF")];
    case "Footing léger":
      return [calcPace(vma, 0.60, 0.65, "Footing léger")];   // plus lent que l'EF : récupération
    case "Fractionné":
      return (allure ?? []).map((a) => {
        // "93%" → allure unique ; "90-93%" → fourchette (de la plus lente à la plus rapide)
        const [min, max = min] = a.replace("%", "").split("-").map((v) => parseFloat(v) / 100);
        return calcPace(vma, min, max, a);
      });
    case "Côtes":
      return [];   // en montée l'allure n'a pas de sens : l'intensité est décrite dans la séance
    case "Sortie longue":
    {
      const ef = calcPace(vma, 0.65, 0.70, "EF");
      if (!allure?.length) return [ef];
      // Allure des blocs : distance indiquée dans la séance ("10km", "21km"…), sinon celle de l'objectif
      const blocGoal = (parseInt(allure[0]) in RACE_PCT ? parseInt(allure[0]) : goal) as Goal;
      const blocPct = RACE_PCT[blocGoal];
      return [ef, calcPace(vma, blocPct, blocPct, `Blocs allure ${GOAL_NAME[blocGoal]}`)];
    }
    case "Compète":
      return [calcPace(vma, racePct, racePct,
        `Allure cible ${GOAL_NAME[goal]} (${Math.round(racePct * 100)}% VMA)`)];
    default:
      return [];
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// ALGORITHM
// ─────────────────────────────────────────────────────────────────────────────

// Séances de fractionné par distance, une par semaine (index 0 = semaine 1).
// allure = % de VMA de chaque répétition.
const FRACTIONNES: Record<Goal, Omit<Session, "paces">[]> = {
  5: [
    { type: "Fractionné", detail: "Échauffement (10-15min) + 10 × 200m",            duration: "récup 45sec",  allure: ["105%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 8 × 400m",             duration: "récup 1min15", allure: ["100%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 10 × 300m",            duration: "récup 1min",   allure: ["102%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 400m",             duration: "récup 1min15", allure: ["100%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 5 × 800m",             duration: "récup 2min",   allure: ["95%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 2 séries de 8 × 200m", duration: "récup 30sec, 3min entre les séries", allure: ["105%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 600m",             duration: "récup 1min30", allure: ["98%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 400m",             duration: "récup 1min15", allure: ["100%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 12 × 300m",            duration: "récup 1min",   allure: ["102%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 5 × 1000m",            duration: "récup 2min",   allure: ["95%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 3 × 1600m",            duration: "récup 2min30", allure: ["93%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 400m",             duration: "récup 1min30", allure: ["100%"] },
    { type: "Fractionné", detail: "Échauffement (10-15min) + 10 × 200m",            duration: "récup 45sec",  allure: ["100%"] },
  ],
  10: [
  { type: "Fractionné", detail: "Échauffement (10-15min) + 2 séries de 7 × 200m", duration: "récup 45sec, 3min entre les séries", allure: ["100%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 800m", duration: "récup 1min30", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 10 × 300m", duration: "récup 1min15", allure: ["105%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 8 × 400m", duration: "récup 1min45", allure: ["100%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 5 × 1000m", duration: "récup 2min", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 3 × 2000m", duration: "récup 3min", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 2 × 2000m", duration: "récup 2min30", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 500m", duration: "récup 1min45", allure: ["100%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 4 × 2000m (allure 10 km)", duration: "récup 2min30", allure: ["90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 2 × 3000m", duration: "récup 3min", allure: ["90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 600m / 500m / 400m / 300m / 200m / 100m (allure croissante)", duration: "récup 1min30 / 1min15 / 1min / 45sec / 30sec", allure: ["96%", "100%", "100%", "105%", "108%", "110%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 3 × 1000m", duration: "récup 500m trot", allure: ["93-100%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 10 × 200m", duration: "récup 50sec", allure: ["110%"] },
],
  21: [
  { type: "Fractionné", detail: "Échauffement (10-15min) + 7 × 800m", duration: "récup 1min30", allure: ["90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 7 × 1000m", duration: "récup 1min45", allure: ["90-93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 5 × 1500m", duration: "récup 2min15", allure: ["90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 4 × 1200m", duration: "récup 1min45", allure: ["95%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 2 séries de 6 × 200m", duration: "récup 100m et 3min entre les séries", allure: ["105%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 8 × 800m", duration: "récup 2min", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 2 × 3000m", duration: "récup 3min", allure: ["90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 500m", duration: "récup 1min10", allure: ["98%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 2 × 4000m", duration: "récup 3min", allure: ["87%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 8 × 1000m", duration: "récup 1min30 à 2min", allure: ["95%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 4 × 2000m", duration: "récup 2min", allure: ["85-90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 3 × 3000m", duration: "récup 400m", allure: ["85-90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 8 × 600m", duration: "récup 200m", allure: ["90%"] },
],
  42: [
  { type: "Fractionné", detail: "Échauffement (10-15min) + 4 × 1500m", duration: "récup 2min", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 3000m / 2000m / 2000m (allure croissante)", duration: "récup 2min", allure: ["85%", "90%", "93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 7 × 1000m", duration: "récup 1min30", allure: ["93-98%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 3 × 2000m", duration: "récup 3min", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 5000m / 2000m / 1000m (allure croissante)", duration: "récup 2min", allure: ["85%", "93%", "96%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 8 × 800m", duration: "récup 2min", allure: ["96%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 3 × 3000m (seuil)", duration: "récup 2min", allure: ["87%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 500m", duration: "récup 1min10", allure: ["98%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 2 × 4000m", duration: "récup 3min", allure: ["85-90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 3 × 4000m (seuil)", duration: "récup 3min", allure: ["85%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 14 × 400m", duration: "récup 1min15", allure: ["98%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 4 × 800m", duration: "récup 1min à 1min30", allure: ["96%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 2 × 5min", duration: "récup 1min", allure: ["90%"] },
],
};

// Séances de côtes, une nouvelle toutes les 3 semaines
const CÔTES: Omit<Session, "paces">[] = [
  { type: "Côtes", detail: "Échauffement (10-15min) + 15 × 20 sec", duration: "montée dynamique, effort intense, pente de 5 à 8 % · récup : trot en descente" },
  { type: "Côtes", detail: "Échauffement (10-15min) + 2 séries de 6 × 30 sec", duration: "montée dynamique, effort intense, pente de 5 à 8 % · récup : trot en descente" },
  { type: "Côtes", detail: "Échauffement (10-15min) + 4 séries de 30 / 20 / 10 sec", duration: "montée dynamique, effort intense, pente de 5 à 8 % · récup : trot en descente" },
  { type: "Côtes", detail: "Échauffement (10-15min) + 10 × 40 sec", duration: "montée dynamique, effort intense, pente de 5 à 8 % · récup : trot en descente" },
  { type: "Côtes", detail: "Échauffement (10-15min) + 4 × 100 / 300 / 200m", duration: "montée dynamique, effort intense, pente de 5 à 8 % · récup : trot en descente" },
];

// Séances de fractionné débutant, de la semaine 4 à 13 (introduction progressive)
const FRACTIONNES_DÉBUTANT: Omit<Session, "paces">[] = [
  { type: "Fractionné", detail: "Échauffement (10-15min) + 8 × 30sec actif / 30sec recup",  duration: "récup 30sec trot", allure: ["100%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 10 × 30sec actif / 30sec recup", duration: "récup 30sec trot", allure: ["100%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 1min active / 1min recup",    duration: "récup 1min trot",  allure: ["95%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 8 × 1min active / 1min recup",    duration: "récup 1min trot",  allure: ["95%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 5 × 2min",           duration: "récup 1min30 trot", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 2min",           duration: "récup 1min30 trot", allure: ["93%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 4 × 3min",           duration: "récup 2min trot",  allure: ["90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 5 × 3min",           duration: "récup 2min trot",  allure: ["90%"] },
  { type: "Fractionné", detail: "Échauffement (10-15min) + 6 × 1min active / 1min recup(affûtage)", duration: "récup 1min trot", allure: ["95%"] },
];
const DÉBUTANT_FRACTIONNÉ_DÈS_SEMAINE = 4;

// Part des répétitions conservée selon le niveau
const REPS_FACTOR: Record<Level, number> = { beginner: 0.6, intermediate: 0.8, advanced: 1 };

// Progression des blocs d'amélioration : bonus de 0 (bloc 1), 1 (bloc 2), puis 2 à partir du bloc 3 (plafond)
const blockBonus = (block: number) => Math.min(Math.max(block, 1), 3) - 1;
// Blocs pairs : FRACTIONNES d'une distance voisine, pour varier le stimulus
const ALTERNATE_GOAL: Record<Goal, Goal> = { 5: 10, 10: 5, 21: 10, 42: 21 };

// Réduit le premier "N ×" / "N x" d'une séance (minimum 2 répétitions)
const scaleReps = (s: Omit<Session, "paces">, factor: number): Omit<Session, "paces"> => {
  if (factor === 1) return s;
  return {
    ...s,
    detail: s.detail.replace(/(\d+)(\s*[x×])/, (_, n: string, sep: string) =>
      `${Math.max(2, Math.round(Number(n) * factor))}${sep}`),
  };
};

// Sortie longue débutant : EF pure, +5min par semaine, plafonnée selon l'objectif
const SORTIE_LONGUE_DÉBUTANT: Record<Goal, { base: number; max: number; step: number }> = {
  5:  { base: 35, max: 60,  step: 3 },
  10: { base: 45, max: 75,  step: 5 },
  21: { base: 60, max: 105, step: 5 },
  42: { base: 75, max: 165, step: 8 },
};
const formatMinutes = (min: number) =>
  min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `${min}min`;

// Sorties longues par distance, une par semaine (la 13e est la compète).
// allure présent = blocs à allure course pendant la sortie.
// ── Sorties longues ──────────────────────────────────────────────────────────
// Chaque sortie est décrite par ses parties à allure. L'EF d'échauffement et de retour au calme
// est calculée automatiquement. Les durées sont des durées de référence : pour le semi et le
// marathon, elles sont ensuite adaptées au temps visé (voir longRunPeak et buildLongRun).
type LongRunPart =
  | { kind: "EF"; min: number }
  | { kind: "progressif"; min: number }
  | { kind: "allure"; min: number; faster?: boolean }             // bloc continu à allure course (ou un peu plus vite)
  | { kind: "blocs"; reps: number; min: number; recup: number }   // N × min, récup en EF
  | { kind: "pyramide"; mins: number[]; recup: number };          // ex. 10 / 8 / 6 min, récup en EF

interface LongRun {
  total: number;           // durée totale de référence (min)
  parts?: LongRunPart[];   // parties à allure, dans l'ordre (sans l'échauffement ni le retour au calme)
  strides?: number;        // lignes droites en fin de sortie (N × 100m progressif)
  allure?: Goal;           // distance dont on court l'allure dans les blocs (par défaut : l'objectif)
  light?: boolean;         // semaine allégée
  note?: string;           // précision affichée en fin de séance
}

// Une sortie par semaine, de S1 à S12 (la S13 est la compète, ou la sortie de fin de bloc)
const LONG_RUNS: Record<Goal, LongRun[]> = {
  5: [
    { total: 45 },
    { total: 50 },
    { total: 50, strides: 6 },
    { total: 45, light: true },
    { total: 55 },
    { total: 60, strides: 8 },
    { total: 60, parts: [{ kind: "blocs", reps: 3, min: 5, recup: 2 }], allure: 10 },
    { total: 50, light: true },
    { total: 65 },
    { total: 60, parts: [{ kind: "blocs", reps: 4, min: 5, recup: 2 }], allure: 10 },
    { total: 70, strides: 8 },
    { total: 50, parts: [{ kind: "blocs", reps: 2, min: 5, recup: 2 }], allure: 10 },
  ],
  10: [
    { total: 60 },
    { total: 70 },
    { total: 70, parts: [{ kind: "blocs", reps: 3, min: 8, recup: 3 }] },
    { total: 70, light: true },
    { total: 70, strides: 10 },
    { total: 80, parts: [{ kind: "blocs", reps: 3, min: 10, recup: 3 }] },
    { total: 90 },
    { total: 60, light: true },
    { total: 80, parts: [{ kind: "blocs", reps: 4, min: 8, recup: 2 }] },
    { total: 90 },
    { total: 80, parts: [{ kind: "progressif", min: 10 }, { kind: "allure", min: 20 }] },
    { total: 70, parts: [{ kind: "allure", min: 10 }] },
  ],
  21: [
    { total: 75, parts: [{ kind: "blocs", reps: 3, min: 8, recup: 3 }] },
    { total: 80 },
    { total: 85, parts: [{ kind: "pyramide", mins: [10, 8, 6], recup: 3 }] },
    { total: 50, light: true },
    { total: 80, parts: [{ kind: "blocs", reps: 3, min: 10, recup: 3 }] },
    { total: 85 },
    { total: 90, parts: [{ kind: "blocs", reps: 3, min: 10, recup: 3 }] },
    { total: 50, light: true },
    { total: 90, parts: [{ kind: "pyramide", mins: [12, 10, 8], recup: 3 }] },
    { total: 75, parts: [{ kind: "progressif", min: 10 }, { kind: "blocs", reps: 2, min: 15, recup: 5 }] },
    { total: 105, parts: [{ kind: "pyramide", mins: [12, 10, 8], recup: 3 }] },
    { total: 60, parts: [{ kind: "blocs", reps: 2, min: 10, recup: 3 }] },   // affûtage : environ la moitié du pic
  ],
  42: [
    { total: 90 },
    { total: 105 },
    { total: 120, parts: [{ kind: "blocs", reps: 4, min: 15, recup: 3 }] },
    { total: 105, light: true },
    { total: 135, note: "si possible sur un parcours proche de celui du marathon (dénivelé, revêtement)" },
    { total: 130, parts: [{ kind: "blocs", reps: 3, min: 20, recup: 3 }] },
    { total: 140 },
    { total: 105, light: true },
    { total: 150, parts: [{ kind: "blocs", reps: 4, min: 15, recup: 3 }] },
    // S10 : sortie la plus longue de la prépa, à 3 semaines de la course
    { total: 150, parts: [{ kind: "progressif", min: 10 }, { kind: "EF", min: 20 }, { kind: "allure", min: 50 }, { kind: "allure", min: 20, faster: true }] },
    // S11 : plus courte, moins d'allure (début de la baisse de charge)
    { total: 120, parts: [{ kind: "progressif", min: 10 }, { kind: "blocs", reps: 2, min: 20, recup: 5 }] },
    { total: 105, parts: [{ kind: "blocs", reps: 3, min: 10, recup: 3 }] },
  ],
};

// Semaines allégées : cycle 2:1 pour les débutants, 3:1 sinon
const LIGHT_WEEKS: Record<Level, number[]> = { beginner: [3, 6, 9], intermediate: [4, 8], advanced: [4, 8] };

// Mode amélioration : test demi-Cooper pendant une semaine allégée (coureur reposé)
const VMA_TEST_WEEK: Record<Level, number> = { beginner: 9, intermediate: 8, advanced: 8 };

// Charge relative de chaque semaine (affûtage en 12-13, dès la 11 pour le marathon)
const getWeekLoad = (week: number, level: Level, goal: Goal, mode: PlanMode = "course"): number => {
  if (mode === "amelioration") return LIGHT_WEEKS[level].includes(week) ? 0.7 : 1;
  if (week === 13) return 0.5;
  if (week === 12) return 0.75;
  if (week === 11 && goal === 42) return 0.9;
  return LIGHT_WEEKS[level].includes(week) ? 0.7 : 1;
};

// Durée des EF selon l'objectif : moins de volume pour les distances courtes
const EF_GOAL_FACTOR: Record<Goal, number> = { 5: 0.65, 10: 0.75, 21: 0.9, 42: 1 };

const getEFMinutes = (base: number, week: number, goal: Goal, level: Level, mode: PlanMode = "course", extra = 0): string => {
  const prog = Math.min(Math.floor((week - 1) / 3) * 10, 30);
  const raw = ((base + prog) * EF_GOAL_FACTOR[goal] + extra) * getWeekLoad(week, level, goal, mode);
  const minutes = Math.max(20, Math.round(raw / 5) * 5);
  return `${minutes}min`;
};
const getEFDuration  = (level: Level, week: number, goal: Goal, mode: PlanMode = "course", extra = 0) =>
  getEFMinutes(level === "beginner" ? 30 : level === "intermediate" ? 45 : 60, week, goal, level, mode, extra);
const getEFDuration2 = (level: Level, week: number, goal: Goal, mode: PlanMode = "course", extra = 0) =>
  getEFMinutes(level === "beginner" ? 20 : level === "intermediate" ? 30 : 45, week, goal, level, mode, extra);

// Fin de bloc d'amélioration : sortie longue en EF à la place de la compète
// Fin de bloc d'amélioration (S13) : sortie longue en EF à la place de la compète
const FIN_DE_BLOC: Record<Goal, LongRun> = { 5: { total: 70 }, 10: { total: 90 }, 21: { total: 90 }, 42: { total: 140 } };

const round5 = (min: number) => Math.round(min / 5) * 5;
const ceil5  = (min: number) => Math.ceil(min / 5) * 5;
const ALLURE_NAME: Record<Goal, string> = { 5: "5 km", 10: "10 km", 21: "semi", 42: "marathon" };

// Durée max des sorties longues selon le temps visé (min) : semi ≈ temps visé (entre 1h30 et 2h15),
// marathon ≈ 70 % du temps visé (entre 2h15 et 3h00). 5 et 10 km : durées de référence (null).
const longRunPeak = (goal: Goal, targetMinutes?: number): number | null => {
  if (!targetMinutes) return null;
  if (goal === 21) return round5(Math.min(135, Math.max(90, targetMinutes)));
  if (goal === 42) return round5(Math.min(180, Math.max(135, targetMinutes * 0.7)));
  return null;
};

// Construit une sortie longue :
// 1. durée adaptée au temps visé (même progression, pic = longRunPeak) ;
// 2. blocs adaptés au niveau et à la charge de la semaine ;
// 3. au moins 10 min d'EF avant le premier bloc et 10 min de retour au calme après le dernier :
//    si la durée ne suffit pas, la sortie est allongée (sans dépasser le pic), sinon les blocs sont raccourcis.
const buildLongRun = (run: LongRun, goal: Goal, level: Level, load: number, targetMinutes?: number): { session: Omit<Session, "paces">; minutes: number } => {
  const peak  = longRunPeak(goal, targetMinutes);
  const scale = peak ? peak / Math.max(...LONG_RUNS[goal].map((r) => r.total)) : 1;
  const cap   = peak ?? Infinity;
  let total   = Math.min(cap, round5(run.total * scale));

  // Moins de répétitions selon le niveau et la charge ; quand le nombre ne baisse pas
  // (blocs continus, ou déjà 2 répétitions), les intermédiaires font des blocs 20 % plus courts.
  const repsFactor = REPS_FACTOR[level] * load;
  const shorten    = level === "intermediate" ? 0.8 : 1;
  let parts: LongRunPart[] = (run.parts ?? []).map((p): LongRunPart => {
    if (p.kind === "blocs") {
      const reps = Math.max(2, Math.round(p.reps * repsFactor));
      return { ...p, reps, min: reps < p.reps ? p.min : Math.round(p.min * shorten) };
    }
    if (p.kind === "allure")   return { ...p, min: Math.round(p.min * shorten) };
    if (p.kind === "pyramide") return { ...p, mins: p.mins.map((m) => Math.round(m * shorten)) };
    return p;
  });

  const isWork   = (p: LongRunPart) => p.kind === "allure" || p.kind === "blocs" || p.kind === "pyramide";
  // Temps passé à allure (sans les récupérations)
  const workMin  = (p: LongRunPart) =>
    p.kind === "allure" ? p.min : p.kind === "blocs" ? p.reps * p.min : p.kind === "pyramide" ? p.mins.reduce((a, b) => a + b, 0) : 0;
  // Durée totale de la partie (récupérations comprises)
  const partMin  = (p: LongRunPart) =>
    p.kind === "blocs" ? p.reps * p.min + (p.reps - 1) * p.recup
    : p.kind === "pyramide" ? workMin(p) + (p.mins.length - 1) * p.recup
    : p.min;
  const sum = (f: (p: LongRunPart) => number) => parts.reduce((t, p) => t + f(p), 0);

  if (parts.length) {
    // Au moins 10 min d'EF (ou de progressif) avant le premier bloc
    const firstWork = parts.findIndex(isWork);
    const lead = parts.slice(0, firstWork).reduce((t, p) => t + partMin(p), 0);
    if (lead < 10) parts = [{ kind: "EF", min: 10 - lead }, ...parts];
    // Au moins 10 min de retour au calme après le dernier bloc
    if (total - sum(partMin) < 10) {
      const needed = ceil5(sum(partMin) + 10);
      if (needed <= cap) {
        total = needed;
      } else {
        // Pic atteint : on raccourcit le temps à allure pour garder le retour au calme
        const k = (cap - 10 - (sum(partMin) - sum(workMin))) / sum(workMin);
        parts = parts.map((p): LongRunPart =>
          p.kind === "allure" ? { ...p, min: Math.max(1, Math.floor(p.min * k)) }
          : p.kind === "blocs" ? { ...p, min: Math.max(1, Math.floor(p.min * k)) }
          : p.kind === "pyramide" ? { ...p, mins: p.mins.map((m) => Math.max(1, Math.floor(m * k))) }
          : p);
        total = cap;
      }
    }
  }

  const name = ALLURE_NAME[run.allure ?? goal];
  const text = (p: LongRunPart) =>
    p.kind === "EF" ? `${p.min}min échauffement`
    : p.kind === "progressif" ? `${p.min}min progressif`
    : p.kind === "allure" ? (p.faster ? `${p.min}min un peu plus vite que l'allure ${name}` : `${p.min}min allure ${name}`)
    : p.kind === "blocs" ? `${p.reps} × ${p.min}min allure ${name} (récup ${p.recup}min récupération)`
    : `${p.mins.map((m) => `${m}min`).join(" / ")} allure ${name} (récup ${p.recup}min récupération)`;
  const strides = run.strides ? Math.max(2, Math.round(run.strides * repsFactor)) : 0;

  let detail = parts.length
    // Fin de sortie en EF (au moins 10 min : c'est aussi le retour au calme)
    ? `${formatMinutes(total)} — ${parts.map(text).join(" · ")} · ${total - sum(partMin)}min EF pour finir`
    : `${formatMinutes(total)} EF${strides ? ` + ${strides} × 100m progressif` : ""}`;
  if (run.light) detail += " (semaine allégée)";
  if (run.note) detail += ` — ${run.note}`;
  return { session: { type: "Sortie longue", detail, allure: parts.length ? [`${run.allure ?? goal}km`] : undefined }, minutes: total };
};

// Construit les séances d'une semaine : choisit fractionné, côtes, EF et sortie longue,
// les adapte au niveau et à la charge de la semaine, puis les répartit selon le nombre de séances.
const buildWeekSessions = (
  week: number, level: Level, goal: Goal,
  sessionsPerWeek: Sessions, vma: number, mode: PlanMode = "course", block = 1, targetMinutes?: number
): Session[] => {
  // Progression d'un bloc d'amélioration à l'autre (la prépa course n'est pas concernée)
  const bonus        = mode === "amelioration" ? blockBonus(block) : 0;          // 0, 1 ou 2
  const fractionGoal = mode === "amelioration" && block % 2 === 0 ? ALTERNATE_GOAL[goal] : goal;
  // Fractionné et côtes : la séance se termine toujours par 10-15 min de retour au calme (footing lent)
  const withPaces = (s: Omit<Session, "paces">): Session => ({
    ...s,
    detail: s.type === "Fractionné" || s.type === "Côtes" ? `${s.detail} + retour au calme (10-15min)` : s.detail,
    paces: getPaces(vma, s.type, goal, s.allure),
  });

  const footingLeger = withPaces({ type: "Footing léger",detail: "Footing léger 30-40min" });
  // Mode amélioration : pas d'affûtage, S12-S13 reprennent les séances de S10-S11
  const contentWeek  = mode === "amelioration" && week >= 12 ? week - 2 : week;
  const load         = getWeekLoad(week, level, goal, mode);
  const factor       = REPS_FACTOR[level] * load * (1 + 0.1 * bonus);   // +10 % de répétitions par bloc
  const fractionné   = withPaces(scaleReps(FRACTIONNES[fractionGoal][Math.min(contentWeek - 1, FRACTIONNES[fractionGoal].length - 1)], factor));
  const côte         = withPaces(scaleReps(CÔTES[Math.min(Math.floor((contentWeek - 1) / 3), CÔTES.length - 1)], factor));
  // Sortie longue de la semaine (null = semaine de course : la compète la remplace)
  const longRun      = mode === "course" && week === 13 ? null
                     : mode === "amelioration" && week === 13 ? FIN_DE_BLOC[goal]
                     : LONG_RUNS[goal][Math.min(contentWeek, 12) - 1];

  let sortie: Session;
  let longRunMinutes = 0;                 // durée de la sortie longue (0 en semaine de course)
  if (!longRun) {
    sortie = withPaces({ type: "Compète", detail: `Compète ${GOAL_NAME[goal]}` });
  } else if (level === "beginner") {
    // Débutant : EF pure, plafond abaissé si le temps visé donne une durée max plus courte
    const { base, max, step } = SORTIE_LONGUE_DÉBUTANT[goal];
    const cap = Math.min(max, longRunPeak(goal, targetMinutes) ?? max);
    const minutes = round5((Math.min(base + step * (week - 1), cap) + bonus * 5) * load);
    sortie = withPaces({ type: "Sortie longue", detail: `${formatMinutes(minutes)} EF` });
    longRunMinutes = minutes;
  } else {
    const built = buildLongRun(longRun, goal, level, load, targetMinutes);
    sortie = withPaces(built.session);
    longRunMinutes = built.minutes;
  }
  // Une EF ne dure jamais plus de 75 % de la sortie longue de la semaine (minimum 20 min)
  const efCap = longRunMinutes ? Math.max(20, Math.floor((longRunMinutes * 0.75) / 5) * 5) : Infinity;
  const capEF = (duration: string) => `${Math.min(parseInt(duration), efCap)}min`;
  const ef           = withPaces({ type: "EF",           detail: "Endurance fondamentale", duration: capEF(getEFDuration(level, week, goal, mode, bonus * 5)) });
  const ef2          = withPaces({ type: "EF",           detail: "Endurance fondamentale", duration: capEF(getEFDuration2(level, week, goal, mode, bonus * 5)) });

  const fractionnéDébutant = withPaces(
    scaleReps(FRACTIONNES_DÉBUTANT[Math.max(0, Math.min(contentWeek - DÉBUTANT_FRACTIONNÉ_DÈS_SEMAINE, FRACTIONNES_DÉBUTANT.length - 1))], load * (1 + 0.1 * bonus))
  );
  const rappelAllure = withPaces({
    type: "Fractionné", detail: "20min EF + 4 × 1min allure course", duration: "récup 1min trot",
    allure: [`${Math.round(RACE_PCT[goal] * 100)}%`],
  });
  const semaineCourse = mode === "course" && week === 13;
  const semaineTestVma = mode === "amelioration" && week === VMA_TEST_WEEK[level];
  const testVma      = withPaces({
    type: "Test VMA", detail: "20 min échauffement + demi-Cooper : 6min le plus loin possible à allure régulière + 10 min retour au calme",
    duration: "Note la distance (km) et saisis-la dans tes préférences pour mettre à jour tes allures",
  });
  const exercice     = semaineCourse ? rappelAllure
                     : semaineTestVma ? testVma
                     : level !== "beginner" ? fractionné
                     : week >= DÉBUTANT_FRACTIONNÉ_DÈS_SEMAINE ? fractionnéDébutant
                     : footingLeger;
  // Max 2 séances dures par semaine : si la sortie longue contient des blocs
  // à allure cible, les côtes sont remplacées par un footing léger.
  const sortieDure   = !!longRun?.parts?.length;
  const exercice2    = level === "beginner" || semaineCourse || semaineTestVma || sortieDure ? footingLeger : côte;

  // Ordre des séances dans la semaine (la sortie longue toujours en dernier)
  switch (sessionsPerWeek) {
    case 2: return [exercice, sortie];
    case 3: return [exercice, ef,  sortie];
    case 4: return [ef, exercice, ef2, sortie];
    case 5: return [ef, exercice, footingLeger, exercice2, sortie];
    case 6: return [ef, exercice, ef2, exercice2, footingLeger, sortie];
    default: return [ef, sortie];
  }
};

// Semaine qui suit la compète ou la fin d'un bloc : footings très faciles et repos, aucune intensité
const buildRecoveryWeek = (level: Level, goal: Goal, sessionsPerWeek: Sessions, vma: number): Week => {
  const pace = (s: Omit<Session, "paces">): Session => ({ ...s, paces: getPaces(vma, s.type, goal) });
  const footing = pace({ type: "Footing léger", detail: "20-30min très facile" });
  const repos   = pace({ type: "Repos",         detail: "Repos ou activité douce (vélo, natation)" });
  const sortie  = pace({ type: "Sortie longue", detail: `${level === "beginner" ? "30" : "40"}min EF très facile` });
  return {
    week    : 14,
    sessions: [...Array.from({ length: sessionsPerWeek - 1 }, (_, i) => (i % 2 === 0 ? footing : repos)), sortie],
    note    : "Semaine très tranquille — on récupère avant de repartir",
    badge   : "Récup",
  };
};

// Génère un bloc complet de 13 semaines (séances + notes + badges)
const generatePlan = (level: Level, goal: Goal, sessionsPerWeek: Sessions, vma: number, mode: PlanMode = "course", block = 1, targetMinutes?: number): Plan => ({
  id      : `${mode}-${block}-${level}-${goal}-${sessionsPerWeek}-${vma}-${targetMinutes ?? ""}`,
  level, goal, sessions: sessionsPerWeek,
  weeks   : Array.from({ length: 13 }, (_, i) => {
    const w = i + 1;
    return {
      week    : w,
      sessions: buildWeekSessions(w, level, goal, sessionsPerWeek, vma, mode, block, targetMinutes),
      ...(mode === "amelioration" && w === VMA_TEST_WEEK[level]
          ? { note: "Semaine allégée + test VMA (demi-Cooper) : saisis ta distance dans tes préférences pour mettre à jour tes allures", badge: "Test VMA" }
        : LIGHT_WEEKS[level].includes(w) ? { note: "Semaine allégée — récupération active", badge: "Récup" }
        : mode === "amelioration" && w === 13 ? { note: "Fin de bloc — sortie longue", badge: "Fin de bloc" }
        : mode === "course" && w === 12 ? { note: "Début de l'affûtage — volume réduit, intensité maintenue", badge: "Affûtage" }
        : mode === "course" && w === 13 ? { note: "Semaine de compétition", badge: "🏁 Compète" }
        : {}),
    };
  }),
});

const BLOCK_WEEKS = 13;
const CYCLE_WEEKS = BLOCK_WEEKS + 1; // 13 semaines + 1 semaine très tranquille
// Semaines tranquilles après la course : plus la distance est longue, plus la récupération est longue
const RACE_RECOVERY_WEEKS: Record<Goal, number> = { 5: 1, 10: 1, 21: 2, 42: 3 };

// n = numéro de semaine depuis le début du plan (1 = première semaine).
// firstWeek = semaine de l'inscription (≤ 1) : avec une course lointaine, les semaines entre
// l'inscription et la prépa sont des blocs de base (blocs d'amélioration démarrés à l'inscription).
// null avant l'inscription.
const locateWeek = (n: number, hasRace: boolean, firstWeek = 1, goal: Goal = 10) => {
  if (n < 1) {
    if (!hasRace || n < firstWeek) return null;
    const k = n - firstWeek;                                  // 0 = semaine de l'inscription
    const weekInBlock = (k % CYCLE_WEEKS) + 1;
    return { cycle: 0, weekInBlock, mode: "amelioration" as PlanMode, isRecovery: weekInBlock === CYCLE_WEEKS,
             blocAmelioration: 0, baseBlock: Math.floor(k / CYCLE_WEEKS) + 1 };
  }
  // Premier cycle : prépa course (13 semaines + récupération selon la distance) ou premier bloc d'amélioration
  const firstCycle = hasRace ? BLOCK_WEEKS + RACE_RECOVERY_WEEKS[goal] : CYCLE_WEEKS;
  if (n <= firstCycle) {
    return { cycle: 0, weekInBlock: n, mode: (hasRace ? "course" : "amelioration") as PlanMode,
             isRecovery: n > BLOCK_WEEKS, blocAmelioration: hasRace ? 0 : 1, baseBlock: 0 };
  }
  // Ensuite : blocs d'amélioration de 13 semaines + 1 semaine tranquille
  const m = n - firstCycle;                                  // 1 = première semaine après le premier cycle
  const cycle = 1 + Math.floor((m - 1) / CYCLE_WEEKS);
  const weekInBlock = ((m - 1) % CYCLE_WEEKS) + 1;           // 1 à 14
  const blocAmelioration = hasRace ? cycle : cycle + 1;      // n° du bloc d'amélioration (0 = prépa course)
  return { cycle, weekInBlock, mode: "amelioration" as PlanMode, isRecovery: weekInBlock === CYCLE_WEEKS, blocAmelioration, baseBlock: 0 };
};

// Combinaisons objectif / niveau / séances jugées insuffisantes
const getPlanWarning = (level: Level, goal: Goal, sessions: Sessions): string | null => {
  if (goal === 42 && sessions < 3)
    return "Moins de 3 séances par semaine, c'est trop peu pour préparer un marathon : risque élevé de blessure et de défaillance.";
  if (goal === 42 && level === "beginner" && sessions < 4)
    return "Pour un premier marathon, 4 séances par semaine sont recommandées.";
  if (goal === 21 && sessions < 3)
    return "Pour un semi-marathon, 3 séances par semaine sont recommandées.";
  return null;
};

// ─────────────────────────────────────────────────────────────────────────────
// UI
// ─────────────────────────────────────────────────────────────────────────────

// Couleur de chaque type de séance
const SESSION_COLORS: Record<SessionType, string> = {
  "Fractionné"   : "#3B82F6",
  "Côtes"        : "#F59E0B",
  "EF"           : "#10B981",
  "Sortie longue": "#8B5CF6",
  "Repos"        : "#6B7280",
  "Compète"      : "#EF4444",
  "Footing léger": "#34D399",
  "Test VMA"     : "#EC4899",
};

// Icône de chaque type de séance
const SESSION_ICONS: Record<SessionType, string> = {
  "Fractionné"   : "⚡",
  "Côtes"        : "⛰️",
  "EF"           : "🏃",
  "Sortie longue": "🌄",
  "Repos"        : "😴",
  "Compète"      : "🏆",
  "Footing léger": "🌿",
  "Test VMA"     : "⏱️",
};

// Données de l'utilisateur nécessaires au plan (venant de GET /users/:id)
interface TrainingAppProps {
  user?: {
    _id?: string;
    vmaDirect?: number;
    sessionsPerWeek?: number;
    level?: number;
    distance?: string | number;
    availableDays?: string[];
    longRunDay?: string;
    beginningDate?: string;
    courseDate?: string;
    signupDate?: string;
    targetTime?: string;
    vmaHistory?: VmaPoint[]; // VMA successives, pour la courbe de progression
  };
  onUserUpdated?: () => void; // appelé après la saisie d'un test VMA, pour recharger le profil
  goalCard?: ReactNode;       // carte « Mon objectif » (ProfilPage), affichée entre le calendrier et la progression
}

// Un jour affiché dans le calendrier
interface CalendarDay {
  id: string;
  iso: string;          // "2026-11-27" (date locale, clé des séances faites)           // identifiant unique du jour (sert à la sélection)
  date: string;         // "5 Déc"
  dayOfMonth: number;   // 5
  dayName: string;      // "Jeudi"
  isToday: boolean;
  weekNumber: number;
  isPast: boolean;      // jour déjà passé (grisé)
}

// "Mercredi" → "mercredi", accents retirés : pour comparer les jours quel que soit l'écriture
const normalizeDay = (day: string) => day.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Conversions des valeurs enregistrées vers les types du plan (avec valeurs par défaut)
const inferGoal = (distance?: string | number): Goal => {
  const parsed = typeof distance === "number" ? distance : Number.parseFloat(String(distance ?? "").replace(",", "."));
  if (!Number.isFinite(parsed)) return 21;
  if (parsed <= 5) return 5;
  if (parsed <= 10) return 10;
  if (parsed <= 21.1) return 21;
  return 42;
};

const inferLevel = (level?: number): Level => {
  if (level === 3) return "advanced";
  if (level === 2) return "intermediate";
  return "beginner";
};

const inferSessions = (sessions?: number): Sessions => {
  if (sessions === 2 || sessions === 3 || sessions === 4 || sessions === 5 || sessions === 6) return sessions;
  return 4;
};

const WEEK_DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const HARD_SESSIONS: SessionType[] = ["Fractionné", "Côtes", "Test VMA"];

// Toutes les façons de choisir k éléments dans une liste (ordre conservé)
const combinations = <T,>(items: T[], k: number): T[][] =>
  k === 0 ? [[]] : items.flatMap((item, i) => combinations(items.slice(i + 1), k - 1).map((rest) => [item, ...rest]));
// Toutes les façons de ranger k éléments de la liste dans un ordre donné
const permutations = <T,>(items: T[], k: number): T[][] =>
  k === 0 ? [[]] : items.flatMap((item, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)], k - 1).map((rest) => [item, ...rest]));

// Place les séances d'une semaine sur les jours disponibles (résultat : jour → séance, dans l'ordre de la semaine).
// - la sortie longue (ou la compète) va sur le jour choisi pour la sortie longue ;
// - les séances dures (fractionné, côtes, test VMA) sont placées en priorité loin de la sortie longue
//   (ni la veille, ni le lendemain) et jamais deux jours de suite ;
// - le lendemain de la sortie longue reste au repos si possible, et les séances sont étalées.
// On teste toutes les répartitions possibles (au plus quelques centaines) et on garde la meilleure.
const assignSessionsToDays = (sessions: Session[], availableDays: string[] = [], longRunDay = ""): Record<string, Session> => {
  const wanted = availableDays.map(normalizeDay);
  let days = WEEK_DAYS.filter((d) => wanted.includes(d));           // ordre de la semaine, pas ordre de saisie
  if (days.length === 0) days = ["lundi", "mercredi", "vendredi", "dimanche"];
  const long = sessions.find((s) => s.type === "Sortie longue" || s.type === "Compète");
  const longDay = days.includes(normalizeDay(longRunDay)) ? normalizeDay(longRunDay) : days[days.length - 1];
  const free = days.filter((d) => d !== longDay);

  const others = sessions.filter((s) => s !== long);
  const hard = others.filter((s) => HARD_SESSIONS.includes(s.type));
  const easy = others.filter((s) => !HARD_SESSIONS.includes(s.type));
  // Pas assez de jours : on garde les séances dures, puis autant de séances faciles que possible
  const count = Math.min(free.length, others.length);
  const hardKept = hard.slice(0, count);
  const easyKept = easy.slice(0, count - hardKept.length);

  const pos = (d: string) => WEEK_DAYS.indexOf(d);
  const isEve = (d: string, of: string) => (pos(d) + 1) % 7 === pos(of);   // d est la veille de « of » (dimanche → lundi compris)
  const adjacent = (a: string, b: string) => isEve(a, b) || isEve(b, a);

  let best: { score: number; plan: Record<string, Session> } | null = null;
  for (const chosen of combinations(free, count)) {
    for (const hardDays of permutations(chosen, hardKept.length)) {
      const easyDays = chosen.filter((d) => !hardDays.includes(d));
      let score = 0;
      for (const d of hardDays) {
        if (long && isEve(d, longDay)) score += 10;        // séance dure la veille de la sortie longue
        if (long && isEve(longDay, d)) score += 8;         // séance dure le lendemain de la sortie longue
      }
      for (const [a, b] of combinations(hardDays, 2)) if (adjacent(a, b)) score += 10;   // deux séances dures de suite
      if (long && chosen.some((d) => isEve(longDay, d))) score += 3;                     // pas de repos après la sortie longue
      const run = long ? [...chosen, longDay] : chosen;
      for (const [a, b] of combinations(run, 2)) if (adjacent(a, b)) score += 1;         // séances collées : on préfère étaler
      // À égalité : séances dures le plus loin possible de la sortie longue (milieu de semaine)
      if (long) for (const d of hardDays) score += 0.1 * (3 - Math.min((pos(d) - pos(longDay) + 7) % 7, (pos(longDay) - pos(d) + 7) % 7));
      if (!best || score < best.score) {
        const plan: Record<string, Session> = {};
        hardDays.forEach((d, i) => { plan[d] = hardKept[i]; });
        easyDays.forEach((d, i) => { plan[d] = easyKept[i]; });
        if (long) plan[longDay] = long;
        best = { score, plan };
      }
    }
  }
  // Résultat rangé dans l'ordre de la semaine
  const plan = best?.plan ?? (long ? { [longDay]: long } : {});
  return Object.fromEntries(WEEK_DAYS.filter((d) => plan[d]).map((d) => [d, plan[d]]));
};



// Composant affiché sur la page profil : allures, liste des semaines du bloc en cours, calendrier
export default function TrainingApp({ user, onUserUpdated, goalCard }: TrainingAppProps) {
  const level = inferLevel(user?.level);
  const goal = inferGoal(user?.distance);
  const sessions = inferSessions(user?.sessionsPerWeek);
  // Jour sélectionné dans le calendrier (null = aujourd'hui)
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);

  // Calendrier : semaines chargées, en décalage par rapport à la semaine en cours (0).
  // Au départ : la précédente, la semaine en cours et la suivante.
  const [weekRange, setWeekRange] = useState({ from: -1, to: 1 });
  const sliderRef = useRef<HTMLDivElement>(null);
  const prependedRef = useRef(0);   // semaines ajoutées à gauche, à compenser dans le défilement
  const loadingRef = useRef(false); // évite de charger plusieurs fois pendant un même glissement
  const scrollEndTimer = useRef<number | undefined>(undefined); // attend la fin du glissement avant de charger

  // Arrête le minuteur si on quitte la page pendant un glissement
  useEffect(() => () => window.clearTimeout(scrollEndTimer.current), []);

  // À l'ouverture : on se place sur la semaine en cours
  useLayoutEffect(() => {
    const el = sliderRef.current;
    if (el) el.scrollLeft = -weekRange.from * el.clientWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Après un chargement à gauche : on replace la vue sur la semaine affichée, qui se retrouve
  // en position « nombre de semaines ajoutées » (on n'ajoute à gauche que depuis la première).
  // Position absolue et non « += » : certains navigateurs recalent déjà la vue d'eux-mêmes
  // (scroll-snap), un décalage relatif s'ajouterait au leur et sauterait une semaine.
  useLayoutEffect(() => {
    const el = sliderRef.current;
    if (el && prependedRef.current) {
      el.scrollLeft = prependedRef.current * el.clientWidth;
      prependedRef.current = 0;
    }
    loadingRef.current = false;
  }, [weekRange]);

  // useEffect(() => {
  //   setLevel(inferLevel(user?.level));
  //   setGoal(inferGoal(user?.distance));
  //   setSessions(inferSessions(user?.sessionsPerWeek));
  //   setVmaInput(user?.vmaDirect?.toString() ?? "15");
  // }, [user?.level, user?.distance, user?.sessionsPerWeek, user?.vmaDirect]);

  const vma = Number(user?.vmaDirect) || 0;
  // Avec une course : prépa course, puis semaine tranquille, puis blocs d'amélioration.
  // Sans course : blocs d'amélioration (13 semaines + 1 semaine tranquille) en continu.
  const hasRace = !!user?.courseDate;
  // Temps visé (min) : celui de l'utilisateur, sinon estimé depuis la VMA. Il dimensionne les sorties longues.
  const toMinutes = (time?: string | null) => {
    if (!time) return undefined;
    const [h, m] = time.split(":").map(Number);
    return h * 60 + (m || 0) || undefined;
  };
  const targetMinutes = toMinutes(user?.targetTime) ?? (vma > 0 ? toMinutes(targetTimeFromVma(goal, vma)) : undefined);
  const coursePlan = generatePlan(level, goal, sessions, vma, "course", 1, targetMinutes);
  // Un plan par bloc d'amélioration (le contenu progresse d'un bloc à l'autre).
  // À partir du bloc 3, seul le fait d'être pair ou impair change : 4 plans au maximum.
  const amelioPlans = new Map<number, Plan>();
  const amelioPlanFor = (block: number) => {
    const key = block <= 2 ? Math.max(1, block) : block % 2 === 1 ? 3 : 4;
    if (!amelioPlans.has(key)) amelioPlans.set(key, generatePlan(level, goal, sessions, vma, "amelioration", key, targetMinutes));
    return amelioPlans.get(key)!;
  };
  const recupWeek = buildRecoveryWeek(level, goal, sessions, vma);
  const getWeekAt = (n: number): Week | null => {
    const slot = locateWeek(n, hasRace, firstWeek, goal);
    if (!slot) return null;
    if (slot.isRecovery) return recupWeek;
    return (slot.mode === "course" ? coursePlan : amelioPlanFor(slot.baseBlock || slot.blocAmelioration)).weeks[slot.weekInBlock - 1];
  };
  const warning = getPlanWarning(level, goal, sessions); // avertissement si trop peu de séances

  // Séances de chaque semaine placées sur les jours disponibles (calculé une fois par semaine affichée)
  const placedWeeks = new Map<Week, Record<string, Session>>();
  const sessionsByDay = (week: Week) => {
    if (!placedWeeks.has(week)) placedWeeks.set(week, assignSessionsToDays(week.sessions, user?.availableDays, user?.longRunDay));
    return placedWeeks.get(week)!;
  };

    // Noms des jours et des mois pour l'affichage
    const today = new Date();
    const days = [
      "Dimanche",
      "Lundi",
      "Mardi",
      "Mercredi",
      "Jeudi",
      "Vendredi",
      "Samedi",
    ];
    const months = [
      "Jan",
      "Fév",
      "Mar",
      "Avr",
      "Mai",
      "Juin",
      "Juil",
      "Aoû",
      "Sep",
      "Oct",
      "Nov",
      "Déc",
    ];

    // Trouver le lundi de la semaine en cours
    const currentDay = today.getDay();
    const daysUntilMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const mondayOfCurrentWeek = new Date(today);
    mondayOfCurrentWeek.setDate(today.getDate() + daysUntilMonday);
    const beginningDate = user!.beginningDate ?? today;
    // console.log(beginningDate);

    // Lundi 00:00 de la semaine d'une date
    function getMonday(date: Date): Date {
      const d = new Date(date);
      const day = d.getDay(); // 0 = dimanche, 1 = lundi
      const diff = day === 0 ? -6 : 1 - day;

      d.setDate(d.getDate() + diff);
      d.setHours(0, 0, 0, 0);

      return d;
    }

    // Nombre de semaines entre deux dates (lundi à lundi)
    function getWeekDifference(
      referenceDate: string | Date,
      targetDate: string | Date,
    ): number {
      const mondayRef = getMonday(new Date(referenceDate));
      const mondayTarget = getMonday(new Date(targetDate));

      const diffMs = mondayTarget.getTime() - mondayRef.getTime();

      // round et pas floor : au passage à l'heure d'été, une semaine dure 1 h de moins
      return Math.round(diffMs / (7 * 24 * 60 * 60 * 1000));
    }
    // Bloc en cours (affiché dans la liste) : avant le début du plan, on montre le premier bloc
    // Semaine de l'inscription dans la numérotation du plan (≤ 1 si la prépa commence plus tard)
    const firstWeek = user?.signupDate ? Math.min(1, getWeekDifference(beginningDate, user.signupDate) + 1) : 1;
    const currentSlot = locateWeek(getWeekDifference(beginningDate, today) + 1, hasRace, firstWeek, goal);
    const blocNumber = currentSlot?.blocAmelioration ?? (hasRace ? 0 : 1);
    const blockTitle = currentSlot?.baseBlock ? `Base n°${currentSlot.baseBlock} (avant la prépa course)`
                     : currentSlot?.mode === "course" && currentSlot.isRecovery ? "Récupération après la course"
                     : blocNumber === 0 ? "Prépa course" : `Bloc d'amélioration n°${blocNumber}`;
    // const referenceDate = "2026-06-14";

    // console.log(
    //   getWeekDifference(referenceDate, "2026-06-14")
    // );
    // console.log(getWeekDifference(beginningDate, today))

    const currentWeekNumber = getWeekDifference(beginningDate, today) + 1;
    const todayMidnight = new Date(today);
    todayMidnight.setHours(0, 0, 0, 0);

    // Les 7 jours d'une semaine, offset = décalage par rapport à la semaine en cours
    const buildWeek = (offset: number): CalendarDay[] =>
      Array.from({ length: 7 }, (_, i) => {
        const date = new Date(mondayOfCurrentWeek);
        date.setDate(mondayOfCurrentWeek.getDate() + offset * 7 + i);
        date.setHours(0, 0, 0, 0);
        return {
          id: date.toDateString(),
          iso: toLocalISO(date),
          date: `${date.getDate()} ${months[date.getMonth()]}`,
          dayOfMonth: date.getDate(),
          dayName: days[date.getDay()],
          isToday: date.toDateString() === today.toDateString(),
          weekNumber: currentWeekNumber + offset,
          isPast: date < todayMidnight,
        };
      });

    const calendarWeeks = Array.from(
      { length: weekRange.to - weekRange.from + 1 },
      (_, i) => buildWeek(weekRange.from + i),
    );

    // Séances faites sur les semaines chargées et les 8 dernières semaines (section « Ma progression ») ;
    // on peut marquer jusqu'au dimanche de la semaine en cours
    const PROGRESS_WEEKS = 8;
    const { workouts, save, remove } = useWorkouts(
      buildWeek(Math.min(weekRange.from, -(PROGRESS_WEEKS - 1)))[0].iso,
      calendarWeeks[calendarWeeks.length - 1][6].iso,
    );
    const currentWeekEnd = buildWeek(0)[6].iso;

    // Titre d'une semaine : « Prépa course · S03 · Affûtage », « Semaine tranquille »…
    const weekLabel = (n: number) => {
      const slot = locateWeek(n, hasRace, firstWeek, goal);
      if (!slot) return "Avant le début du plan";
      if (slot.isRecovery) {
        const total = slot.mode === "course" ? RACE_RECOVERY_WEEKS[goal] : 1;
        return total > 1 ? `Récupération après la course · ${slot.weekInBlock - BLOCK_WEEKS}/${total}` : "Semaine tranquille";
      }
      const bloc = slot.baseBlock ? `Base n°${slot.baseBlock}`
                 : slot.blocAmelioration === 0 ? "Prépa course" : `Bloc n°${slot.blocAmelioration}`;
      const badge = getWeekAt(n)?.badge;
      return `${bloc} · S${String(slot.weekInBlock).padStart(2, "0")}${badge ? ` · ${badge}` : ""}`;
    };

    // Arrivé sur la première ou la dernière semaine chargée : on en charge 1 de plus
    // Jours avant l'inscription : aucune séance (l'utilisateur n'avait pas encore de plan)
    const signupISO = user?.signupDate?.slice(0, 10);
    // Séance prévue un jour donné (undefined = repos, hors plan ou avant l'inscription)
    const sessionOn = (day: CalendarDay) => {
      if (signupISO && day.iso < signupISO) return undefined;
      const planWeek = getWeekAt(day.weekNumber);
      return planWeek ? sessionsByDay(planWeek)[normalizeDay(day.dayName)] : undefined;
    };
    const allDays = calendarWeeks.flat();
    const selectedDay = allDays.find((d) => d.id === (selectedDayId ?? today.toDateString())) ?? allDays.find((d) => d.isToday)!;
    const selectedSession = sessionOn(selectedDay);
    const selectedWeekDays = calendarWeeks.find((w) => w.some((d) => d.id === selectedDay.id)) ?? [];

    // Ma progression : séances prévues / faites et ressentis des 8 dernières semaines (semaine en cours en dernier)
    const progressWeeks: WeekProgress[] = Array.from({ length: PROGRESS_WEEKS }, (_, i) => {
      const weekDays = buildWeek(i - (PROGRESS_WEEKS - 1));
      const plannedDays = weekDays.filter((d) => { const s = sessionOn(d); return s && s.type !== "Repos"; });
      const doneDays = plannedDays.filter((d) => workouts[d.iso]);
      return {
        start: weekDays[0].iso,
        planned: plannedDays.length,
        done: doneDays.length,
        feelings: doneDays.map((d) => workouts[d.iso].feeling).filter((f): f is number => !!f),
        isCurrent: i === PROGRESS_WEEKS - 1,
      };
    });

    const loadMoreWeeksIfAtEdge = () => {
      const el = sliderRef.current;
      if (!el || loadingRef.current) return;
      const index = Math.round(el.scrollLeft / el.clientWidth);
      // Nouvelle semaine affichée : si le jour sélectionné n'en fait pas partie, on sélectionne
      // aujourd'hui (si c'est cette semaine), sinon le premier jour d'entraînement, sinon le lundi
      const visibleWeek = calendarWeeks[index];
      if (visibleWeek && !visibleWeek.some((d) => d.id === selectedDay.id)) {
        const pick = visibleWeek.find((d) => d.isToday) ?? visibleWeek.find((d) => sessionOn(d)) ?? visibleWeek[0];
        setSelectedDayId(pick.id);
      }
      if (index <= 0) {
        loadingRef.current = true;
        prependedRef.current = 1;
        setWeekRange((r) => ({ ...r, from: r.from - 1 }));
      } else if (index >= calendarWeeks.length - 1) {
        loadingRef.current = true;
        setWeekRange((r) => ({ ...r, to: r.to + 1 }));
      }
    };
    // On attend la fin du glissement (150 ms sans défilement) avant de charger :
    // décaler le défilement pendant l'animation la faisait repartir plusieurs semaines en arrière.
    const handleScroll = () => {
      window.clearTimeout(scrollEndTimer.current);
      scrollEndTimer.current = window.setTimeout(loadMoreWeeksIfAtEdge, 150);
    };
    const slide = (direction: 1 | -1) =>
      sliderRef.current?.scrollBy({ left: direction * sliderRef.current.clientWidth, behavior: "smooth" });


    // Bandeau de la semaine : une colonne par jour (initiale, date, pastille de la couleur de la séance)
    const renderWeek = (weekDays: CalendarDay[]) =>
      weekDays.map((day) => {
        const session = sessionOn(day);
        return (
          <button
            type="button"
            key={day.id}
            onClick={() => setSelectedDayId(day.id)}
            className={`stripDay ${day.isToday ? "today" : ""} ${day.isPast ? "previous" : ""} ${day.id === selectedDay.id ? "selected" : ""}`}
            aria-label={`${day.dayName} ${day.date}${session ? ` : ${session.type}` : " : repos"}`}
            aria-pressed={day.id === selectedDay.id}
          >
            <span className="stripDayName">{day.dayName.slice(0, 1)}</span>
            <span className="stripDayDate">{day.dayOfMonth}</span>
            {/* Pastille de la séance, remplacée par une coche de la même couleur une fois faite */}
            {session && workouts[day.iso]
              ? <span className="stripCheck" style={{ color: SESSION_COLORS[session.type] }}>✓</span>
              : <span className="stripDot" style={{ background: session ? SESSION_COLORS[session.type] : "transparent" }} />}
          </button>
        );
      });





  return (
    <div style={{ minHeight: "100vh", background: "#0F0F0F", color: "#F0F0F0", fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* En-tête : titre et bloc en cours */}
      <div style={{ borderBottom: "1px solid #1E1E1E" }}>
        <div style={{ maxWidth: "920px", margin: "0 auto", padding: "20px 16px", display: "flex", alignItems: "center", gap: "12px", boxSizing: "border-box" }}>
          <span style={{ fontSize: "22px" }}>🏃</span>
          <div>
            <h1 style={{ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.02em" }}>Plan d'entraînement</h1>
            <p style={{ margin: 0, fontSize: "12px", color: "#555" }}>{blockTitle} · Allures personnalisées par VMA</p>
          </div>
        </div>
      </div>


        {/* Calendrier : bandeau de la semaine (on glisse ou flèches pour changer de semaine),
            puis la carte de la séance du jour sélectionné */}
        <section className="calendarSection">
          <div className="calendarNav">
            <button type="button" onClick={() => slide(-1)} aria-label="Semaine précédente">◀</button>
            <button type="button" onClick={() => slide(1)} aria-label="Semaine suivante">▶</button>
          </div>
          <div className="calendarSlider" ref={sliderRef} onScroll={handleScroll}>
            {calendarWeeks.map((weekDays) => (
              <div className="calendarSlide" key={weekDays[0].weekNumber}>
                <p className="calendarWeekHeader">
                  {weekLabel(weekDays[0].weekNumber)} · {weekDays[0].date} – {weekDays[6].date}
                </p>
                <div className="calendarStrip">{renderWeek(weekDays)}</div>
              </div>
            ))}
          </div>

          {/* Carte du jour sélectionné */}
          <div className="dayCard" style={{ borderLeftColor: selectedSession ? SESSION_COLORS[selectedSession.type] : "#2A2A2A" }}>
            <p className="dayCardDate">
              {selectedDay.isToday ? "Aujourd'hui · " : ""}{selectedDay.dayName} {selectedDay.date}
            </p>
            {selectedSession ? (
              <>
                <p className="dayCardType" style={{ color: SESSION_COLORS[selectedSession.type] }}>
                  {SESSION_ICONS[selectedSession.type]} {selectedSession.type}
                </p>
                <p className="dayCardDetail">{selectedSession.detail}</p>
                {selectedSession.duration && <p className="dayCardDuration">{selectedSession.duration}</p>}
                {selectedSession.paces && selectedSession.paces.length > 0 && (
                  <div className="dayCardPaces">
                    {selectedSession.paces.map((pace, j) => (
                      <span key={j} className="dayCardPace">
                        <span style={{ color: "#777" }}>{pace.label} · </span>
                        <span style={{ color: "#F0F0F0", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                          {pace.minPace === pace.maxPace ? pace.minPace : `${pace.minPace} – ${pace.maxPace}`}
                        </span>
                        <span style={{ color: "#555" }}> /km</span>
                      </span>
                    ))}
                  </div>
                )}
                {/* Test VMA du jour ou déjà passé : saisie du résultat directement dans la carte */}
                {selectedSession.type === "Test VMA" && (selectedDay.isToday || selectedDay.isPast) && user?._id && onUserUpdated && (
                  <VmaTestInput userId={user._id} distance={Number(user.distance) || undefined} onSaved={onUserUpdated} />
                )}
                {/* Séance faite : marquage (jusqu'au dimanche de la semaine en cours) et ressenti */}
                {selectedSession.type !== "Repos" && (
                  <WorkoutDone
                    done={workouts[selectedDay.iso]}
                    canMark={selectedDay.iso <= currentWeekEnd}
                    onMark={(feeling) => save(selectedDay.iso, selectedSession.type, feeling)}
                    onRemove={() => remove(selectedDay.iso)}
                  />
                )}
              </>
            ) : (
              <p className="dayCardDetail" style={{ color: "#777" }}>
                {getWeekAt(selectedDay.weekNumber) ? "Repos — pas de séance prévue" : "Pas de séance : en dehors du plan"}
              </p>
            )}
          </div>

          {/* Séances de la semaine affichée : une ligne par jour d'entraînement (clic = afficher ce jour) */}
          <div className="weekList">
            {/* Titre avec le nombre de séances faites dans la semaine affichée */}
            <p className="weekListTitle">
              Séances de la semaine · {selectedWeekDays.filter((d) => sessionOn(d) && workouts[d.iso]).length}/{selectedWeekDays.filter((d) => sessionOn(d) && sessionOn(d)!.type !== "Repos").length} faites
            </p>
            {selectedWeekDays.map((day) => {
              const session = sessionOn(day);
              if (!session) return null;
              return (
                <button
                  type="button"
                  key={day.id}
                  onClick={() => setSelectedDayId(day.id)}
                  className={`weekListRow ${day.id === selectedDay.id ? "selected" : ""}`}
                >
                  <span className="stripDot" style={{ background: SESSION_COLORS[session.type] }} />
                  <span className="weekListDay">{day.dayName.slice(0, 3)} {day.dayOfMonth}</span>
                  <span className="weekListType" style={{ color: SESSION_COLORS[session.type] }}>{session.type}</span>
                  {workouts[day.iso] && <span className="weekListCheck" aria-label="faite">✓</span>}
                  <span className="weekListDetail">{session.type === "EF" ? session.duration : session.detail}</span>
                </button>
              );
            })}
          </div>
          {/* Mon objectif (fourni par ProfilPage), puis ma progression */}
          {goalCard}
          {/* Ma progression : régularité des 8 dernières semaines et chiffres clés */}
          <ProgressSection weeks={progressWeeks} vmaHistory={user?.vmaHistory} />
          {/* Avertissement et allures de référence : mêmes marges que la carte du jour (gérées par la section) */}
          <div style={{ marginTop: "16px" }}>

        {/* Avertissement (ex : trop peu de séances pour un marathon) */}
        {warning && (
          <div style={{ background: "#F59E0B11", border: "1px solid #F59E0B55", borderRadius: "10px", padding: "12px 16px", marginBottom: "20px", fontSize: "13px", color: "#F59E0B" }}>
            ⚠️ {warning}
          </div>
        )}

      </div>
        </section>
    </div>
    
  );
}