# Career lane balance trial — 2026-12-04
Implementation 30ccf050a896efc999187150bc131e42eb533f33; draft PR #137. Career only, standalone unchanged. Turn-speed target scaled by sqrt(clamp(1+actual lane/R,.85,1.5)); physically motivated by constant lateral acceleration, not calibrated real craft data. CPU turn grades per boat/seed and ability, no rank bonus. Two changes combined; individual causal effects not isolated. Initial screening used 4 seeds; final holdout used monthly seeds 5–12.
| Profile | Boat | Wins/8 | Mean rank | CPU errors |
|---|---:|---:|---:|---:|
|baseline mid|1|8|1.00|0|
|baseline mid|6|0|3.13|0|
|rookie|1|0|4.00|0|
|rookie|2|0|3.88|0|
|rookie|3|0|5.38|0|
|rookie|4|0|5.13|0|
|rookie|5|0|5.25|0|
|rookie|6|0|4.75|11|
|mid|1|7|1.25|0|
|mid|2|6|1.25|0|
|mid|3|5|1.63|0|
|mid|4|4|1.63|0|
|mid|5|5|1.38|0|
|mid|6|3|1.75|0|
|trained|1|8|1.00|0|
|trained|2|8|1.00|0|
|trained|3|8|1.00|6|
|trained|4|8|1.00|0|
|trained|5|8|1.00|0|
|trained|6|8|1.00|0|
144 trial races and 16 paired baseline races; all 160 player finishes valid, no player recorded errors or timeouts. 17 CPU error ticks in two trial races, unresolved:
- rookie, player 6, seed 48215, CPU 4: {"seed":48215,"boat":4,"violations":0,"reverse":0,"gate":0,"pose":11}
- trained, player 3, seed 64053, CPU 6: {"seed":64053,"boat":6,"violations":0,"reverse":0,"gate":0,"pose":6}
Mid profile (65/65/50/50/50) with perfect input: 1st boat 8/8 -> 7/8 wins, 6th boat 0/8 -> 3/8. Rookie uses GOOD input; trained uses PERFECT, so profile comparison confounds skill and input. Trained wins 48/48 holdout; further challenge calibration needed. Actual user and GPU/iPhone tests pending. Not a release-ready balance. Next: investigate CPU anomalies, separate ability from input, design rival tiers and test mixed human-like input. 
Reproduce: node success/physics-v18/career-lane-balance-test-v19c7.mjs
