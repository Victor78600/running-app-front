// Rappel sous le champ « date de la course » : la date choisie en clair, le temps restant,
// et la date au plus tôt autorisée (minimum de semaines de préparation selon la distance).
import { MIN_TRAINING_WEEKS, formatLongDate, getMinCourseDate, timeUntil } from "../utils/trainingDates";

const DISTANCE_NAME: Record<number, string> = { 5: "un 5 km", 10: "un 10 km", 21: "un semi", 42: "un marathon" };

function CourseDateHint({ courseDate, distance }: { courseDate: string; distance?: number | null }) {
  const weeks = MIN_TRAINING_WEEKS[distance ?? 0];
  return (
    <>
      {courseDate && <p className="fieldHint">{formatLongDate(courseDate)} · {timeUntil(courseDate)}</p>}
      {weeks && (
        <p className="fieldHint">
          Au plus tôt le {formatLongDate(getMinCourseDate(distance))} ({weeks} semaines de préparation pour {DISTANCE_NAME[distance ?? 0]})
        </p>
      )}
    </>
  );
}

export default CourseDateHint;
