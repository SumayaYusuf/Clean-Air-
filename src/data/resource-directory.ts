// Resource directory for the /resources page. This file is the single place
// to add, edit or retire a resource.
//
// When you re-check the links, update LAST_CHECKED. If a link stops loading,
// keep the card and set `linkNeedsCheck: true` so it is flagged on the page.
//
// (src/data/resources.json and src/api/resources.api.ts are leftovers from the
// original site template and are not used by this page.)

export const LAST_CHECKED = "Nov 2026";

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
  /** Organization that runs or publishes it. */
  source: string;
  description: string;
  topic: TopicId;
  audiences: AudienceId[];
  /** Only where we know them. */
  languages?: string[];
  url: string;
  /** e.g. a funding round that has ended. Shown as a badge on the card. */
  status?: string;
  /** The link failed our last check; the card says so. */
  linkNeedsCheck?: boolean;
}

const ALL: AudienceId[] = ["family", "center", "policy"];
const PROVIDERS: AudienceId[] = ["family", "center"];

export const resources: DirectoryResource[] = [
  // ── Understand the risk ──────────────────────────────────────────────
  {
    title: "Wildfire smoke: protect yourself and others (incl. Children and Youth Activities Guide)",
    source: "WA Department of Health",
    description: "Smoke thresholds for recess, outdoor play, and child care.",
    topic: "understand",
    audiences: PROVIDERS,
    languages: ["English", "Spanish", "Somali", "Russian"],
    url: "https://doh.wa.gov/community-and-environment/air-quality/smoke-fires/protect-yourself-and-others",
  },
  {
    title: "Wildfire Smoke Partner Toolkit",
    source: "WA Department of Health",
    description: "Ready-to-share materials, including the Air Quality Guide in 14 languages.",
    topic: "understand",
    audiences: ALL,
    url: "https://doh.wa.gov/community-and-environment/air-quality/smoke-fires/partner-toolkit",
  },

  // ── Take action ──────────────────────────────────────────────────────
  {
    title: "Air quality and wildfire smoke for child care",
    source: "Public Health – Seattle & King County, Child Care Health Program",
    description: "When to keep kids inside, plus HEPA and DIY filter tips.",
    topic: "action",
    audiences: PROVIDERS,
    url: "https://kingcounty.gov/en/dept/dph/health-safety/health-centers-programs-services/childrens-health/child-care-health-resources/outdoor-safety/air-quality-wildfire-smoke",
  },
  {
    title: "Healthy indoor air for daycares",
    source: "Air Matters / Puget Sound Asthma Coalition",
    description: "Training and indoor air action plans for daycares (Pierce County focus).",
    topic: "action",
    audiences: PROVIDERS,
    url: "https://www.yourairmatters.org/daycares",
  },

  // ── Monitors & filtration ────────────────────────────────────────────
  {
    title: "Community help with wildfire smoke (box-fan filter kits)",
    source: "Puget Sound Clean Air Agency",
    description: "Low-cost DIY filtration and community programs.",
    topic: "monitors",
    audiences: PROVIDERS,
    url: "https://www.pscleanair.gov/621/Community-Helping-with-Wildfire-Smoke",
    // Returned the agency's 404 page when checked in Nov 2026.
    linkNeedsCheck: true,
  },
  {
    title: "PurpleAir map",
    source: "PurpleAir",
    description: "See sensors near your facility; choose the “US EPA” conversion.",
    topic: "monitors",
    audiences: ALL,
    url: "https://map.purpleair.com",
  },

  // ── Funding ──────────────────────────────────────────────────────────
  {
    title: "Wildfire Smoke Preparedness in Community Buildings (EPA grant)",
    source: "Listed on WA FundHub",
    description:
      "Funds filtration and monitors in community buildings; public preschools and nonprofits are eligible.",
    topic: "funding",
    audiences: ["center", "policy"],
    url: "https://fundhub.wa.gov/funding/wildfire-smoke-preparedness-in-community-buildings/",
    status: "Closed — 2026 round ended April 15, 2026",
  },
  {
    title: "Wildfire Smoke Health Impacts Mitigation Strategy",
    source: "King County",
    description:
      "County plan that includes air filtration and monitoring support for childcare providers “as resources are available.”",
    topic: "funding",
    audiences: ["policy"],
    url: "https://cdn.kingcounty.gov/-/media/king-county/depts/dph/documents/safety-injury-prevention/emergency-preparedness/wildfire-smoke/2025-wildfire-smoke-health-impacts-mitigation-strategy.pdf",
  },

  // ── Alerts & air quality data ────────────────────────────────────────
  {
    title: "AirNow",
    source: "EPA",
    description: "Current and forecast air quality by zip code.",
    topic: "alerts",
    audiences: ALL,
    url: "https://www.airnow.gov/",
  },
  {
    title: "Fire and Smoke Map",
    source: "EPA and US Forest Service",
    description: "Monitors plus corrected low-cost sensors near you.",
    topic: "alerts",
    audiences: ALL,
    url: "https://fire.airnow.gov",
  },
  {
    title: "ALERT King County",
    source: "King County Emergency Management",
    description: "Sign up for emergency alerts in your language.",
    topic: "alerts",
    audiences: ALL,
    url: "https://kingcounty.gov/en/dept/executive-services/health-safety/safety-injury-prevention/emergency-preparedness/alert-king-county",
  },
  {
    title: "Washington Smoke Blog",
    source: "Ecology, DOH, and partners",
    description: "Statewide smoke outlooks during fire season.",
    topic: "alerts",
    audiences: ALL,
    url: "https://wasmoke.blogspot.com",
  },
];
