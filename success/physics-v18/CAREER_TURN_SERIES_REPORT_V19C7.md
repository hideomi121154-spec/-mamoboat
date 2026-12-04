# Career turn series test — 2026-12-04
Implementation ca047ff874530247fca6eb8ee5cd44b48f0c7c2e; draft PR #137.
Career mode only: six independent turn opportunities (three laps, two marks per lap). Each grade applies existing turn-speed config locally, no artificial rank bonus. Missing input settles automatically to MISS; HUD shows six independent results, audio cues distinguish each opportunity. Turn ability widens PERFECT zone (10/18/26% at 10/50/90). Standalone lab retains single turn opportunity; its width also follows turn ability.
84 deterministic races, 12 career seeds per condition, approach strategy, waves/collision on, fourth boat, start tap .5. All 84 player finishes valid; all 504 turn decisions recorded; zero player recorded gate, reverse, boundary or pose errors. JS syntax passed.
|Condition|PERFECT/72|GOOD/72|MISS/72|Mean finish s|Mean rank|Wins|
|---|---:|---:|---:|---:|---:|---:|
|All perfect, turn 50|72|0|0|71.98|2.67|1|
|All good, turn 50|0|72|0|74.07|2.58|0|
|All miss, turn 50|0|0|72|77.92|3.33|0|
|Skip all, turn 50|0|0|72|77.92|3.33|0|
|Tap at first sample >= .62, turn 10|0|72|0|77.32|3.42|0|
|Same, turn 50|0|72|0|74.07|2.58|0|
|Same, turn 90|40|32|0|71.16|2.42|1|
All-perfect is faster but not uniformly better in rank (opponent interactions). Near-boundary taps at high skill can remain GOOD due to discrete sampling; no guarantee of success. No real device, GPU, human usability, additional lanes, or direct tactical input validation. Six prompts could become repetitive; test user preference before finalizing. No change to force or collision equations.
Reproduce: node success/physics-v18/career-turn-series-test-v19c7.mjs
