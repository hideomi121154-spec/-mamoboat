# Career rivals trial — 2026-12-04
Engine f1e0c26d59954eb81298d3518333ce5a9ca2adc0; career integration 9f47a17cd3dcee1f86876a8dc1829f28cf9d4d66; draft PR #137.
Five existing cast members are CPU opponents. Named profiles and tactic preferences: 天城美海 motor, 陽川大和 start, 東雲玲 turn, 黒崎龍一 champion, 桜井凛 tactics. Fixed difficulty by calendar month (-16/-5/+5), no adjustment based on player performance. Seeded +/-3 ability variation and start variation, existing safety checks retained before lane preference scoring. Rotation by month; display names in lineup and rankings. No new images, direct tactic commands, or exact real-world winning maneuver classification.
72 deterministic races, early months 1–4 and late months 9–12, three player lanes (1,4,6), 12 per condition, same seed by month. Stage comparison uses different seeds; does not isolate tier alone. Start+turn taps .5 (PERFECT) or .72 (GOOD).
|Profile|Stage|Wins/12|Mean rank|CPU error ticks|
|---|---|---:|---:|---:|
|mid|early|9|1.25|0|
|mid|late|2|2.08|18|
|trained|early|12|1.00|0|
|trained|late|11|1.08|2|
|trainedGood|early|11|1.08|0|
|trainedGood|late|1|2.67|0|
All 72 player finishes valid, no player error ticks; 20 CPU error ticks, unresolved:
- {"seed":79891,"player":4,"boat":5,"rival":"re","pose":18,"gate":0,"reverse":0,"violations":0}
- {"seed":79891,"player":1,"boat":5,"rival":"re","pose":2,"gate":0,"reverse":0,"violations":0}
Both inline scripts syntax checked. Observed tactical decision labels do not prove distinct winning styles: especially the turn specialist had more outside than inside decisions in late samples; no claim that each favorite tactic dominates. Need isolate preference effects and tune only after CPU pose regression. No human/device/GPU test. Career only; not merged or deployed.
Reproduce: node success/physics-v18/career-rivals-test-v19c7.mjs
