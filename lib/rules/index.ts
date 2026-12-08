// Public entry point for the rules engine. Each rule lives in its own file.
export { calcPlan, maintenanceKcal } from './plan.ts';
export { expectedKgLost } from './projection.ts';
export { getReadiness } from './readiness.ts';
export { getQuests } from './quests.ts';
export { scoreDay } from './score.ts';
export { adaptPlan, planOn, describeChange, changeMeta } from './adapt.ts';
