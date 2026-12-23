export interface PromptCard {
  id: string;
  text: string;
  mood: string;
  /** Style this card shows off, when it was added for the brush pack. */
  style?: string;
}

/**
 * The studio's deck of prompt cards. The first 12 are the classic deck; the rest
 * show off the brush pack and the new painters. Mirrored in community/prompt-cards.json.
 */
export const PROMPT_CARDS: PromptCard[] = [
  { id: 'lighthouse-fog', text: 'a lighthouse in fog', mood: 'quiet, mysterious' },
  { id: 'cat-radiator', text: 'sleeping cat on a radiator', mood: 'cozy' },
  { id: 'last-tram', text: 'the last tram', mood: 'night street' },
  { id: 'teapot-opinions', text: 'a teapot with opinions', mood: 'funny' },
  { id: 'canal-rain', text: 'rain on the canal', mood: 'melancholy' },
  { id: 'fox-library', text: 'a fox in a library', mood: 'storybook' },
  { id: 'moon-harbour', text: 'the moon over the harbour', mood: 'wide and calm' },
  { id: 'bicycle-wall', text: 'a bicycle leaning on a wall', mood: 'everyday' },
  { id: 'three-pears', text: 'three pears on a windowsill', mood: 'still life' },
  { id: 'coffee-midnight', text: 'a cup of coffee at midnight', mood: 'late' },
  { id: 'whale-rooftops', text: 'a whale above the rooftops', mood: 'surreal' },
  { id: 'clock-tower', text: 'the old clock tower', mood: 'monumental' },
  { id: 'sumi-crane', text: 'a red-crowned crane in morning mist', mood: 'spare, bold', style: 'Japanese ink wash (sumi-e)' },
  { id: 'sumi-pines', text: 'wind in the pines above a mountain lake', mood: 'quiet power', style: 'Japanese ink wash (sumi-e)' },
  { id: 'illuminated-hare', text: 'a hare in a walled garden under a gold sky', mood: 'jewel-bright', style: 'Medieval manuscript illumination' },
  { id: 'illuminated-ship', text: 'a small ship under a sky of gold stars', mood: 'wonder', style: 'Medieval manuscript illumination' },
  { id: 'charcoal-boat', text: 'an old fishing boat on a winter shore', mood: 'rough, honest', style: 'Charcoal sketch' },
  { id: 'charcoal-storm', text: 'a storm rolling over the moor', mood: 'dramatic', style: 'Charcoal sketch' },
  { id: 'oil-harbour', text: 'a fishing harbour at dusk', mood: 'warm, thick paint', style: 'Oil painting' },
  { id: 'oil-orchard', text: 'an orchard heavy with apples in late sun', mood: 'golden', style: 'Oil painting' },
];

export function cardsForPainter(_painterId: string): PromptCard[] {
  return PROMPT_CARDS;
}
