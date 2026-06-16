type Level = "beginner" | "intermediate" | "advanced";
type SessionType =
  | "Endurance fondamentale"
  | "Footing léger"
  | "Sortie longue"
  | "Fractionné"
  | "Tempo"
  | "Côtes";

interface PlanSession {
  day: string;
  type: SessionType;
  duration: string;
}

const runningSessions: Record<Level, SessionType[]> = {
  beginner: ["Endurance fondamentale", "Footing léger"],
  intermediate: ["Endurance fondamentale", "Sortie longue", "Fractionné", "Tempo"],
  advanced: ["Endurance fondamentale", "Sortie longue", "Fractionné", "Tempo", "Côtes"],
};

function generatePlan(level: Level, sessionsPerWeek: number): PlanSession[] {
  const availableSessions = runningSessions[level];
  const plan: PlanSession[] = [];

  sessionsPerWeek = Math.max(2, Math.min(sessionsPerWeek, 6));

  for (let i = 0; i < sessionsPerWeek; i++) {
    const sessionType = availableSessions[i % availableSessions.length];

    let duration: number;
    switch (sessionType) {
      case "Endurance fondamentale":
        duration = level === "beginner" ? 30 : level === "intermediate" ? 45 : 60;
        break;
      case "Footing léger":
        duration = 20;
        break;
      case "Sortie longue":
        duration = level === "beginner" ? 40 : level === "intermediate" ? 60 : 90;
        break;
      case "Fractionné":
        duration = 20;
        break;
      case "Tempo":
        duration = 30;
        break;
      case "Côtes":
        duration = 20;
        break;
    }

    plan.push({
      day: `Séance ${i + 1}`,
      type: sessionType,
      duration: `${duration} min`,
    });
  }

  return plan;
}

const level: Level = "intermediate";
const sessionsPerWeek = 4;

const myPlan = generatePlan(level, sessionsPerWeek);
console.log("Plan d'entraînement :", myPlan);
