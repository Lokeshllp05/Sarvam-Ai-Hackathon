import Link from "next/link";
import { Flower2, Leaf, Sprout, Sun, Trees } from "lucide-react";
import {
  computeGardenMilestone,
  type GardenStage,
} from "@/lib/garden";
import type { Interaction, Relationship } from "@/types/database";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

function StageIcon({ stage }: { stage: GardenStage }) {
  switch (stage) {
    case "flourishing":
      return <Sun className="h-6 w-6 text-amber-600" />;
    case "garden":
      return <Trees className="h-6 w-6 text-emerald-700" />;
    case "flowering":
      return <Flower2 className="h-6 w-6 text-rose-600" />;
    case "growing":
      return <Leaf className="h-6 w-6 text-emerald-600" />;
    case "sprout":
      return <Sprout className="h-6 w-6 text-lime-600" />;
    default:
      return <Sprout className="h-6 w-6 text-amber-800/70" />;
  }
}

export function GardenView({
  relationships,
  interactions,
}: {
  relationships: Relationship[];
  interactions: Interaction[];
}) {
  const overall = computeGardenMilestone(interactions.length);

  const countByRelationship = new Map<string, number>();
  for (const item of interactions) {
    countByRelationship.set(
      item.relationship_id,
      (countByRelationship.get(item.relationship_id) ?? 0) + 1
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Connection Garden
        </h1>
        <p className="text-sm text-muted-foreground">
          A positive visual celebration of confirmed real-world conversations.
          Nothing ever wilts or loses points if life gets busy.
        </p>
      </div>

      <Card className="bg-gradient-to-br from-emerald-50/70 via-amber-50/40 to-background border-emerald-200/70">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100">
                <StageIcon stage={overall.stage} />
              </div>
              <div>
                <CardTitle className="text-xl">{overall.label}</CardTitle>
                <CardDescription>{overall.description}</CardDescription>
              </div>
            </div>
            <Badge className="bg-emerald-100 text-emerald-900 hover:bg-emerald-100">
              {overall.confirmedCount} confirmed conversation
              {overall.confirmedCount === 1 ? "" : "s"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {overall.nextThreshold !== null && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  Next milestone: {overall.nextStageLabel} (
                  {overall.nextThreshold} calls)
                </span>
                <span>
                  {overall.confirmedCount} / {overall.nextThreshold}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-emerald-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (overall.confirmedCount / overall.nextThreshold) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted-foreground">
            <span>0: Rich Soil</span>
            <span>• 1: Sprout</span>
            <span>• 3: Growing</span>
            <span>• 5: Flowering</span>
            <span>• 10: Garden</span>
            <span>• 20+: Flourishing</span>
          </div>
        </CardContent>
      </Card>

      {relationships.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-3">
            <p className="font-medium">Plant your first connection</p>
            <Link href="/people" className={buttonVariants()}>
              Add a contact
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {relationships.map((rel) => {
            const count = countByRelationship.get(rel.id) ?? 0;
            const milestone = computeGardenMilestone(count);
            return (
              <Card key={rel.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base truncate">
                        <Link
                          href={`/people/${rel.id}`}
                          className="hover:underline"
                        >
                          {rel.name}
                        </Link>
                      </CardTitle>
                      <CardDescription className="truncate">
                        {rel.relationship_type}
                      </CardDescription>
                    </div>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50">
                      <StageIcon stage={milestone.stage} />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                  <Badge variant="outline">{milestone.label}</Badge>
                  <span>
                    {count} confirmed call{count === 1 ? "" : "s"}
                  </span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
