import { PALETTE } from '../tokens/palette';
import { RADII, SPACING, TYPOGRAPHY } from '../tokens/layout';

export type StudioTab = 'studio' | 'export' | 'science';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  onQuickExportPack: () => void;
}

export function TopBar({ activeTab, onSelectTab, onQuickExportPack }: TopBarProps) {
  const navItems: { id: StudioTab; label: string }[] = [
    { id: 'studio', label: 'Синтез и мотивы' },
    { id: 'export', label: 'Пакетный экспорт' },
    { id: 'science', label: 'Научная база и Rust' },
  ];

  return (
    <header
      className="w-full border-b"
      style={{
        backgroundColor: PALETTE.surface,
        borderColor: PALETTE.borderHairline,
      }}
    >
      <div
        className="mx-auto flex items-center justify-between gap-4 md:gap-8 px-4 md:px-6"
        style={{
          maxWidth: SPACING.containerMaxWidthPx,
          minHeight: SPACING.headerHeightPx,
        }}
      >
        <button
          type="button"
          onClick={() => onSelectTab('studio')}
          className="text-left font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            fontFamily: TYPOGRAPHY.fontDisplay,
            fontSize: TYPOGRAPHY.scale.section,
            color: PALETTE.inkPrimary,
          }}
        >
          Forma Acoustic Lab
        </button>

        <nav className="hidden md:flex items-center gap-6" aria-label="Разделы студии">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer"
                style={{
                  color: isActive ? PALETTE.inkPrimary : PALETTE.inkSecondary,
                  borderBottomColor: isActive ? PALETTE.accentPrimary : 'transparent',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onQuickExportPack}
            className="px-3.5 md:px-4 py-2 text-xs md:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: PALETTE.surfaceActive,
              color: PALETTE.inkOnDark,
              borderRadius: RADII.buttonPx,
              minHeight: SPACING.touchTargetMinPx,
            }}
          >
            Экспорт пакета
          </button>
        </div>
      </div>

      <nav
        className="flex md:hidden items-center justify-between gap-2 px-4 pb-2 border-t"
        style={{ borderColor: PALETTE.borderHairline }}
        aria-label="Мобильная навигация"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className="py-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer"
              style={{
                color: isActive ? PALETTE.inkPrimary : PALETTE.inkSecondary,
                borderBottomColor: isActive ? PALETTE.accentPrimary : 'transparent',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
