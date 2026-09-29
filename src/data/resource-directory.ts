// Resource directory for the Resources page.
//
// EVERY ENTRY BELOW IS A PLACEHOLDER (placeholder: true). Replace each one with a
// vetted resource and set placeholder: false. Do not ship placeholders as real.
//
// Trusted source types to add once each URL is confirmed (not live links yet):
//   - EPA Smoke-Ready Toolbox
//   - AirNow Fire & Smoke Map
//   - Washington State DOH smoke toolkit
//   - WA DCYF licensing
//   - CDC wildfire smoke & children
//
// This is separate from src/api/resources.api.ts and src/data/resources.json,
// which are left unchanged.

export const audiences = [
  { id: "family", label: "Family child care" },
  { id: "center", label: "Child care center" },
  { id: "policy", label: "Policymaker" },
] as const;

export const topics = [
  { id: "understand", label: "Understand the risk" },
  { id: "action", label: "Take action" },
  { id: "monitors", label: "Monitors & filtration" },
  { id: "funding", label: "Funding" },
  { id: "alerts", label: "Alerts & air quality data" },
] as const;

export type AudienceId = (typeof audiences)[number]["id"];
export type TopicId = (typeof topics)[number]["id"];

export interface DirectoryResource {
  title: string;
  source: string;
  description: string;
  topics: TopicId[];
  audiences: AudienceId[];
  /** External URL. Leave null until confirmed; the card then shows no live link. */
  url: string | null;
  placeholder: boolean;
}

const placeholder = (n: number, topic: TopicId, aud: AudienceId[]): DirectoryResource => ({
  title: `[Placeholder resource ${n}: title]`,
  source: "[Placeholder: source organization]",
  description: "[Placeholder: one-line description of what this resource helps you do]",
  topics: [topic],
  audiences: aud,
  url: null, // TODO: confirmed external URL
  placeholder: true,
});

export const resources: DirectoryResource[] = [
  placeholder(1, "understand", ["family", "center"]),
  placeholder(2, "understand", ["family", "center", "policy"]),
  placeholder(3, "understand", ["policy"]),
  placeholder(4, "action", ["family"]),
  placeholder(5, "action", ["center"]),
  placeholder(6, "action", ["family", "center"]),
  placeholder(7, "monitors", ["family", "center"]),
  placeholder(8, "monitors", ["center"]),
  placeholder(9, "monitors", ["family"]),
  placeholder(10, "funding", ["family", "center"]),
  placeholder(11, "funding", ["policy"]),
  placeholder(12, "funding", ["center", "policy"]),
  placeholder(13, "alerts", ["family", "center"]),
  placeholder(14, "alerts", ["family", "center", "policy"]),
  placeholder(15, "alerts", ["policy"]),
];
