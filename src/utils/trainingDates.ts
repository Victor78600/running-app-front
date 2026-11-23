// Contrôle de la date de course (inscription et préférences) : impose un minimum de préparation.

// Semaines de préparation minimum avant la course, selon la distance (km)
export const MIN_TRAINING_WEEKS: Record<number, number> = { 5: 6, 10: 8, 21: 10, 42: 12 };

// Date locale au format AAAA-MM-JJ (toISOString passe en UTC et peut décaler d'un jour)
export const toLocalISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Première date de course autorisée pour une distance
export const getMinCourseDate = (distance?: number | null): string => {
  const d = new Date();
  d.setDate(d.getDate() + (MIN_TRAINING_WEEKS[distance ?? 0] ?? 0) * 7);
  return toLocalISO(d);
};

// Message d'erreur si la date de course est absente ou trop proche, sinon null
export const checkCourseDate = (courseDate: string | undefined, distance?: number | null): string | null => {
  if (!courseDate) return "Choisis la date de ta course.";
  const min = getMinCourseDate(distance);
  if (courseDate < min) {
    const weeks = MIN_TRAINING_WEEKS[distance ?? 0];
    const minFr = new Date(min).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    return `Il faut au moins ${weeks} semaines de préparation pour cette distance : choisis une date à partir du ${minFr}.`;
  }
  return null;
};
