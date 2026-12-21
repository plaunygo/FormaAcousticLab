export interface ScientificPaper {
  authors: string;
  year: string;
  title: string;
  venue: string;
  insight: string;
  integration: string;
}

export interface GithubReference {
  repo: string;
  stack: string;
  summary: string;
  integrated: string;
}

export const SCIENTIFIC_PAPERS: readonly ScientificPaper[] = [
  {
    authors: 'W. W. Gaver',
    year: '1993',
    title: 'How do we hear in the world? Explorations of ecological acoustics',
    venue: 'Ecological Psychology, 5(4), 285–313',
    insight:
      'Люди воспринимают не частоты, а физические источники и материалы (стекло, дерево, металл, жидкость).',
    integration:
      '5 экологических пресетов с модальными обертонами (GLASS_CHIME, WOOD_TAP, SOFT_MEMBRANE, WATER_DROP, BRASS_TICK).',
  },
  {
    authors: 'M. M. Blattner, D. A. Sumikawa, R. M. Greenberg',
    year: '1989',
    title: 'Earcons and Icons: Their Structure and Common Design Principles',
    venue: 'Human-Computer Interaction, 4(1), 11–44',
    insight:
      'Короткие ритмические мотивы (earcons), объединённые в семейства, быстрее запоминаются и не перегружают память.',
    integration:
      'Семантические роли событий (CLICK, TOGGLE_ON/OFF, DETENT, CONFIRM, ERROR, UNDO) с общим тембром семейства.',
  },
  {
    authors: 'S. A. Brewster, P. C. Wright, A. D. N. Edwards',
    year: '1993',
    title: "An Evaluation of Earcons for Use in Auditory Human-Computer Interfaces",
    venue: "CHI '93 / INTERCHI",
    insight:
      'Различие тембра и интервала важнее абсолютной высоты, чтобы исключить усталость и путаницу в меню.',
    integration:
      'Отдельные обертональные профили и интервалы квинты/терции для подтверждения и спада для ошибок.',
  },
  {
    authors: 'B. R. Glasberg, B. C. J. Moore',
    year: '1990',
    title: 'Derivation of auditory filter shapes from notched-noise data',
    venue: 'Hearing Research, 47(1–2), 103–138',
    insight:
      'Ширина критической полосы улитки (ERB) растёт с частотой; тоны ближе 1 ERB маскируют друг друга.',
    integration:
      'Функции hz_to_erb, hz_to_cam и проверка маскировки обертонов для чистых не-грязных аккордов UI.',
  },
  {
    authors: 'ISO 226 (2003 / 2023)',
    year: '2023',
    title: 'Acoustics — Normal equal-loudness-level contours',
    venue: 'International Organization for Standardization',
    insight:
      'Слух наиболее чувствителен на 1–5 кГц; низкие частоты кажутся тише при том же SPL, а 3–4 кГц быстрее режут ухо.',
    integration:
      'Автоматическая компенсация громкости: мягкий буст для WOOD_TAP/SOFT_MEMBRANE и аккуратный срез для BRASS_TICK.',
  },
  {
    authors: 'M. E. Altinsoy, W. Fujisaki, M. Di Luca',
    year: '2011',
    title: 'Audio-tactile and visuo-haptic simultaneity windows',
    venue: 'Experimental Brain Research / Presence',
    insight:
      'Слух и осязание жёстче привязаны по времени, чем зрение; ранний тактильно-звуковой отклик ощущается резче задержки ~30–50 мс.',
    integration:
      'Синхронизатор аудио-виброотклика (+4 мс звук после импульса LRA / Force Touch) и контроль окна [-75, +110] мс.',
  },
  {
    authors: 'A. Chaigne, C. Lambourg, D. Matignon',
    year: '2001',
    title: 'Time-domain simulation of damped impacted plates (I & II)',
    venue: 'J. Acoustical Society of America, 109(4), 1422–1447',
    insight:
      'Термоупругое f²-затухание, вязкоупругость и излучение по Паде в сочетании с контактом Герца достоверно воссоздают удар по стеклу.',
    integration:
      'Термоупругое затухание мод TED f² в Rust DSP и радиационное демпфирование в FDTD-солвере.',
  },
  {
    authors: 'S. Bilbao (Edinburgh / NESS)',
    year: '2009',
    title: 'Numerical Sound Synthesis: Staggered FDTD & Mindlin–Reissner Plates',
    venue: 'Wiley / ERC NESS Project',
    insight:
      'Трёхпольная схема Рейсснера–Миндлина (w, ψx, ψy) на разнесённой сетке учитывает поперечный сдвиг толстого стекла с шагом Δt ≈ Δx.',
    integration:
      'Многопоточный 3-польный FDTD-решатель на Rust + Rayon с запеканием импульсной характеристики пластины.',
  },
  {
    authors: 'K. H. Hunt, F. R. E. Crossley',
    year: '1975',
    title: 'Coefficient of restitution interpreted as damping in vibroimpact',
    venue: 'ASME J. Applied Mechanics, 42(2), 440–445',
    insight:
      'Закон F = K·δ^1.5·(1 + (c/K)·δ̇) обнуляет скачок силы при касании/отрыве, точно моделируя гистерезис мягкой подушечки пальца.',
    integration:
      'Связанное ОДУ Ханта–Кроссли + мягкая бархатная подложка касания (pre-touch cushion) без резкой атаки.',
  },
  {
    authors: 'E. Zwicker, H. Fastl · DIN 45692',
    year: '2009',
    title: 'Psychoacoustic Annoyance (PA) & Sharpness S (acum) Standard',
    venue: 'Springer / Deutsches Institut für Normung',
    insight:
      'Резкость S > 1.75 acum (рост веса выше 15.8 Bark ≈ 3 кГц) и шероховатость R (15–300 Гц) определяют индекс раздражения PA.',
    integration:
      'Живой расчёт Sharpness S (DIN 45692), Roughness R и Zwicker Annoyance PA для контроля нулевой усталости.',
  },
] as const;

export const GITHUB_REFERENCES: readonly GithubReference[] = [
  {
    repo: 'SkAT-VG / SDT (Sound Design Toolkit)',
    stack: 'C / Max / Pd',
    summary: 'Экологический синтез твёрдых ударов, трения, пузырьков и жидкостей по физическим моделям.',
    integrated: 'Модель нелинейного удара, капля Миннарта и разделение модальной пластины и эксайтера.',
  },
  {
    repo: 'Eomys / MoSQITo',
    stack: 'Python / SciPy',
    summary: 'Эталонная open-source библиотека расчёта громкости ISO 532-1, резкости DIN 45692 и шероховатости.',
    integrated: 'Формула весовой кривой DIN 45692 g(z > 15.8 Bark) и метрика Psychoacoustic Annoyance Цвиккера.',
  },
  {
    repo: 'jin-woo-lee / torch-fdtd-string (DMSP)',
    stack: 'PyTorch / FDTD',
    summary: 'Дифференцируемый FDTD и модальный синтез физического моделирования с ускорением.',
    integrated: 'Энергосогласованная дискретизация пластин и модальная декомпозиция затухания по частотам.',
  },
  {
    repo: 'grame-cncm / faustlibraries (physmodels.lib)',
    stack: 'Faust / C++ / mesh2faust',
    summary: 'Модальные ударные и волноводные структуры из реальных 2D/3D мешей стекла, дерева и металла.',
    integrated: 'Отношения собственных мод и расщепление вырожденных дублетов резонанса.',
  },
  {
    repo: 'rmichon / mi_faust (CORDIS-ANIMA)',
    stack: 'Faust / Mass-Interaction',
    summary: 'Сеточные масс-пружинные взаимодействия с мягким демпфированным контактом.',
    integrated: 'Параметризация коэффициента восстановления (e) при контакте палец–стекло.',
  },
  {
    repo: 'bsxfun / fdtd_tutorial_asa',
    stack: 'CUDA / Acoustic FDTD',
    summary: 'Разнесённые по времени и пространству сетки (staggered FDTD) и граничные условия излучения.',
    integrated: 'Схема обновления на полушагах (w, ψx, ψy) и двухточечный виртуальный микрофон с ITD.',
  },
] as const;
