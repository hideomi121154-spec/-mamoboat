# Career balance validation — 2026-12-04
Branch success/3d-career-preview; draft PR #137. Physics core before timing-window change tested with 12 actual career seeds (701+month*7919), 10 conditions, 120 races. Waves and collision on, approach strategy, same CPU seeds, player 4th boat. PERFECT at 0.5, GOOD at .72, MISS at .93 for both opportunities. No player timeout/invalid rank/recorded pose, gate, reverse or boundary errors in this sample.
| Condition | Mean rank | Mean finish s | Wins /12 |
|---|---:|---:|---:|
| All 50, perfect | 2.92 | 73.96 | 0 |
| Start 90 | 2.83 | 73.94 | 0 |
| Turn 90 | 2.33 | 71.61 | 2 |
| Motor 90 | 2.08 | 70.97 | 2 |
| Stamina 90 | 2.83 | 73.53 | 0 |
| Judgment 90 | 2.83 | 74.08 | 0 |
| All 50, good | 4.33 | 76.43 | 0 |
| All 50, miss | 4.83 | 77.00 | 0 |
| Rookie (35/35/45/50/100) | 2.92 | 75.33 | 0 |
| Trained (75/75/75/50/100) | 1.83 | 70.07 | 5 |
Start 90 improved mean ST from .09381 to .04563s, but finish time barely changed. Rather than adding artificial rank bonuses, start skill now widens the visible PERFECT timing zone: half width .09+(start-50)*.001 (clamped .04-.14). Turn zone and GOOD zone unchanged.
Post-change validation: 36 additional races with start input at first sample >=.62, turn input >=.50; same 12 seeds. Start 10/50/90 mean rank 4.50/4.33/2.83, finish 76.72/76.44/73.94s, PERFECT counts 0/0/12, all valid. JS syntax check passed. Timing zone full width 10/18/26% respectively. All tests simulated deterministic taps; human input, iPhone rendering, real-race validity, different lane positions and statistical generalization are unverified. Judgment remains fixed at 50 in career integration; no claim of balance completion.
Reproduce baseline scenario matrix with node success/physics-v18/career-balance-test-v19c7.mjs on commit 6576b3ee34f76c9eca9065bcfb970a13ec52e27b. Timing-window change 30258dd03b0f1519e19c74352d4ab26f36fd52.
