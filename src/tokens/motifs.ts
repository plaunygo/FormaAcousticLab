export type MotifId =
  | 'click'
  | 'detent'
  | 'hover'
  | 'toggle_on'
  | 'toggle_off'
  | 'confirm'
  | 'complete'
  | 'notify'
  | 'warning'
  | 'error'
  | 'critical'
  | 'undo'
  | 'refresh'
  | 'drop';

export interface MotifStep {
  offsetMs: number;
  pitchRatio: number;
  velocity: number;
  durationScale: number;
  pan: number;
}

export interface EarconMotif {
  id: MotifId;
  label: string;
  subtitle: string;
  steps: readonly MotifStep[];
  windowMs: number;
}

export const EARCON_MOTIFS: readonly EarconMotif[] = [
  {
    id: 'click',
    label: 'Клик',
    subtitle: '1 сухой тап',
    windowMs: 140,
    steps: [{ offsetMs: 0, pitchRatio: 1.0, velocity: 1.0, durationScale: 0.78, pan: 0.0 }],
  },
  {
    id: 'detent',
    label: 'Трещотка',
    subtitle: '1 микро-тик',
    windowMs: 90,
    steps: [{ offsetMs: 0, pitchRatio: 1.32, velocity: 0.68, durationScale: 0.42, pan: 0.08 }],
  },
  {
    id: 'hover',
    label: 'Наведение',
    subtitle: 'Тихий шёпот',
    windowMs: 80,
    steps: [{ offsetMs: 0, pitchRatio: 1.48, velocity: 0.38, durationScale: 0.34, pan: 0.0 }],
  },
  {
    id: 'toggle_on',
    label: 'Вкл',
    subtitle: 'Щелчок вверх ↑',
    windowMs: 180,
    steps: [
      { offsetMs: 0, pitchRatio: 0.94, velocity: 0.72, durationScale: 0.55, pan: -0.14 },
      { offsetMs: 42, pitchRatio: 1.25, velocity: 1.0, durationScale: 0.86, pan: 0.14 },
    ],
  },
  {
    id: 'toggle_off',
    label: 'Выкл',
    subtitle: 'Щелчок вниз ↓',
    windowMs: 180,
    steps: [
      { offsetMs: 0, pitchRatio: 1.18, velocity: 0.78, durationScale: 0.55, pan: 0.14 },
      { offsetMs: 44, pitchRatio: 0.84, velocity: 0.86, durationScale: 0.82, pan: -0.14 },
    ],
  },
  {
    id: 'confirm',
    label: 'Успех',
    subtitle: '2 ноты вверх ♪',
    windowMs: 260,
    steps: [
      { offsetMs: 0, pitchRatio: 1.0, velocity: 0.88, durationScale: 0.85, pan: -0.18 },
      { offsetMs: 82, pitchRatio: 1.5, velocity: 1.0, durationScale: 1.08, pan: 0.18 },
    ],
  },
  {
    id: 'complete',
    label: 'Завершение',
    subtitle: '3-нотный каскад',
    windowMs: 380,
    steps: [
      { offsetMs: 0, pitchRatio: 1.0, velocity: 0.78, durationScale: 0.75, pan: -0.24 },
      { offsetMs: 72, pitchRatio: 1.25, velocity: 0.88, durationScale: 0.85, pan: 0.0 },
      { offsetMs: 152, pitchRatio: 1.5, velocity: 1.0, durationScale: 1.15, pan: 0.24 },
    ],
  },
  {
    id: 'notify',
    label: 'Уведомление',
    subtitle: 'Мягкий призыв',
    windowMs: 300,
    steps: [
      { offsetMs: 0, pitchRatio: 1.12, velocity: 0.74, durationScale: 0.88, pan: -0.12 },
      { offsetMs: 95, pitchRatio: 1.68, velocity: 0.92, durationScale: 1.08, pan: 0.12 },
    ],
  },
  {
    id: 'warning',
    label: 'Предупреждение',
    subtitle: '2 тревожных тона',
    windowMs: 280,
    steps: [
      { offsetMs: 0, pitchRatio: 1.06, velocity: 0.9, durationScale: 0.65, pan: -0.16 },
      { offsetMs: 108, pitchRatio: 0.95, velocity: 0.94, durationScale: 0.78, pan: 0.16 },
    ],
  },
  {
    id: 'error',
    label: 'Ошибка',
    subtitle: '2 глухих удара',
    windowMs: 260,
    steps: [
      { offsetMs: 0, pitchRatio: 0.78, velocity: 0.96, durationScale: 0.72, pan: -0.12 },
      { offsetMs: 92, pitchRatio: 0.66, velocity: 0.88, durationScale: 0.82, pan: 0.12 },
    ],
  },
  {
    id: 'critical',
    label: 'Тревога',
    subtitle: '3 срочных импульса',
    windowMs: 360,
    steps: [
      { offsetMs: 0, pitchRatio: 1.18, velocity: 0.94, durationScale: 0.5, pan: -0.2 },
      { offsetMs: 88, pitchRatio: 1.18, velocity: 0.96, durationScale: 0.5, pan: 0.2 },
      { offsetMs: 176, pitchRatio: 0.88, velocity: 1.0, durationScale: 0.84, pan: 0.0 },
    ],
  },
  {
    id: 'undo',
    label: 'Отмена',
    subtitle: 'Откат назад ↺',
    windowMs: 220,
    steps: [
      { offsetMs: 0, pitchRatio: 1.12, velocity: 0.74, durationScale: 0.58, pan: 0.22 },
      { offsetMs: 56, pitchRatio: 0.88, velocity: 0.82, durationScale: 0.74, pan: -0.22 },
    ],
  },
  {
    id: 'refresh',
    label: 'Обновление',
    subtitle: 'Лёгкий перебор',
    windowMs: 280,
    steps: [
      { offsetMs: 0, pitchRatio: 0.89, velocity: 0.64, durationScale: 0.52, pan: -0.22 },
      { offsetMs: 54, pitchRatio: 1.12, velocity: 0.78, durationScale: 0.56, pan: 0.0 },
      { offsetMs: 112, pitchRatio: 1.41, velocity: 0.9, durationScale: 0.84, pan: 0.22 },
    ],
  },
  {
    id: 'drop',
    label: 'Захват / Сброс',
    subtitle: 'Тактильный вес',
    windowMs: 190,
    steps: [
      { offsetMs: 0, pitchRatio: 0.82, velocity: 0.92, durationScale: 0.9, pan: 0.0 },
      { offsetMs: 48, pitchRatio: 0.74, velocity: 0.48, durationScale: 0.45, pan: 0.06 },
    ],
  },
] as const;
