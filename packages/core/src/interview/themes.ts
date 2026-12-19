// Theme and audience names for stories and career answers; no Node imports, safe in the browser.
export const STORY_THEMES = [
  "achievement",
  "process_improvement",
  "pressure_deadline",
  "aligning_stakeholders",
  "influence_without_authority",
  "complex_problem",
  "limited_information",
  "leading_change",
  "failure",
  "disagreement",
] as const;
export type StoryTheme = (typeof STORY_THEMES)[number];

export const STORY_THEME_LABELS: Record<StoryTheme, string> = {
  achievement: "Achievement",
  process_improvement: "Process improvement",
  pressure_deadline: "Pressure or deadline",
  aligning_stakeholders: "Aligning stakeholders",
  influence_without_authority: "Influence without authority",
  complex_problem: "Complex problem",
  limited_information: "Decision with limited information",
  leading_change: "Leading change",
  failure: "Failure",
  disagreement: "Disagreement",
};

export const SHOW_FOR = ["ic", "management", "all"] as const;
export type ShowFor = (typeof SHOW_FOR)[number];
