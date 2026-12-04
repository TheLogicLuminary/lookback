export const AI_LIMITS = {
  maxRetries: 1,
  maxWordCandidates: 150,
  maxBusyDays: 5,
  maxSamplePerDay: 40,
  maxAwardees: 80,
  maxSamplePerMember: 6,
} as const;

export const DEFAULT_OPENAI_MODEL = 'gpt-5.4';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const MAX_AWARDS = 70;

export const AWARD_IDEAS = [
  'Tuesday & Friday Reminder',
  'Voice Note Broadcaster',
  'Reading in 4K Silence',
  'Always Asks About Refreshments',
  'Tuesday Gathering Regular',
  'Friday Gathering Regular',
  'Osogbo Stake Ambassador',
  'Institute Attendance Champ',
  'Late Night Gospel Debater',
  'Sticker Distributor',
  'Stake Notice Board',
  'Human Alarm Clock',
  'Typing Since Morning',
  'Fastest Delete Button',
  'First to Say Amen',
  'Never Leaves Linger Longer',
  'Temple Trip Organizer',
  'Always Late After Saying On My Way',
  'Morning Scripture Sharer',
  'Official Stake Photographer',
  'Wakes Up Dead Chats',
  'Muted Chat Resident',
  'Here for Snacks, Stays for Gist',
  'Forwarded Many Times Regular',
] as const;
