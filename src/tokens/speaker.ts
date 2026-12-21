export type SpeakerTargetId = 'studio' | 'macbook' | 'iphone' | 'airpods' | 'cafe';

export interface SpeakerTarget {
  id: SpeakerTargetId;
  label: string;
  shortLabel: string;
}

export const SPEAKER_TARGETS: readonly SpeakerTarget[] = [
  { id: 'studio', label: 'Студия (ровная АЧХ)', shortLabel: 'Студия' },
  { id: 'macbook', label: 'Динамики MacBook Pro', shortLabel: 'MacBook' },
  { id: 'iphone', label: 'Динамик iPhone', shortLabel: 'iPhone' },
  { id: 'airpods', label: 'AirPods (наушники)', shortLabel: 'AirPods' },
  { id: 'cafe', label: 'Смартфон + шум кафе', shortLabel: 'Шум кафе' },
] as const;
