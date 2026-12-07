export type HudHudLabTurn = { role: "user" | "assistant"; content: string };

export type HudHudLabScenario = {
  id: string;
  category: "conversation" | "context" | "islamic" | "search" | "navigation" | "interruptions";
  message: string;
  history: HudHudLabTurn[];
  expectedIntent: string;
  expectedAction: string;
  expectedPresentation: string;
  expectedVerseKey?: string;
  manualReviewRequired?: boolean;
  externalToolRequired?: "images";
  note?: string;
  noRedundantQuestion: boolean;
};

export const HUDHUD_LAB_CURRICULUM: readonly {
  category: HudHudLabScenario["category"];
  target: number;
  pilot: number;
  label: string;
}[];

export function buildHudHudIntelligenceScenarios(): HudHudLabScenario[];
