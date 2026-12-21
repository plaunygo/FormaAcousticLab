# Forma Acoustic Lab

Синтезатор звуков интерфейса (UI earcons) и тактильных откликов на Rust и Tauri.

Вместо проигрывания готовых сэмплов программа рассчитывает звук в реальном времени через физическое моделирование удара и резонанса материалов (стекло, керамика, дерево, металл, пневматика). На выходе получаются согласованные семейства звуков для всего интерфейса с контролем психоакустической резкости, чтобы клики и уведомления не утомляли при частом использовании.

> *Скриншоты интерфейса:*
> <img width="1470" height="956" alt="image" src="https://github.com/user-attachments/assets/5635d980-6fac-4d33-8bb7-e04a9d9d55c1" />
> <img width="1470" height="956" alt="image" src="https://github.com/user-attachments/assets/141dddc6-230e-4351-a4db-5590ccaa6c11" />
> <img width="1470" height="956" alt="image" src="https://github.com/user-attachments/assets/0261992a-8762-4802-beaa-4016ccff5231" />


---

## Что умеет

* **16 физических пресетов материалов:** жидкое стекло, шёлк, ребристый сапфир, матовый обсидиан, кварцевый камертон и др.
* **Настройка физики контакта:** упругость по модели Ханта–Кроссли (Hunt–Crossley) с мягким предкасанием, термоупругий спад (TED), масштаб пластины и вязкое демпфирование (FDTD-солвер Mindlin–Reissner).
* **Психоакустический контроль:** расчёт резкости Sharpness (DIN 45692) и раздражающего фактора Zwicker PA, осциллограмма и 24-полосный спектр Bark.
* **14 семантических событий UI:** готовая сетка мотивов (`Click`, `Detent`, `Hover`, `Toggle On/Off`, `Confirm`, `Complete`, `Notify`, `Warning`, `Error`, `Critical`, `Undo`, `Refresh`, `Drop`) + микровариации высоты/тембра (±2% Humanize), чтобы повторные клики не звучали как робот.
* **Экспорт и интеграция:** рендер в WAV и Apple CAF (44.1 / 48 кГц, 16/24-bit PCM) с генерацией кода-обёртки для Swift (`AVAudioPlayer` + `NSHapticFeedbackManager`), Kotlin, TypeScript, JSON и Apple AHAP.

---

## Стек

* **DSP и звук:** Rust (`rodio`, `cpal`, `hound`, `rayon`)
* **Десктоп-оболочка:** Tauri v2 (~5 МБ в собранном виде)
* **Интерфейс:** TypeScript, React, Tailwind CSS, Canvas

*(В папке `rust_studio/` также лежит экспериментальная версия полностью на Rust с интерфейсом на `egui` без веб-движка).*

---

## Установка на macOS (Apple Silicon)

1. Скачайте **`Forma Acoustic Lab_0.1.0_aarch64.dmg`** из раздела [Releases](https://github.com).
2. Перетащите приложение в папку **Программы (Applications)**.
3. Приложение не подписано сертификатом Apple Developer ID, поэтому при первом запуске macOS заблокирует его. Снять карантин можно одной командой в Терминале:
   ```bash
   xattr -cr "/Applications/Forma Acoustic Lab.app"
   ```

---

## Сборка из исходников

# На macOS (Apple Silicon / Intel) в терминале VS Code:
   ```bash
   xcode-select --install
   cd rust_studio
   cargo run --release         # Запуск нативного окна без браузера (egui + rodio + Force Touch)
   cargo build --release       # Сборка оптимизированного бинарника target/release/forma_acoustic_studio
   ```

---

## Лицензия

Распространяется под лицензией **Apache License 2.0** — подробности в файле [LICENSE](LICENSE).
