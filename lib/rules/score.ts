import type { LogEntry, Quest } from "../types";

/**
 * Score entries already filtered to one selected day. Home owns streak totals.
 * A breathing entry records elapsed seconds; 120 seconds marks completion.
 */
export function scoreDay(
  entries: LogEntry[],
  quests: Quest[],
): { xp: number; questsDone: string[]; streakCounts: boolean } {
  let hasCheckin = false;
  let meals = 0;
  let activityMinutes = 0;
  let hasBreathing = false;

  for (const entry of entries) {
    switch (entry.type) {
      case "checkin":
        hasCheckin = true;
        break;
      case "meal":
        meals += 1;
        break;
      case "activity":
        activityMinutes += entry.data.minutes;
        break;
      case "breathing":
        hasBreathing ||= entry.data.seconds >= 120;
        break;
    }
  }

  const completed = new Set<string>();
  for (const quest of quests) {
    switch (quest.id) {
      case "move":
        if (activityMinutes >= quest.target) completed.add(quest.id);
        break;
      case "eat":
        if (meals >= quest.target) completed.add(quest.id);
        break;
      case "mind":
        if (hasCheckin && (!quest.needsBreathing || hasBreathing)) {
          completed.add(quest.id);
        }
        break;
    }
  }

  const allComplete = ["move", "eat", "mind"].every((id) => completed.has(id));
  return {
    xp:
      (hasCheckin ? 10 : 0) +
      Math.min(meals, 3) * 10 +
      (completed.has("move") ? 30 : 0) +
      (allComplete ? 20 : 0),
    questsDone: [...completed],
    streakCounts: hasCheckin && completed.size > 0,
  };
}
