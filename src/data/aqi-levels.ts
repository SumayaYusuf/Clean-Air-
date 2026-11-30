// The EPA AQI scale and what to do with children at each level.
//
// Levels, ranges and colours are EPA's. The "kids" guidance is a plain-language
// summary of Washington State Department of Health and Public Health –
// Seattle & King County guidance for child care and youth activities. It is
// the one place to edit that wording: the home page's AQI tiles and the
// "Try an AQI number" slider both read from here.
//
// Review against the current DOH "Children and Youth Activities Guide" each
// fire season; the guide links are on the Resources page.

export interface AqiLevel {
  id: string;
  min: number;
  max: number; // inclusive; the last level runs to 500 on the slider
  range: string;
  label: string;
  color: string;
  /** Text colour on the tile: dark on the light three, white on the dark three. */
  ink: 'dark' | 'light';
  kids: string[];
}

export const AQI_MAX = 500;

export const aqiLevels: AqiLevel[] = [
  {
    id: 'good',
    min: 0,
    max: 50,
    range: '0–50',
    label: 'Good',
    color: '#7DC46A',
    ink: 'dark',
    kids: ['Outdoor play as usual.', 'A good time to air out rooms by opening windows.'],
  },
  {
    id: 'moderate',
    min: 51,
    max: 100,
    range: '51–100',
    label: 'Moderate',
    color: '#F6C43C',
    ink: 'dark',
    kids: [
      'Most children can play outside as usual.',
      'Watch children with asthma or breathing conditions. Give them easier, quieter activities if they cough or wheeze.',
      'Check the forecast: smoke can get worse during the day.',
    ],
  },
  {
    id: 'usg',
    min: 101,
    max: 150,
    range: '101–150',
    label: 'Unhealthy for sensitive groups',
    color: '#F0993C',
    ink: 'dark',
    kids: [
      'Move active play indoors, or keep outdoor time short and calm.',
      'Keep children with asthma or breathing conditions inside.',
      'Close windows and doors, and run air purifiers.',
    ],
  },
  {
    id: 'unhealthy',
    min: 151,
    max: 200,
    range: '151–200',
    label: 'Unhealthy',
    color: '#E8553C',
    ink: 'light',
    kids: [
      'Keep all children indoors; cancel outdoor play and field trips.',
      'Keep windows and doors closed and run air purifiers in the rooms children use.',
      'Choose quieter indoor activities and watch for coughing or breathing trouble.',
    ],
  },
  {
    id: 'very-unhealthy',
    min: 201,
    max: 300,
    range: '201–300',
    label: 'Very unhealthy',
    color: '#A05EB5',
    ink: 'light',
    kids: [
      'All activities indoors, in the room with the cleanest air.',
      'Keep air purifiers running and keep doors and windows shut.',
      'If you can’t keep indoor air clean, consider moving children to a cleaner space or closing.',
    ],
  },
  {
    id: 'hazardous',
    min: 301,
    max: AQI_MAX,
    range: '301+',
    label: 'Hazardous',
    color: '#8B3A3A',
    ink: 'light',
    kids: [
      'Keep children indoors with clean air and limit activity.',
      'Consider closing or relocating if indoor air can’t be kept clean.',
      'Follow instructions from local public health.',
    ],
  },
];

export const levelFor = (aqi: number) =>
  aqiLevels.find((l) => aqi >= l.min && aqi <= l.max) ?? aqiLevels[aqiLevels.length - 1];
