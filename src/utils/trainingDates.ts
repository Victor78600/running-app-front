// Contrôle de la date de course (inscription et préférences) : impose un minimum de préparation.

// Semaines de préparation minimum avant la course, selon la distance (km)
export const MIN_TRAINING_WEEKS: Record<number, number> = { 5: 6, 10: 8, 21: 10, 42: 12 };

// Date locale au format AAAA-MM-JJ (toISOString passe en UTC et peut décaler d'un jour)
export const toLocalISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// "2027-06-07" → date locale (new Date("2027-06-07") serait lue en UTC et pourrait décaler d'un jour)
export const fromLocalISO = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

// "dimanche 7 juin 2027"
export const formatLongDate = (iso: string) =>
  fromLocalISO(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

// Temps restant avant une date : "dans 27 semaines", "dans 5 jours", "aujourd'hui", "course passée"
export const timeUntil = (iso: string) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((fromLocalISO(iso).getTime() - today.getTime()) / 86400000);
  if (days < 0) return "course passée";
  if (days === 0) return "aujourd'hui";
  if (days < 14) return `dans ${days} jour${days > 1 ? "s" : ""}`;
  return `dans ${Math.round(days / 7)} semaines`;
};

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
    const minFr = fromLocalISO(min).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    return `Il faut au moins ${weeks} semaines de préparation pour cette distance : choisis une date à partir du ${minFr}.`;
  }
  return null;
};
