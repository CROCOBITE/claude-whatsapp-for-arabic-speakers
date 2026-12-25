# Handoffs to Cowork · مَلَفَّاتُ التَّسْلِيمِ

Instructions that Claude Code wrote for Cowork, which runs on the owner's home PC. Each file says what to do, the rules (send nothing, no company systems, no secrets in reports) and what to report back.

| File | For |
|---|---|
| [2026-12-22-device-test.md](2026-12-22-device-test.md) | First device test on the PC, TV and iPhone |
| [2026-12-22-device-test-2.md](2026-12-22-device-test-2.md) | Second device test |
| [2026-12-24-cr15-use-case-export.md](2026-12-24-cr15-use-case-export.md) | Export one day of task messages, **anonymized**, kept on the PC |
| [2026-12-24-cr15-setup.md](2026-12-24-cr15-setup.md) | Install the CR-15 build and set up the task clarifier |
| [2026-12-25-local-test-1.26.0.md](2026-12-25-local-test-1.26.0.md) | **Full local test of 1.26.0**: everything in the 1.25.1 test, plus dark and light mode, read-aloud and the swipe app (CR-19, CR-20) |
| [2026-12-25-local-test-1.25.1.md](2026-12-25-local-test-1.25.1.md) | **Full local test before go-live:** install 1.25.1, the easy panel, screens and archive, logs, network, assistant behaviour |
| [2026-12-25-check-1.24.2.md](2026-12-25-check-1.24.2.md) | Check 1.24.2: update time, no key in the log, relink the screens, network check, panel from a link, instant replies, archive and tasks tabs |
| [2026-12-24-update-1.24.1-check.md](2026-12-24-update-1.24.1-check.md) | After the clock fix: update to 1.24.1, check Stop/Start, instant replies, network, archive |
| [2026-12-24-chrome-extension-install.md](2026-12-24-chrome-extension-install.md) | Install «Salma for Chrome» in developer mode and check that it opens (B6) |

Tools: [../../windows/tools/salma-check.ps1](../../windows/tools/salma-check.ps1) is a read-only diagnostic for the PC. It checks the build, Node, the panel, the LAN IP, the network profile, ports, firewall rules and ffmpeg, and prints masked logs.
