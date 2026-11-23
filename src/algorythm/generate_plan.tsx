// Générateur du plan d'entraînement + affichage (composant TrainingApp, utilisé par ProfilPage).
// 1. TYPES      : forme des données (séance, semaine, plan)
// 2. CALCULS VMA : conversion VMA → allures et temps de course
// 3. ALGORITHM  : listes de séances et construction des semaines / blocs
// 4. UI         : liste des semaines du bloc en cours + calendrier horizontal
import { useLayoutEffect, useRef, useState } from "react";
import { RACE_PCT } from "../utils/vma";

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
export const speedToPace = (speedKmh: number): string => {
  const secsPerKm = Math.round(3600 / speedKmh);
  const mins      = Math.floor(secsPerKm / 60);
  const secs      = secsPerKm % 60;
  return `${mins}min ${String(secs).padStart(2, "0")}`;
};

// Calcule le temps pour parcourir une distance à une vitesse donnée
export const timeForDistance = (distanceKm: number, speedKmh: number): string => {
  const totalSecs = Math.round((distanceKm / speedKmh) * 3600);
  const hours     = Math.floor(totalSecs / 3600);
  const mins      = Math.floor((totalSecs % 3600) / 60);
  const secs      = totalSecs % 60;
  if (hours > 0) return `${hours}h${String(mins).padStart(2, "0")}min${String(secs).padStart(2, "0")}`;
  return `${mins}min${String(secs).padStart(2, "0")}`;
};

// Génère un PaceRange à partir d'un % min et max de VMA
export const calcPace = (vma: number, pctMin: number, pctMax: number, label: string): PaceRange => {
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
const getPaces = (vma: number, type: SessionType, goal: Goal, level: Level, allure?: string[]): PaceRange[] => {
  if (!vma || vma <= 0) return [];
  const racePct = RACE_PCT[level][goal];
  switch (type) {
    case "EF":
      return [calcPace(vma, 0.65, 0.70, "EF (65–70% VMA)")];
    case "Footing léger":
      return [calcPace(vma, 0.65, 0.70, "EF (65–70% VMA)")];
    case "Fractionné":
      return (allure ?? []).map((a) => {
        const pct = parseFloat(a) / 100; // "93%" → 0.93
        return calcPace(vma, pct, pct, a);
      });
    case "Côtes":
      return [calcPace(vma, 0.95, 1.05, "Côtes (95–105% VMA)")];
    case "Sortie longue":
    {
      const ef = calcPace(vma, 0.65, 0.70, "EF (65–70% VMA)");
      return allure?.length
        ? [ef, calcPace(vma, racePct, racePct, `Blocs allure ${GOAL_NAME[goal]}`)]
        : [ef];
    }
    case "Compète":
      return [calcPace(vma, racePct, racePct,
        `Allure cible ${GOAL_NAME[goal]} (${Math.round(racePct * 100)}% VMA)`)];
    default:
      return [];
  }
};

// Temps estimé pour la compétition selon la VMA
export const getRaceTime = (vma: number, goal: Goal, level: Level): string => {
  if (!vma || vma <= 0) return "";
  const pct = RACE_PCT[level][goal];
  const dist = goal === 5 ? 5 : goal === 10 ? 10 : goal === 21 ? 21.1 : 42.195;
  return timeForDistance(dist, vma * pct);
};

// ─────────────────────────────────────────────────────────────────────────────
// ALGORITHM
// ─────────────────────────────────────────────────────────────────────────────

// Séances de fractionné par distance, une par semaine (index 0 = semaine 1).
// allure = % de VMA de chaque répétition.
const FRACTIONNÉS: Record<Goal, Omit<Session, "paces">[]> = {
  5: [
    { type: "Fractionné", detail: "10 × 200m",            duration: "récup 45sec",  allure: ["100%"] },
    { type: "Fractionné", detail: "8 × 400m",             duration: "récup 1min15", allure: ["100%"] },
    { type: "Fractionné", detail: "10 × 300m",            duration: "récup 1min",   allure: ["102%"] },
    { type: "Fractionné", detail: "6 × 400m",             duration: "récup 1min15", allure: ["100%"] },
    { type: "Fractionné", detail: "5 × 800m",             duration: "récup 2min",   allure: ["95%"] },
    { type: "Fractionné", detail: "2 séries de 8 × 200m", duration: "récup 30sec, 3min entre les séries", allure: ["105%"] },
    { type: "Fractionné", detail: "6 × 600m",             duration: "récup 1min30", allure: ["98%"] },
    { type: "Fractionné", detail: "6 × 400m",             duration: "récup 1min15", allure: ["100%"] },
    { type: "Fractionné", detail: "12 × 300m",            duration: "récup 1min",   allure: ["102%"] },
    { type: "Fractionné", detail: "5 × 1000m",            duration: "récup 2min",   allure: ["95%"] },
    { type: "Fractionné", detail: "3 × 1600m",            duration: "récup 2min30", allure: ["93%"] },
    { type: "Fractionné", detail: "6 × 400m",             duration: "récup 1min30", allure: ["100%"] },
    { type: "Fractionné", detail: "10 × 200m",            duration: "récup 45sec",  allure: ["100%"] },
  ],
  10: [
  { type: "Fractionné", detail: "2 séries de 7 x 200m ", duration: "récup 3min", allure: ["100%"] },
  { type: "Fractionné", detail: "6 x 800m", duration: "récup 1min30", allure: ["93%"] },
  { type: "Fractionné", detail: "10 x 300m", duration: "récup 1min15", allure: ["105%"] },
  { type: "Fractionné", detail: "8 x 400m", duration: "récup 1min45", allure: ["105%"] },
  { type: "Fractionné", detail: "5 x 1000m", duration: "récup 2min", allure: ["93%"] },
  { type: "Fractionné", detail: "3 × 2000m", duration: "récup 3min", allure: ["93%"] },
  { type: "Fractionné", detail: "2 × 2000m", duration: "récup 2min30", allure: ["93%"] },
  { type: "Fractionné", detail: "6 x 500m", duration: "récup 1min45", allure: ["100%"] },
  { type: "Fractionné", detail: "4 × 1500m", duration: "récup 2min30", allure: ["93%"] },
  { type: "Fractionné", detail: "2 × 3000m", duration: "récup 3min", allure: ["90%"] },
  { type: "Fractionné", detail: "600m / 500m / 400m / 300m / 200m / 100m", duration: "récup 1min30 / 1min15 / 1min / 45sec / 30sec", allure: ["96%", "100%", "100%", "105%", "108%", "110%"] },
  { type: "Fractionné", detail: "3 x (1000m recup 500m)", duration: "récup 1min30 puis 3min", allure: ["93%", "100%"] },
  { type: "Fractionné", detail: "10 x 200m", duration: "récup 50sec", allure: ["110%"] },
],
  21: [
  { type: "Fractionné", detail: "7 × 800m", duration: "récup 1min30", allure: ["90%"] },
  { type: "Fractionné", detail: "7 × 1000m", duration: "récup 1min45", allure: ["90%", "93%"] },
  { type: "Fractionné", detail: "5 × 1500m", duration: "récup 2min15", allure: ["90%"] },
  { type: "Fractionné", detail: "4 × 1200m", duration: "récup 1min45", allure: ["98%"] },
  { type: "Fractionné", detail: "2 série de 6 × 200m", duration: "récup 100m et 3min entre les séries", allure: ["105%"] },
  { type: "Fractionné", detail: "8 × 800m", duration: "récup 2min", allure: ["93%"] },
  { type: "Fractionné", detail: "2 × 3000m", duration: "récup 3min", allure: ["93%"] },
  { type: "Fractionné", detail: "6 × 500m", duration: "récup 1min10", allure: ["98%"] },
  { type: "Fractionné", detail: "2 × 4000m", duration: "récup 3min", allure: ["87%"] },
  { type: "Fractionné", detail: "8 × 1000m", duration: "récup 1min à 1min30", allure: ["96%"] },
  { type: "Fractionné", detail: "4 × 2000m", duration: "récup 2min", allure: ["85%", "90%"] },
  { type: "Fractionné", detail: "3 × 3000m", duration: "récup 400m", allure: ["85%", "90%"] },
  { type: "Fractionné", detail: "8 × 600m", duration: "récup 200m", allure: ["90%"] },
],
  42: [
  { type: "Fractionné", detail: "4 × 1500m", duration: "récup 2min", allure: ["93%"] },
  { type: "Fractionné", detail: "3000 / 2000 / 2000", duration: "récup 2min", allure: ["87%", "93%", "96%"] },
  { type: "Fractionné", detail: "7 × 1000m", duration: "récup 1min30", allure: ["93%", "98%"] },
  { type: "Fractionné", detail: "3 × 2000m", duration: "récup 3min", allure: ["93%"] },
  { type: "Fractionné", detail: "5000 / 2000 / 1000", duration: "récup 2min", allure: ["85%", "93%", "96%"] },
  { type: "Fractionné", detail: "8 × 800m", duration: "récup 2min", allure: ["96%"] },
  { type: "Fractionné", detail: "2 × 3000m", duration: "récup 3min", allure: ["93%"] },
  { type: "Fractionné", detail: "6 × 500m", duration: "récup 1min10", allure: ["98%"] },
  { type: "Fractionné", detail: "2 × 4000m", duration: "récup 3min", allure: ["85%", "90%"] },
  { type: "Fractionné", detail: "8 × 1000m", duration: "récup 1min à 1min30", allure: ["96%"] },
  { type: "Fractionné", detail: "14 × 400m", duration: "récup 1min15", allure: ["98%"] },
  { type: "Fractionné", detail: "4 × 800m", duration: "récup 1min à 1min30", allure: ["96%"] },
  { type: "Fractionné", detail: "2 × 5min", duration: "récup 1min", allure: ["90%"] },
],
};

// Séances de côtes, une nouvelle toutes les 3 semaines
const CÔTES: Omit<Session, "paces">[] = [
  { type: "Côtes", detail: "15 × 20 sec", duration: "récup : trot en descente" },
  { type: "Côtes", detail: "2 séries de 6 × 30 sec", duration: "récup : trot en descente" },
  { type: "Côtes", detail: "4 séries de 30 / 20 / 10 sec", duration: "récup : trot en descente" },
  { type: "Côtes", detail: "10 × 40 sec", duration: "récup : trot en descente" },
  { type: "Côtes", detail: "4 × 100 / 300 / 200m", duration: "récup : trot en descente" },
];

// Séances de fractionné débutant, de la semaine 4 à 13 (introduction progressive)
const FRACTIONNÉS_DÉBUTANT: Omit<Session, "paces">[] = [
  { type: "Fractionné", detail: "8 × 30sec / 30sec",  duration: "récup 30sec trot", allure: ["100%"] },
  { type: "Fractionné", detail: "10 × 30sec / 30sec", duration: "récup 30sec trot", allure: ["100%"] },
  { type: "Fractionné", detail: "6 × 1min / 1min",    duration: "récup 1min trot",  allure: ["95%"] },
  { type: "Fractionné", detail: "8 × 1min / 1min",    duration: "récup 1min trot",  allure: ["95%"] },
  { type: "Fractionné", detail: "5 × 2min",           duration: "récup 1min30 trot", allure: ["93%"] },
  { type: "Fractionné", detail: "6 × 2min",           duration: "récup 1min30 trot", allure: ["93%"] },
  { type: "Fractionné", detail: "4 × 3min",           duration: "récup 2min trot",  allure: ["90%"] },
  { type: "Fractionné", detail: "5 × 3min",           duration: "récup 2min trot",  allure: ["90%"] },
  { type: "Fractionné", detail: "6 × 1min / 1min (affûtage)", duration: "récup 1min trot", allure: ["95%"] },
];
const DÉBUTANT_FRACTIONNÉ_DÈS_SEMAINE = 4;

// Part des répétitions conservée selon le niveau
const REPS_FACTOR: Record<Level, number> = { beginner: 0.6, intermediate: 0.8, advanced: 1 };

// Réduit le premier "N ×" / "N x" d'une séance (minimum 2 répétitions)
const scaleReps = (s: Omit<Session, "paces">, factor: number): Omit<Session, "paces"> => {
  if (factor >= 1) return s;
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
const SORTIES_LONGUES: Record<Goal, Omit<Session, "paces">[]> = {
  5: [
    { type: "Sortie longue", detail: "45min EF" },
    { type: "Sortie longue", detail: "50min EF" },
    { type: "Sortie longue", detail: "50min EF + 6 × 100m progressif" },
    { type: "Sortie longue", detail: "45min EF (semaine allégée)" },
    { type: "Sortie longue", detail: "55min EF" },
    { type: "Sortie longue", detail: "1h00 EF + 8 × 100m progressif" },
    { type: "Sortie longue", detail: "1h00 — 3 × 5min allure cible", duration: "récup 2min", allure: ["5km"] },
    { type: "Sortie longue", detail: "50min EF (semaine allégée)" },
    { type: "Sortie longue", detail: "1h05 EF" },
    { type: "Sortie longue", detail: "1h00 — 4 × 5min allure cible", duration: "récup 2min", allure: ["5km"] },
    { type: "Sortie longue", detail: "1h10 EF + 8 × 100m progressif" },
    { type: "Sortie longue", detail: "50min EF dont 2 × 5min allure cible", duration: "récup 2min", allure: ["5km"] },
    { type: "Compète",       detail: "Compète 5km" },
  ],
  10: [
    { type: "Sortie longue", detail: "1h00 EF" },
    { type: "Sortie longue", detail: "1h10 EF" },
    { type: "Sortie longue", detail: "1h10 — 3 × 8min allure cible", duration: "récup 3min", allure: ["10km"] },
    { type: "Sortie longue", detail: "1h10 EF (semaine allégée)" },
    { type: "Sortie longue", detail: "30min EF + 10 × 100m progressif" },
    { type: "Sortie longue", detail: "1h20 — 3 × 10min allure cible", duration: "récup 3min", allure: ["10km"] },
    { type: "Sortie longue", detail: "1h30 EF" },
    { type: "Sortie longue", detail: "1h00 EF (semaine allégée)" },
    { type: "Sortie longue", detail: "1h20 — 4 × 8min allure cible", duration: "récup 2min", allure: ["10km"] },
    { type: "Sortie longue", detail: "1h30 EF" },
    { type: "Sortie longue", detail: "Prog 10min + 20min rythmé + 50min EF", allure: ["10km"] },
    { type: "Sortie longue", detail: "1h10 EF dont 10min allure cible", allure: ["10km"] },
    { type: "Compète",       detail: "Compète 10km" },
  ],
  21: [
    { type: "Sortie longue", detail: "1h15 EF", },
    { type: "Sortie longue", detail: "1h30 EF" },
    { type: "Sortie longue", detail: "1h45 — 4 × 15min allure cible", duration: "récup 3min", allure: ["21km"] },
    { type: "Sortie longue", detail: "1h30 EF (semaine allégée)" },
    { type: "Sortie longue", detail: "1h30 progressive — 20 dernières min allure cible", allure: ["21km"] },
    { type: "Sortie longue", detail: "1h50 — 3 × 20min allure cible", duration: "récup 3min", allure: ["21km"] },
    { type: "Sortie longue", detail: "2h00 EF", },
    { type: "Sortie longue", detail: "1h30 EF (semaine allégée)" },
    { type: "Sortie longue", detail: "2h00 — 4 × 15min allure cible", duration: "récup 3min", allure: ["21km"] },
    { type: "Sortie longue", detail: "Prog 10min + 35min rythmé + 35min rythmé 2h15", allure: ["21km"] },
    { type: "Sortie longue", detail: "Prog 10min + 20min + 50min + 20min très rythmé 2h30", allure: ["21km"] },
    { type: "Sortie longue", detail: "1h30 EF dont 2 × 10min allure cible", duration: "récup 3min", allure: ["21km"] },
    { type: "Compète",       detail: "Compète Semi" },
  ],
  42: [
    { type: "Sortie longue", detail: "1h30 EF" },
    { type: "Sortie longue", detail: "1h45 EF" },
    { type: "Sortie longue", detail: "2h00 — 4 × 15min allure cible", duration: "récup 3min", allure: ["42km"] },
    { type: "Sortie longue", detail: "1h45 (semaine allégée)" },
    { type: "Sortie longue", detail: "Parcours Marathon 2h15" },
    { type: "Sortie longue", detail: "2h10 — 3 × 20min allure cible", duration: "récup 3min", allure: ["42km"] },
    { type: "Sortie longue", detail: "2h20 EF" },
    { type: "Sortie longue", detail: "1h45 EF (semaine allégée)" },
    { type: "Sortie longue", detail: "2h30 — 4 × 15min allure cible", duration: "récup 3min", allure: ["42km"] },
    { type: "Sortie longue", detail: "Prog 10min + 2 × 25min rythmé + 30min très rythmé 2h20", allure: ["42km"] },
    { type: "Sortie longue", detail: "Prog 10min + 20min + 50min + 20min très rythmé 2h30", allure: ["42km"] },
    { type: "Sortie longue", detail: "1h45 EF dont 3 × 10min allure cible", duration: "récup 3min", allure: ["42km"] },
    { type: "Compète",       detail: "Compète Marathon" },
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

const getEFMinutes = (base: number, week: number, goal: Goal, level: Level, mode: PlanMode = "course"): string => {
  const prog = Math.min(Math.floor((week - 1) / 3) * 10, 30);
  const raw = (base + prog) * EF_GOAL_FACTOR[goal] * getWeekLoad(week, level, goal, mode);
  const minutes = Math.max(20, Math.round(raw / 5) * 5);
  return `${minutes}min`;
};
const getEFDuration  = (level: Level, week: number, goal: Goal, mode: PlanMode = "course") =>
  getEFMinutes(level === "beginner" ? 30 : level === "intermediate" ? 45 : 60, week, goal, level, mode);
const getEFDuration2 = (level: Level, week: number, goal: Goal, mode: PlanMode = "course") =>
  getEFMinutes(level === "beginner" ? 20 : level === "intermediate" ? 30 : 45, week, goal, level, mode);

// Fin de bloc d'amélioration : sortie longue en EF à la place de la compète
const SORTIE_FIN_DE_BLOC: Record<Goal, Omit<Session, "paces">> = {
  5:  { type: "Sortie longue", detail: "1h10 EF — fin de bloc" },
  10: { type: "Sortie longue", detail: "1h30 EF — fin de bloc" },
  21: { type: "Sortie longue", detail: "2h00 EF — fin de bloc" },
  42: { type: "Sortie longue", detail: "2h20 EF — fin de bloc" },
};

// Construit les séances d'une semaine : choisit fractionné, côtes, EF et sortie longue,
// les adapte au niveau et à la charge de la semaine, puis les répartit selon le nombre de séances.
const buildWeekSessions = (
  week: number, level: Level, goal: Goal,
  sessionsPerWeek: Sessions, vma: number, mode: PlanMode = "course"
): Session[] => {
  const withPaces = (s: Omit<Session, "paces">): Session => ({
    ...s,
    paces: getPaces(vma, s.type, goal, level, s.allure),
  });
  // console.log("withPaces Fractionné ", withPaces(FRACTIONNÉS[goal][Math.min(week - 1, FRACTIONNÉS[goal].length - 1)]))
  // console.log("withPaces EF ", withPaces({ type: "EF",           detail: "Endurance fondamentale", duration: getEFDuration(level, week) }))
  // console.log("withPaces Sortie longue ", withPaces(SORTIES_LONGUES[goal][Math.min(week - 1, 12)]))

  const ef           = withPaces({ type: "EF",           detail: "Endurance fondamentale", duration: getEFDuration(level, week, goal, mode) });
  const ef2          = withPaces({ type: "EF",           detail: "Endurance fondamentale", duration: getEFDuration2(level, week, goal, mode) });
  const footingLeger = withPaces({ type: "Footing léger",detail: "Footing léger 30-40min" });
  // Mode amélioration : pas d'affûtage, S12-S13 reprennent les séances de S10-S11
  const contentWeek  = mode === "amelioration" && week >= 12 ? week - 2 : week;
  const load         = getWeekLoad(week, level, goal, mode);
  const factor       = REPS_FACTOR[level] * load;
  const fractionné   = withPaces(scaleReps(FRACTIONNÉS[goal][Math.min(contentWeek - 1, FRACTIONNÉS[goal].length - 1)], factor));
  const côte         = withPaces(scaleReps(CÔTES[Math.min(Math.floor((contentWeek - 1) / 3), CÔTES.length - 1)], factor));
  const sortiePlan   = mode === "amelioration" && week === 13
                     ? SORTIE_FIN_DE_BLOC[goal]
                     : SORTIES_LONGUES[goal][Math.min(contentWeek - 1, 12)];

  let sortie: Session;
  if (level === "beginner" && sortiePlan.type !== "Compète") {
    const { base, max, step } = SORTIE_LONGUE_DÉBUTANT[goal];
    const minutes = Math.round((Math.min(base + step * (week - 1), max) * load) / 5) * 5;
    sortie = withPaces({ type: "Sortie longue", detail: `${formatMinutes(minutes)} EF` });
  } else {
    sortie = withPaces(scaleReps(sortiePlan, factor));
  }

  const fractionnéDébutant = withPaces(
    scaleReps(FRACTIONNÉS_DÉBUTANT[Math.max(0, Math.min(contentWeek - DÉBUTANT_FRACTIONNÉ_DÈS_SEMAINE, FRACTIONNÉS_DÉBUTANT.length - 1))], load)
  );
  const rappelAllure = withPaces({
    type: "Fractionné", detail: "20min EF + 4 × 1min allure course", duration: "récup 1min trot",
    allure: [`${Math.round(RACE_PCT[level][goal] * 100)}%`],
  });
  const semaineCourse = mode === "course" && week === 13;
  const semaineTestVma = mode === "amelioration" && week === VMA_TEST_WEEK[level];
  const testVma      = withPaces({
    type: "Test VMA", detail: "20min EF + demi-Cooper : 6min le plus loin possible à allure régulière + 10min retour au calme",
    duration: "Note la distance (km) et saisis-la dans tes préférences pour mettre à jour tes allures",
  });
  const exercice     = semaineCourse ? rappelAllure
                     : semaineTestVma ? testVma
                     : level !== "beginner" ? fractionné
                     : week >= DÉBUTANT_FRACTIONNÉ_DÈS_SEMAINE ? fractionnéDébutant
                     : footingLeger;
  // Max 2 séances dures par semaine : si la sortie longue contient des blocs
  // à allure cible, les côtes sont remplacées par un footing léger.
  const sortieDure   = !!sortiePlan.allure?.length;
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
  const pace = (s: Omit<Session, "paces">): Session => ({ ...s, paces: getPaces(vma, s.type, goal, level) });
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
export const generatePlan = (level: Level, goal: Goal, sessionsPerWeek: Sessions, vma: number, mode: PlanMode = "course"): Plan => ({
  id      : `${mode}-${level}-${goal}-${sessionsPerWeek}-${vma}`,
  level, goal, sessions: sessionsPerWeek,
  weeks   : Array.from({ length: 13 }, (_, i) => {
    const w = i + 1;
    return {
      week    : w,
      sessions: buildWeekSessions(w, level, goal, sessionsPerWeek, vma, mode),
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

// n = numéro de semaine depuis le début du plan (1 = première semaine). null avant le début.
export const locateWeek = (n: number, hasRace: boolean) => {
  if (n < 1) return null;
  const cycle = Math.floor((n - 1) / CYCLE_WEEKS);           // 0 = premier bloc
  const weekInBlock = ((n - 1) % CYCLE_WEEKS) + 1;           // 1 à 14
  const mode: PlanMode = cycle === 0 && hasRace ? "course" : "amelioration";
  const blocAmelioration = hasRace ? cycle : cycle + 1;      // n° du bloc d'amélioration (0 = prépa course)
  return { cycle, weekInBlock, mode, isRecovery: weekInBlock === CYCLE_WEEKS, blocAmelioration };
};

// Combinaisons objectif / niveau / séances jugées insuffisantes
export const getPlanWarning = (level: Level, goal: Goal, sessions: Sessions): string | null => {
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

// const GOAL_LABELS: Record<Goal, string> = {
//   "10km": "10 km", "semi": "Semi-marathon", "marathon": "Marathon",
// };
// const LEVEL_LABELS: Record<Level, string> = {
//   "beginner": "Débutant", "intermediate": "Intermédiaire", "advanced": "Avancé",
// };

// const btn = (active: boolean) => ({
//   padding: "8px 12px",
//   background: active ? "#F0F0F0" : "transparent",
//   color: active ? "#0F0F0F" : "#888",
//   border: `1px solid ${active ? "#F0F0F0" : "#2A2A2A"}`,
//   borderRadius: "6px",
//   cursor: "pointer",
//   fontSize: "13px",
//   textAlign: "left" as const,
//   fontWeight: active ? 500 : 400,
//   transition: "all 0.15s",
//   width: "100%",
// });

// Données de l'utilisateur nécessaires au plan (venant de GET /users/:id)
interface TrainingAppProps {
  user?: {
    vmaDirect?: number;
    sessionsPerWeek?: number;
    level?: number;
    distance?: string | number;
    availableDays?: string[];
    longRunDay?: string;
    courseDays?: string[];
    beginningDate?: string;
    courseDate?: string;
  };
}

// Un jour affiché dans le calendrier
interface CalendarDay {
  date: string;
  dayName: string;
  isToday: boolean;
  isAvailable: boolean; // jour coché comme disponible
  isCourseDay: boolean; // jour où une séance est prévue
  weekNumber: number;
  isPast: boolean; // jour déjà passé (grisé)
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

// Jours de séance dans l'ordre de la semaine d'entraînement : celle-ci commence le lendemain
// de la sortie longue, pour que la sortie longue soit la dernière séance (comme dans buildWeekSessions)
const getTrainingDays = (courseDays?: string[], longRunDay?: string): string[] => {
  const weekOrder = [
    "lundi",
    "mardi",
    "mercredi",
    "jeudi",
    "vendredi",
    "samedi",
    "dimanche",
  ];

  const normalizedLongRunDay = normalizeDay(longRunDay ?? "");
  const days = [
    ...(courseDays ?? []).map((day) => normalizeDay(day)),
    normalizedLongRunDay,
  ].filter(Boolean);

  const uniqueDays = Array.from(new Set(days));

  if (uniqueDays.length === 0) {
    return ["lundi", "mercredi", "vendredi", "dimanche"];
  }

  if (!normalizedLongRunDay) {
    return uniqueDays.sort((a, b) => weekOrder.indexOf(a) - weekOrder.indexOf(b));
  }

  const longRunIndex = weekOrder.indexOf(normalizedLongRunDay);
  const orderedDays = [
    ...weekOrder.filter((day) => weekOrder.indexOf(day) > longRunIndex),
    ...weekOrder.filter((day) => weekOrder.indexOf(day) <= longRunIndex),
  ].filter((day) => uniqueDays.includes(day));

  return orderedDays;
};



// Composant affiché sur la page profil : allures, liste des semaines du bloc en cours, calendrier
export default function TrainingApp({ user }: TrainingAppProps) {
  const level = inferLevel(user?.level);
  const goal = inferGoal(user?.distance);
  const sessions = inferSessions(user?.sessionsPerWeek);
  // undefined = semaine en cours ouverte par défaut, null = tout fermé
  const [activeWeek, setActiveWeek] = useState<number | null | undefined>(undefined);

  // Calendrier : semaines chargées, en décalage par rapport à la semaine en cours (0)
  const [weekRange, setWeekRange] = useState({ from: -1, to: 3 });
  const sliderRef = useRef<HTMLDivElement>(null);
  const prependedRef = useRef(0);   // semaines ajoutées à gauche, à compenser dans le défilement
  const loadingRef = useRef(false); // évite de charger plusieurs fois pendant un même glissement

  // À l'ouverture : on se place sur la semaine en cours
  useLayoutEffect(() => {
    const el = sliderRef.current;
    if (el) el.scrollLeft = -weekRange.from * el.clientWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Après un chargement : si on a ajouté à gauche, on décale pour rester sur la même semaine
  useLayoutEffect(() => {
    const el = sliderRef.current;
    if (el && prependedRef.current) {
      el.scrollLeft += prependedRef.current * el.clientWidth;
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
  const coursePlan = generatePlan(level, goal, sessions, vma, "course");
  const amelioPlan = generatePlan(level, goal, sessions, vma, "amelioration");
  const recupWeek = buildRecoveryWeek(level, goal, sessions, vma);
  const getWeekAt = (n: number): Week | null => {
    const slot = locateWeek(n, hasRace);
    if (!slot) return null;
    if (slot.isRecovery) return recupWeek;
    return (slot.mode === "course" ? coursePlan : amelioPlan).weeks[slot.weekInBlock - 1];
  };
  const raceTime = vma > 0 ? getRaceTime(vma, goal, level) : null; // temps estimé en course
  const warning = getPlanWarning(level, goal, sessions); // avertissement si trop peu de séances

  const trainingDays = getTrainingDays(user?.courseDays, user?.longRunDay); // jours de séance, dans l'ordre des séances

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
    const normalizedAvailableDays = (user!.availableDays ?? []).map((day) =>
      day.toLowerCase(),
    );
    // console.log("user courseDays ", user!.courseDays);
    const courseDays = (user!.courseDays ?? []).map((day: string) =>
      day.toLowerCase(),
    );
    const longRunDay = user!.longRunDay?.toLowerCase() ?? "";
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
    const currentSlot = locateWeek(getWeekDifference(beginningDate, today) + 1, hasRace);
    const blockPlan = (currentSlot?.mode ?? (hasRace ? "course" : "amelioration")) === "course" ? coursePlan : amelioPlan;
    const listedWeeks = [...blockPlan.weeks, recupWeek];
    const blocNumber = currentSlot?.blocAmelioration ?? (hasRace ? 0 : 1);
    const blockTitle = blocNumber === 0 ? "Prépa course" : `Bloc d'amélioration n°${blocNumber}`;
    const openWeek = activeWeek === undefined ? currentSlot?.weekInBlock ?? 1 : activeWeek;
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
        const normalizedDayName = days[date.getDay()].toLowerCase();
        return {
          date: `${date.getDate()} ${months[date.getMonth()]}`,
          dayName: days[date.getDay()],
          isToday: date.toDateString() === today.toDateString(),
          isAvailable: normalizedAvailableDays.includes(normalizedDayName),
          isCourseDay: courseDays.includes(normalizedDayName),
          weekNumber: currentWeekNumber + offset,
          isPast: date < todayMidnight,
        };
      });

    const calendarWeeks = Array.from(
      { length: weekRange.to - weekRange.from + 1 },
      (_, i) => buildWeek(weekRange.from + i),
    );

    // Titre d'une semaine : « Prépa course · S03 · Affûtage », « Semaine tranquille »…
    const weekLabel = (n: number) => {
      const slot = locateWeek(n, hasRace);
      if (!slot) return "Avant le début du plan";
      if (slot.isRecovery) return "Semaine tranquille";
      const bloc = slot.blocAmelioration === 0 ? "Prépa course" : `Bloc n°${slot.blocAmelioration}`;
      const badge = getWeekAt(n)?.badge;
      return `${bloc} · S${String(slot.weekInBlock).padStart(2, "0")}${badge ? ` · ${badge}` : ""}`;
    };

    // Arrivé sur la première ou la dernière semaine chargée : on en charge 5 de plus
    const handleScroll = () => {
      const el = sliderRef.current;
      if (!el || loadingRef.current) return;
      const index = Math.round(el.scrollLeft / el.clientWidth);
      if (index <= 0) {
        loadingRef.current = true;
        prependedRef.current = 5;
        setWeekRange((r) => ({ ...r, from: r.from - 5 }));
      } else if (index >= calendarWeeks.length - 1) {
        loadingRef.current = true;
        setWeekRange((r) => ({ ...r, to: r.to + 5 }));
      }
    };
    const slide = (direction: 1 | -1) =>
      sliderRef.current?.scrollBy({ left: direction * sliderRef.current.clientWidth, behavior: "smooth" });

    const todayName = days[today.getDay()];
    const todayDate = `${today.getDate()} ${months[today.getMonth()]}`;

    // Affiche les 7 jours d'une semaine du calendrier avec la séance prévue chaque jour
    const renderWeek = (weekDays: CalendarDay[]) =>
      weekDays.map((day, index) => {
        // Avant le début du plan ou après la course : pas de séance imposée
        const planWeek = getWeekAt(day.weekNumber);
        const session = planWeek ? getSessionForDay(planWeek, day.dayName) : null;
        // console.log("session ", session);@
        return (
          <div
            key={`${day.weekNumber}-${index}`}
            className={`calendarDay ${day.isToday ? "today" : ""} ${day.isAvailable ? "available" : ""} ${day.isPast ? "previous" : ""}`}
          >
            <p className="dayName">{day.dayName}</p>
            <p className="dayDate">{day.date}</p>
            {day.dayName.toLowerCase() === longRunDay ? (
              <p className="long-run-day">Sortie longue</p>
            ) : (
              day.isCourseDay && <p className="run-day">Jour de run</p>
            )}
            {/* Carte de la séance : type, détail, récupération et allures */}
            {day.isCourseDay && session && (
              <div
                style={{
                  marginTop: "6px",
                  padding: "4px 6px",
                  borderRadius: "4px",
                  background: `${SESSION_COLORS[session.type]}18`,
                  border: `1px solid ${SESSION_COLORS[session.type]}33`,
                }}
              >
                <div style={{ fontSize: "10px", fontWeight: 600, color: SESSION_COLORS[session.type] }}>
                  {session.type}
                </div>
                <div style={{ marginTop: "2px", fontSize: "10px", color: "#F0F0F0", lineHeight: 1.2 }}>
                  {session.detail}
                </div>
                {session.duration && <div style={{ marginTop: "2px", fontSize: "11px", color: "#666" }}>{session.duration}</div>}
                {session.paces && session.paces.length > 0 && (
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
                          {session.paces.map((pace, j) => (
                            <div key={j} style={{
                              background: "#1A1A1A", borderRadius: "4px",
                              padding: "4px 8px", fontSize: "11px",
                            }}>
                              <span style={{ color: "#555" }}>{pace.label} · </span>
                              <span style={{ color: "#F0F0F0", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                                {pace.minPace === pace.maxPace ? pace.minPace : `${pace.minPace} – ${pace.maxPace}`}
                              </span>
                              <span style={{ color: "#444" }}> /km</span>
                            </div>
                          ))}
                        </div>
                      )}
              </div>
            )}
          </div>
        );
      });

  // Séance d'un jour donné : la sortie longue (ou la compète) le jour de sortie longue,
  // sinon la séance dont la position correspond à la position du jour dans trainingDays
  const getSessionForDay = (week: Week, dayName: string) => {
    const normalizedLongRunDay = normalizeDay(user?.longRunDay ?? "");
    const normalizedTargetDay = normalizeDay(dayName);
    const longRunSession = week.sessions.find((session) => session.type === "Sortie longue" || session.type === "Compète");

    if (normalizedTargetDay === normalizedLongRunDay && longRunSession) {
      return longRunSession;
    }

    const dayIndex = trainingDays.findIndex((day) => normalizeDay(day) === normalizedTargetDay);
    const sessionIndex = dayIndex >= 0 ? dayIndex : 0;
    // console.log("getSessionForDay ", week)

    return week.sessions[Math.min(week.sessions.length - 1, sessionIndex)] ?? week.sessions[0];
  };



  return (
    <div style={{ minHeight: "100vh", background: "#0F0F0F", color: "#F0F0F0", fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* En-tête : titre et bloc en cours */}
      <div style={{ borderBottom: "1px solid #1E1E1E", padding: "20px 32px", display: "flex", alignItems: "center", gap: "12px" }}>
        <span style={{ fontSize: "22px" }}>🏃</span>
        <div>
          <h1 style={{ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.02em" }}>Plan d'entraînement</h1>
          <p style={{ margin: 0, fontSize: "12px", color: "#555" }}>{blockTitle} · Allures personnalisées par VMA</p>
        </div>
      </div>

      <div style={{ padding: "28px 32px", maxWidth: "920px", margin: "0 auto" }}>
        {/* Ancien panneau de réglages (VMA, niveau, objectif, séances), désactivé : les valeurs viennent du profil */}
        {/* <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "20px", marginBottom: "32px" }}>
          <div>
            <label style={{ display: "block", fontSize: "11px", color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "8px" }}>
              VMA (km/h)
            </label>
            <input
              type="number"
              min={8}
              max={25}
              step={0.5}
              value={vmaInput}
              onChange={(e) => setVmaInput(e.target.value)}
              style={{ width: "100%", padding: "10px 12px", background: "#1A1A1A", border: "1px solid #2A2A2A", borderRadius: "6px", color: "#F0F0F0", fontSize: "18px", fontWeight: 600, boxSizing: "border-box" }}
            />
            {vma > 0 && raceTime && (
              <p style={{ margin: "6px 0 0", fontSize: "11px", color: "#888" }}>
                Objectif estimé : <span style={{ color: "#F0F0F0", fontWeight: 500 }}>{raceTime}</span>
              </p>
            )}
          </div>

          <div>
            <label style={{ display: "block", fontSize: "11px", color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "8px" }}>Niveau</label>
            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              {(["beginner", "intermediate", "advanced"] as Level[]).map((item) => (
                <button key={item} onClick={() => setLevel(item)} style={btn(level === item)}>{LEVEL_LABELS[item]}</button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "11px", color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "8px" }}>Objectif</label>
            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              {(["10km", "semi", "marathon"] as Goal[]).map((item) => (
                <button key={item} onClick={() => setGoal(item)} style={btn(goal === item)}>{GOAL_LABELS[item]}</button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "11px", color: "#666", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "8px" }}>Séances / semaine</label>
            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              {([2, 3, 4, 5, 6] as Sessions[]).map((item) => (
                <button key={item} onClick={() => setSessions(item)} style={btn(sessions === item)}>{item} séances</button>
              ))}
            </div>
          </div>
        </div> */}

        {/* Avertissement (ex : trop peu de séances pour un marathon) */}
        {warning && (
          <div style={{ background: "#F59E0B11", border: "1px solid #F59E0B55", borderRadius: "10px", padding: "12px 16px", marginBottom: "20px", fontSize: "13px", color: "#F59E0B" }}>
            ⚠️ {warning}
          </div>
        )}

        {/* Allures de référence calculées depuis la VMA */}
        {vma > 0 && (
          <div style={{ background: "#141414", border: "1px solid #2A2A2A", borderRadius: "10px", padding: "16px 20px", marginBottom: "28px" }}>
            <p style={{ margin: "0 0 12px", fontSize: "11px", color: "#555", textTransform: "uppercase", letterSpacing: "0.1em" }}>
              Allures pour VMA {vma} km/h
              {raceTime && <> · Temps estimé : <span style={{ color: "#F0F0F0" }}>{raceTime}</span></>}
            </p>
            <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
              {[
                { label: "EF", pctMin: 0.65, pctMax: 0.70 },
                { label: GOAL_NAME[goal], pctMin: RACE_PCT[level][goal], pctMax: RACE_PCT[level][goal] },
                { label: "800m", pctMin: 0.93, pctMax: 0.93 },
                { label: "400m", pctMin: 0.98, pctMax: 0.98 },
                { label: "200m", pctMin: 1.05, pctMax: 1.05 },
              ].map(({ label, pctMin, pctMax }) => {
                const pace = calcPace(vma, pctMin, pctMax, label);
                return (
                  <div key={label} style={{ background: "#1E1E1E", borderRadius: "6px", padding: "8px 12px", minWidth: "100px" }}>
                    <p style={{ margin: 0, fontSize: "10px", color: "#666", textTransform: "uppercase", letterSpacing: "0.08em" }}>{label}</p>
                    <p style={{ margin: "3px 0 0", fontSize: "14px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                      {pctMin === pctMax ? pace.minPace : `${pace.minPace} – ${pace.maxPace}`}
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "10px", color: "#555" }}>/km</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Liste des semaines du bloc en cours (cliquer pour ouvrir le détail) */}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {listedWeeks.map((week) => (
            <div
              key={week.week}
              onClick={() => setActiveWeek(openWeek === week.week ? null : week.week)}
              style={{ background: openWeek === week.week ? "#1A1A1A" : "#111", border: `1px solid ${openWeek === week.week ? "#2A2A2A" : "#1A1A1A"}`, borderRadius: "8px", cursor: "pointer", overflow: "hidden" }}
            >
              <div style={{ display: "flex", alignItems: "center", padding: "11px 16px", gap: "14px" }}>
                <span style={{ fontSize: "11px", color: currentSlot?.weekInBlock === week.week ? "#F0F0F0" : "#444", fontWeight: currentSlot?.weekInBlock === week.week ? 600 : 400, minWidth: "28px", fontVariantNumeric: "tabular-nums" }}>
                  S{String(week.week).padStart(2, "0")}
                </span>
                <div style={{ display: "flex", gap: "5px", flex: 1 }}>
                  {week.sessions.map((session, index) => (
                    <div key={`${week.week}-${index}`} title={`${session.type} — ${session.detail}`} style={{ width: "26px", height: "26px", borderRadius: "5px", background: SESSION_COLORS[session.type] + "18", border: `1px solid ${SESSION_COLORS[session.type]}33`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px" }}>
                      {SESSION_ICONS[session.type]}
                    </div>
                  ))}
                </div>
                {week.badge && (
                  <span style={{ fontSize: "10px", color: week.badge.includes("Compète") ? "#EF4444" : "#F59E0B", background: week.badge.includes("Compète") ? "#EF444411" : "#F59E0B11", padding: "2px 7px", borderRadius: "4px" }}>
                    {week.badge}
                  </span>
                )}
                <span style={{ fontSize: "11px", color: "#333" }}>{openWeek === week.week ? "▲" : "▼"}</span>
              </div>

              {openWeek === week.week && (
                <div style={{ borderTop: "1px solid #1E1E1E", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                  {week.note && (
                    <p style={{ margin: "0 0 6px", fontSize: "12px", color: week.badge?.includes("Compète") ? "#EF4444" : "#F59E0B", fontStyle: "italic" }}>
                      {week.note}
                    </p>
                  )}
                  <div style={{ display: "grid", gap: "8px" }}>
                    {trainingDays.map((dayName) => {

                      const session = getSessionForDay(week, dayName);
                      return (
                        <div key={`${week.week}-${dayName}`} style={{ padding: "10px 12px", borderRadius: "6px", background: SESSION_COLORS[session.type] + "0A", borderLeft: `3px solid ${SESSION_COLORS[session.type]}` }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                            <span style={{ fontSize: "13px", fontWeight: 600, color: SESSION_COLORS[session.type] }}>{dayName}</span>
                            <span style={{ fontSize: "12px", color: "#B0B0B0" }}>{session.type}</span>
                          </div>
                          <div style={{ marginTop: "4px", fontSize: "12px", color: "#F0F0F0" }}>{session.detail}</div>
                          {session.duration && <div style={{ marginTop: "2px", fontSize: "11px", color: "#666" }}>{session.duration}</div>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>


      </div>
        {/* Date du jour */}
        <div className="todayInfo">
          <h3 className="text-4xl text-white-500">
            Aujourd'hui: {todayName} {todayDate}
          </h3>
        </div>

        {/* Calendrier horizontal : flèches + une semaine par page */}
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
              <div className={`calendarWeeks week${weekDays[0].weekNumber}`}>{renderWeek(weekDays)}</div>
            </div>
          ))}
        </div>
    </div>
    
  );
}