import { describe, expect, it } from "vitest";
import { computeGardenMilestone } from "@/lib/garden";

describe("computeGardenMilestone", () => {
  it("maps confirmed interaction counts to exact Garden stages without inactivity penalties", () => {
    expect(computeGardenMilestone(-2).stage).toBe("soil");
    expect(computeGardenMilestone(0)).toMatchObject({
      stage: "soil",
      confirmedCount: 0,
      nextThreshold: 1,
    });
    expect(computeGardenMilestone(1).stage).toBe("sprout");
    expect(computeGardenMilestone(2).stage).toBe("sprout");
    expect(computeGardenMilestone(3).stage).toBe("growing");
    expect(computeGardenMilestone(4).stage).toBe("growing");
    expect(computeGardenMilestone(5).stage).toBe("flowering");
    expect(computeGardenMilestone(9).stage).toBe("flowering");
    expect(computeGardenMilestone(10).stage).toBe("garden");
    expect(computeGardenMilestone(19).stage).toBe("garden");
    expect(computeGardenMilestone(20)).toMatchObject({
      stage: "flourishing",
      nextThreshold: null,
      nextStageLabel: null,
    });
    expect(computeGardenMilestone(42).stage).toBe("flourishing");
  });
});
