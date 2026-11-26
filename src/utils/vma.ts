// Calculs liés à la VMA, partagés par l'inscription, les préférences et le plan.
export type RaceDistance = 5 | 10 | 21 | 42;

// Part de la VMA tenue en course selon la distance, identique pour tous les niveaux.
// Sert dans les deux sens : temps → VMA (inscription, préférences) et VMA → allure / temps de course (plan),
// pour que l'allure cible des séances corresponde exactement au temps visé.
export const RACE_PCT: Record<RaceDistance, number> = { 5: 0.95, 10: 0.9, 21: 0.85, 42: 0.8 };

// Niveau déduit de la VMA : < 13 débutant, 13 à 16 intermédiaire, ≥ 16 avancé
export const levelFromVma = (vma: number): number => (vma >= 16 ? 3 : vma >= 13 ? 2 : 1);

// Test demi-Cooper : km parcourus en 6 min × 10 = VMA en km/h (ex : 1,52 km → 15,2 km/h), arrondie au dixième.
// null si le résultat sort des valeurs acceptées par le backend (VMA de 6 à 30 km/h).
export const vmaFromDemiCooper = (km: number): number | null => {
  if (!(km > 0)) return null;
  const vma = Math.round(km * 100) / 10;
  return vma >= 6 && vma <= 30 ? vma : null;
};

// VMA estimée à partir d'un temps sur une distance ("HH:MM"), arrondie au dixième.
// Le niveau n'intervient pas : il est déduit ensuite de la VMA avec levelFromVma.
export const vmaFromTargetTime = (distance: number, targetTime: string): number | null => {
  if (!(distance in RACE_PCT)) return null;
  const [h, m] = targetTime.split(":").map(Number);
  const minutes = h * 60 + (m || 0);
  if (!minutes) return null;
  const speed = distance / (minutes / 60);
  return parseFloat((speed / RACE_PCT[distance as RaceDistance]).toFixed(1));
};

// Inverse de vmaFromTargetTime : temps ("HH:MM") qu'on peut viser sur une distance avec cette VMA
export const targetTimeFromVma = (distance: number, vma: number): string | null => {
  if (!(distance in RACE_PCT) || !(vma > 0)) return null;
  const minutes = Math.round((distance / (vma * RACE_PCT[distance as RaceDistance])) * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};
