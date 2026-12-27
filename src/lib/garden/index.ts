export type GardenStage =
  | "soil"
  | "sprout"
  | "growing"
  | "flowering"
  | "garden"
  | "flourishing";

export interface GardenMilestoneInfo {
  stage: GardenStage;
  label: string;
  description: string;
  confirmedCount: number;
  nextThreshold: number | null;
  nextStageLabel: string | null;
}

const GARDEN_TIERS: Array<{
  minCount: number;
  stage: GardenStage;
  label: string;
  description: string;
}> = [
  {
    minCount: 20,
    stage: "flourishing",
    label: "Flourishing",
    description: "Twenty or more real conversations rooted in care.",
  },
  {
    minCount: 10,
    stage: "garden",
    label: "Garden",
    description: "A steady rhythm of meaningful human check-ins.",
  },
  {
    minCount: 5,
    stage: "flowering",
    label: "Flowering",
    description: "Conversations are blooming with shared moments.",
  },
  {
    minCount: 3,
    stage: "growing",
    label: "Growing",
    description: "Warm habits are taking root—at your own pace.",
  },
  {
    minCount: 1,
    stage: "sprout",
    label: "Sprout",
    description: "Your first real call planted a lasting seed.",
  },
  {
    minCount: 0,
    stage: "soil",
    label: "Rich Soil",
    description: "Ready whenever you choose to make your first call.",
  },
];

/**
 * Computes positive Connection Garden milestone purely from confirmed interactions.
 * Never decays or penalizes inactivity.
 */
export function computeGardenMilestone(
  confirmedInteractionsCount: number
): GardenMilestoneInfo {
  const safeCount = Math.max(0, Math.floor(confirmedInteractionsCount));
  const tierIndex = GARDEN_TIERS.findIndex((t) => safeCount >= t.minCount);
  const current = GARDEN_TIERS[tierIndex === -1 ? GARDEN_TIERS.length - 1 : tierIndex];
  const nextTier = tierIndex > 0 ? GARDEN_TIERS[tierIndex - 1] : null;

  return {
    stage: current.stage,
    label: current.label,
    description: current.description,
    confirmedCount: safeCount,
    nextThreshold: nextTier ? nextTier.minCount : null,
    nextStageLabel: nextTier ? nextTier.label : null,
  };
}
