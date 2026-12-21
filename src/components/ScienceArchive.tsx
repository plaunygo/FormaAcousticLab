import { GITHUB_REFERENCES, SCIENTIFIC_PAPERS } from '../tokens/references';
import { PALETTE } from '../tokens/palette';
import { RADII, TYPOGRAPHY } from '../tokens/layout';

export function ScienceArchive() {
  return (
    <div className="flex flex-col gap-8">
      <section
        className="border p-6 flex flex-col gap-4"
        style={{
          backgroundColor: PALETTE.surface,
          borderColor: PALETTE.borderHairline,
          borderRadius: RADII.outerPanelPx,
        }}
      >
        <div className="flex flex-col gap-1">
          <h2
            className="text-lg font-semibold"
            style={{ color: PALETTE.inkPrimary, fontFamily: TYPOGRAPHY.fontDisplay }}
          >
            Сборка чистого Rust-приложения под macOS (VS Code + egui + rodio)
          </h2>
          <p className="text-sm" style={{ color: PALETTE.inkSecondary }}>
            Автономное macOS-приложение без браузера и Node.js находится в rust_studio/ (интерфейс egui/eframe поверх Metal, звук rodio + cpal CoreAudio, Force Touch NSHapticFeedbackManager). Альтернативный Tauri v2 бэкенд сохранён в src-tauri/.
          </p>
        </div>

        <pre
          className="overflow-x-auto p-4 text-xs font-mono leading-relaxed border"
          style={{
            backgroundColor: PALETTE.oscilloscopeBg,
            color: PALETTE.inkOnDark,
            borderColor: PALETTE.oscilloscopeGrid,
            borderRadius: RADII.innerCardPx,
            fontFamily: TYPOGRAPHY.fontMono,
          }}
        >
          <code>{`# На macOS (Apple Silicon / Intel) в терминале VS Code:
xcode-select --install
cd rust_studio
cargo run --release         # Запуск нативного окна без браузера (egui + rodio + Force Touch)
cargo build --release       # Сборка оптимизированного бинарника target/release/forma_acoustic_studio`}</code>
        </pre>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2
            className="text-lg font-semibold"
            style={{ color: PALETTE.inkPrimary, fontFamily: TYPOGRAPHY.fontDisplay }}
          >
            Научная база психоакустики и физики UI (10 работ и стандартов)
          </h2>
          <p className="text-xs" style={{ color: PALETTE.inkMuted }}>
            Формулы вынесены в изолированные модули math/ (TypeScript и Rust)
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SCIENTIFIC_PAPERS.map((paper) => (
            <article
              key={paper.title}
              className="border p-5 flex flex-col gap-2.5"
              style={{
                backgroundColor: PALETTE.surface,
                borderColor: PALETTE.borderHairline,
                borderRadius: RADII.outerPanelPx,
              }}
            >
              <div className="flex items-center justify-between gap-3 text-xs">
                <span style={{ color: PALETTE.inkMuted }}>{paper.authors}</span>
                <span
                  className="font-mono tabular-nums font-medium"
                  style={{ color: PALETTE.accentPrimary }}
                >
                  {paper.year}
                </span>
              </div>
              <h3
                className="text-base font-semibold leading-snug"
                style={{ color: PALETTE.inkPrimary, fontFamily: TYPOGRAPHY.fontDisplay }}
              >
                {paper.title}
              </h3>
              <p className="text-xs" style={{ color: PALETTE.inkMuted }}>
                {paper.venue}
              </p>
              <p className="text-sm leading-relaxed" style={{ color: PALETTE.inkSecondary }}>
                {paper.insight}
              </p>
              <p className="text-xs leading-relaxed pt-1" style={{ color: PALETTE.inkPrimary }}>
                <strong>В системе:</strong> {paper.integration}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2
            className="text-lg font-semibold"
            style={{ color: PALETTE.inkPrimary, fontFamily: TYPOGRAPHY.fontDisplay }}
          >
            Открытые научные проекты физического синтеза на GitHub (6)
          </h2>
          <p className="text-xs" style={{ color: PALETTE.inkMuted }}>
            Проверенные алгоритмы FDTD, модальных мешей, Hunt–Crossley и DIN 45692
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {GITHUB_REFERENCES.map((item) => (
            <article
              key={item.repo}
              className="border p-5 flex flex-col gap-2"
              style={{
                backgroundColor: PALETTE.surface,
                borderColor: PALETTE.borderHairline,
                borderRadius: RADII.outerPanelPx,
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <h3
                  className="text-sm font-semibold"
                  style={{ color: PALETTE.inkPrimary, fontFamily: TYPOGRAPHY.fontDisplay }}
                >
                  {item.repo}
                </h3>
                <span
                  className="text-xs font-mono shrink-0"
                  style={{ color: PALETTE.inkMuted }}
                >
                  {item.stack}
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: PALETTE.inkSecondary }}>
                {item.summary}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: PALETTE.inkPrimary }}>
                <strong>Интегрировано:</strong> {item.integrated}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
