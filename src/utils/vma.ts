// Calculs liés à la VMA, partagés par l'inscription, les préférences et le plan.
export type RunnerLevel = "beginner" | "intermediate" | "advanced";
export type RaceDistance = 5 | 10 | 21 | 42;

// % de VMA tenable en course selon le niveau (repères usuels, à ajuster)
export const RACE_PCT: Record<RunnerLevel, Record<RaceDistance, number>> = {
  beginner:     { 5: 0.90, 10: 0.85, 21: 0.78, 42: 0.72 },
  intermediate: { 5: 0.93, 10: 0.88, 21: 0.82, 42: 0.77 },
  advanced:     { 5: 0.95, 10: 0.90, 21: 0.85, 42: 0.80 },
};
// Part de la VMA tenue en course selon la distance, identique pour tous les niveaux
const VMA_COEFFICIENTS: Record<RaceDistance, number> = { 5: 0.95, 10: 0.9, 21: 0.85, 42: 0.8 };

// Niveau déduit de la VMA : < 13 débutant, 13 à 16 intermédiaire, ≥ 16 avancé
export const levelFromVma = (vma: number): number => (vma >= 16 ? 3 : vma >= 13 ? 2 : 1);

// VMA estimée à partir d'un temps sur une distance ("HH:MM"), arrondie au dixième.
// Le niveau n'intervient pas : il est déduit ensuite de la VMA avec levelFromVma.
export const vmaFromTargetTime = (distance: number, targetTime: string): number | null => {
  if (!(distance in VMA_COEFFICIENTS)) return null;
  const [h, m] = targetTime.split(":").map(Number);
  const minutes = h * 60 + (m || 0);
  if (!minutes) return null;
  const speed = distance / (minutes / 60);
  return parseFloat((speed / VMA_COEFFICIENTS[distance as RaceDistance]).toFixed(1));
};

// Inverse de vmaFromTargetTime : temps ("HH:MM") qu'on peut viser sur une distance avec cette VMA
export const targetTimeFromVma = (distance: number, vma: number): string | null => {
  if (!(distance in VMA_COEFFICIENTS) || !(vma > 0)) return null;
  const minutes = Math.round((distance / (vma * VMA_COEFFICIENTS[distance as RaceDistance])) * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};
