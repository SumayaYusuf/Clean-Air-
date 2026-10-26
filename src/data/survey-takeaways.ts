// One-line, plain-language takeaways shown under each chart in the survey
// explorer (/data). Keyed by question id from public/data/survey/index.json.
// Numbers here are copied from the aggregate JSON; if scripts/prep_survey_data.py
// is re-run, check them again. Write "[Placeholder: takeaway]" until a line is agreed.

export const PLACEHOLDER = '[Placeholder: takeaway]';

export const takeaways: Record<string, string> = {
  'alerts-smoke-sources':
    'TV or radio (55%) and cell phone alerts (45%) are the most common ways providers hear about wildfire smoke.',
  'alerts-smoke-type':
    'About 1 in 4 providers (24%) hear about wildfire smoke by word of mouth rather than from media or a device.',
  'alerts-preferred': PLACEHOLDER,
  'alerts-smoke-over':
    'TV or radio (52%) is the most common way providers learn the smoke is over, and 11% say they don’t always find out.',
  'alerts-events-sources': PLACEHOLDER,
  'alerts-events-type': PLACEHOLDER,
  'alerts-events-over-sources': PLACEHOLDER,
  'alerts-events-over-type': PLACEHOLDER,
  'risk-facility-affected':
    'Nearly 3 in 4 providers (74%) say wildfire smoke affects their facility, and answers differ significantly across HOLC zones.',
  'risk-kids-outdoors':
    'About 4 in 10 providers (39%) estimate that more than 10% of the children in their care are affected by smoke outdoors.',
  'risk-kids-indoors': PLACEHOLDER,
  'monitor-indoor-own': 'Fewer than 1 in 3 providers (30%) have an indoor air quality monitor.',
  'monitor-indoor-useful': PLACEHOLDER,
  'monitor-outdoor-own': 'Only about 1 in 8 providers (12%) have an outdoor air quality monitor.',
  'monitor-outdoor-useful': PLACEHOLDER,
  'protect-indoors':
    'Closing windows (88%) and running a portable air cleaner (71%) are the most common steps providers take indoors.',
  'protect-outdoors': 'Almost every provider (95%) keeps children inside when it’s smoky outdoors.',
  'protect-actions': PLACEHOLDER,
  'protect-top-two': PLACEHOLDER,
  'gov-top-two':
    'Half of providers (50%) want government to provide information; funding air quality monitors comes next (32%).',
};

// Shown when the "Preferred vs. actual" comparison is on. Keyed by the "actual" question id.
export const gapTakeaways: Record<string, string> = {
  'alerts-smoke-sources': PLACEHOLDER,
  'protect-actions': PLACEHOLDER,
};
