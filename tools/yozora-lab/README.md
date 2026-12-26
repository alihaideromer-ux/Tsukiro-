# Yozora Lab

The HLS Lab and provider workbenches are development/verification tools, not a second production player. They use the canonical package in `packages/yozora-playback` and the staging Worker in `workers/yozora-proxy`.

The staging smoke scripts accept explicit staging endpoints through environment variables; they must never be pointed at production for routine validation.
