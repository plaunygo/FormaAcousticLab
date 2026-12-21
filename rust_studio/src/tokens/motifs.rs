pub struct MotifStep {
    pub offset_ms: f64,
    pub pitch_ratio: f64,
    pub velocity: f64,
    pub duration_scale: f64,
    pub pan: f64,
}

pub struct EarconMotif {
    pub id: &'static str,
    pub label: &'static str,
    pub subtitle: &'static str,
    pub window_ms: f64,
    pub steps: &'static [MotifStep],
}

pub const EARCON_MOTIFS: &[EarconMotif] = &[
    EarconMotif {
        id: "click",
        label: "Клик",
        subtitle: "1 сухой тап",
        window_ms: 140.0,
        steps: &[MotifStep { offset_ms: 0.0, pitch_ratio: 1.0, velocity: 1.0, duration_scale: 0.78, pan: 0.0 }],
    },
    EarconMotif {
        id: "detent",
        label: "Трещотка",
        subtitle: "1 микро-тик",
        window_ms: 90.0,
        steps: &[MotifStep { offset_ms: 0.0, pitch_ratio: 1.32, velocity: 0.68, duration_scale: 0.42, pan: 0.08 }],
    },
    EarconMotif {
        id: "hover",
        label: "Наведение",
        subtitle: "Тихий шёпот",
        window_ms: 80.0,
        steps: &[MotifStep { offset_ms: 0.0, pitch_ratio: 1.48, velocity: 0.38, duration_scale: 0.34, pan: 0.0 }],
    },
    EarconMotif {
        id: "toggle_on",
        label: "Вкл",
        subtitle: "Щелчок вверх",
        window_ms: 180.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 0.94, velocity: 0.72, duration_scale: 0.55, pan: -0.14 },
            MotifStep { offset_ms: 42.0, pitch_ratio: 1.25, velocity: 1.0, duration_scale: 0.86, pan: 0.14 },
        ],
    },
    EarconMotif {
        id: "toggle_off",
        label: "Выкл",
        subtitle: "Щелчок вниз",
        window_ms: 180.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 1.18, velocity: 0.78, duration_scale: 0.55, pan: 0.14 },
            MotifStep { offset_ms: 44.0, pitch_ratio: 0.84, velocity: 0.86, duration_scale: 0.82, pan: -0.14 },
        ],
    },
    EarconMotif {
        id: "confirm",
        label: "Успех",
        subtitle: "2 ноты вверх",
        window_ms: 260.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 1.0, velocity: 0.88, duration_scale: 0.85, pan: -0.18 },
            MotifStep { offset_ms: 82.0, pitch_ratio: 1.5, velocity: 1.0, duration_scale: 1.08, pan: 0.18 },
        ],
    },
    EarconMotif {
        id: "complete",
        label: "Завершение",
        subtitle: "3-нотный каскад",
        window_ms: 380.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 1.0, velocity: 0.78, duration_scale: 0.75, pan: -0.24 },
            MotifStep { offset_ms: 72.0, pitch_ratio: 1.25, velocity: 0.88, duration_scale: 0.85, pan: 0.0 },
            MotifStep { offset_ms: 152.0, pitch_ratio: 1.5, velocity: 1.0, duration_scale: 1.15, pan: 0.24 },
        ],
    },
    EarconMotif {
        id: "notify",
        label: "Уведомление",
        subtitle: "Мягкий призыв",
        window_ms: 300.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 1.12, velocity: 0.74, duration_scale: 0.88, pan: -0.12 },
            MotifStep { offset_ms: 95.0, pitch_ratio: 1.68, velocity: 0.92, duration_scale: 1.08, pan: 0.12 },
        ],
    },
    EarconMotif {
        id: "warning",
        label: "Предупреждение",
        subtitle: "2 тревожных тона",
        window_ms: 280.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 1.06, velocity: 0.9, duration_scale: 0.65, pan: -0.16 },
            MotifStep { offset_ms: 108.0, pitch_ratio: 0.95, velocity: 0.94, duration_scale: 0.78, pan: 0.16 },
        ],
    },
    EarconMotif {
        id: "error",
        label: "Ошибка",
        subtitle: "2 глухих удара",
        window_ms: 260.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 0.78, velocity: 0.96, duration_scale: 0.72, pan: -0.12 },
            MotifStep { offset_ms: 92.0, pitch_ratio: 0.66, velocity: 0.88, duration_scale: 0.82, pan: 0.12 },
        ],
    },
    EarconMotif {
        id: "critical",
        label: "Тревога",
        subtitle: "3 срочных импульса",
        window_ms: 360.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 1.18, velocity: 0.94, duration_scale: 0.5, pan: -0.2 },
            MotifStep { offset_ms: 88.0, pitch_ratio: 1.18, velocity: 0.96, duration_scale: 0.5, pan: 0.2 },
            MotifStep { offset_ms: 176.0, pitch_ratio: 0.88, velocity: 1.0, duration_scale: 0.84, pan: 0.0 },
        ],
    },
    EarconMotif {
        id: "undo",
        label: "Отмена",
        subtitle: "Откат назад",
        window_ms: 220.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 1.12, velocity: 0.74, duration_scale: 0.58, pan: 0.22 },
            MotifStep { offset_ms: 56.0, pitch_ratio: 0.88, velocity: 0.82, duration_scale: 0.74, pan: -0.22 },
        ],
    },
    EarconMotif {
        id: "refresh",
        label: "Обновление",
        subtitle: "Лёгкий перебор",
        window_ms: 280.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 0.89, velocity: 0.64, duration_scale: 0.52, pan: -0.22 },
            MotifStep { offset_ms: 54.0, pitch_ratio: 1.12, velocity: 0.78, duration_scale: 0.56, pan: 0.0 },
            MotifStep { offset_ms: 112.0, pitch_ratio: 1.41, velocity: 0.9, duration_scale: 0.84, pan: 0.22 },
        ],
    },
    EarconMotif {
        id: "drop",
        label: "Захват / Сброс",
        subtitle: "Тактильный вес",
        window_ms: 190.0,
        steps: &[
            MotifStep { offset_ms: 0.0, pitch_ratio: 0.82, velocity: 0.92, duration_scale: 0.9, pan: 0.0 },
            MotifStep { offset_ms: 48.0, pitch_ratio: 0.74, velocity: 0.48, duration_scale: 0.45, pan: 0.06 },
        ],
    },
];
