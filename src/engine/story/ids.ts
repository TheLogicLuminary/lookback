export const CHAPTER_IDS = [
  'cover',
  'big-number',
  'headline-act',
  'breaking-news',
  'exam-season',
  'clock',
  'main-characters',
  'queens',
  'birthday-squad',
  'couples',
  'beef',
  'real-oracle',
  'tribes',
  'market',
  'customers',
  'ask-and-answer',
  'the-plug',
  'channel-lord',
  'ghosts',
  'deleted',
  'words-of-year',
  'emoji-wall',
  'by-the-numbers',
  'stake-milestone',
  'awards',
  'final-flyer',
  'board',
] as const;

export const CODE_ONLY: ReadonlySet<string> = new Set(['board']);

export type ChapterId = (typeof CHAPTER_IDS)[number];

export interface Caption {
  headline: string;
  body: string;
}
