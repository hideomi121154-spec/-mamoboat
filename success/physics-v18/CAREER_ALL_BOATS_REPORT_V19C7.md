# All-six-boat career validation — 2026-12-04
Draft PR #137. Engine db9c4303b24ea8523f01ba7e220dfa962f8585a7; parent 624731360e3fd9a56f8b32cb6ebee6c422f6ea33.
Player index parameter defaults to 3 in standalone lab. Career rotates boat 1–6 each month, twice per year. Profile, start delta, turn series, HUD, map, camera, audio and result target same player. Result contains boat number; parent rejects a mismatch. Existing history without boat number remains readable. No changes to force coefficients.
72 races: 12 common monthly seeds per boat, start/turn 65, other abilities 50, perfect scripted inputs, approach strategy and waves/collisions on.
|Boat|Wins/12|Mean rank|Mean time s|
|---|---:|---:|---:|
|1|12|1.00|68.84|
|2|12|1.00|70.21|
|3|9|1.25|71.03|
|4|2|2.25|71.11|
|5|1|2.67|72.91|
|6|0|3.42|74.01|
72 valid player finishes, 432 turn decisions, zero player recorded pose/reverse/gate/boundary errors. 26064 prestart camera focus checks, finish camera wide checked per race. Parent mock: 6 valid boat results saved once, 6 mismatches rejected; duplicate delivery checked. Inline syntax checked. No fixed 4th-boat references remain in HTML. Standalone default remains fourth boat. 
Important: inside boats dominate under these conditions; not evidence of real-world course win rates or final game balance. No human input or real GPU/iPhone validation. Fixed lane progression is provisional; actual entry course negotiation is not modeled. Next: evaluate lane balance with rookie/trained profiles and varied inputs before calibration.
Reproduce: node success/physics-v18/career-all-boats-test-v19c7.mjs
