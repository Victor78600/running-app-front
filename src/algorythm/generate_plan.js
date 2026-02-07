const runningSessions = {
  beginner: ["Endurance fondamentale", "Footing léger"],
  intermediate: ["Endurance fondamentale", "Sortie longue", "Fractionné", "Tempo"],
  advanced: ["Endurance fondamentale", "Sortie longue", "Fractionné", "Tempo", "Côtes"]
};

function generatePlan(level, sessionsPerWeek) {
  const availableSessions = runningSessions[level];
  const plan = [];

  // Minimum 2 séances, maximum 6
  sessionsPerWeek = Math.max(2, Math.min(sessionsPerWeek, 6));

  for (let i = 0; i < sessionsPerWeek; i++) {
    // Choisir une séance de façon cyclique pour équilibrer
    const sessionType = availableSessions[i % availableSessions.length];

    // Durée / distance selon niveau
    let duration;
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
      case "Tempo / seuil":
        // Course à allure soutenue mais confortable, souvent 20–40 min
        duration = 30;
        break;
      case "Côtes":
        duration = 20;
        break;
    }

    plan.push({
      day: `Séance ${i + 1}`,
      type: sessionType,
      duration: `${duration} min`
    });
  }

  return plan;
}

const level = "intermediate"; // beginner / intermediate / advanced
const sessionsPerWeek = 4;

const myPlan = generatePlan(level, sessionsPerWeek);
console.log("Plan d'entraînement :", myPlan);