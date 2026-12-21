#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SpeakerTarget {
    Studio,
    MacBookPro,
    Iphone,
    AirPods,
    CafeNoise,
}

impl SpeakerTarget {
    pub const ALL: [Self; 5] = [
        Self::Studio,
        Self::MacBookPro,
        Self::Iphone,
        Self::AirPods,
        Self::CafeNoise,
    ];

    pub fn label(self) -> &'static str {
        match self {
            Self::Studio => "Студия (ровная АЧХ)",
            Self::MacBookPro => "Динамики MacBook Pro",
            Self::Iphone => "Динамик iPhone",
            Self::AirPods => "AirPods (наушники)",
            Self::CafeNoise => "Смартфон + шум кафе",
        }
    }

    pub fn short_label(self) -> &'static str {
        match self {
            Self::Studio => "Студия",
            Self::MacBookPro => "MacBook",
            Self::Iphone => "iPhone",
            Self::AirPods => "AirPods",
            Self::CafeNoise => "Шум кафе",
        }
    }
}
