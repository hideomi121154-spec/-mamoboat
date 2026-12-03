# P4 follow-up — Ver.1.9b2 tactical AI candidate
2026-12-03. Status: experimental; NOT accepted as replacement for Ver1.9b.
Hypothesis: first-turn success loses its advantage due to longer subsequent path. 10 matched seeds in 1.9b: PERFECT mean finish 76.917s, MISS 75.953s; mean lane 4.574m vs 1.623m, total distance 1626.74m vs 1576.16m. With fixed initial lanes, PERFECT 78.904s vs MISS 81.466s (2.562s advantage). This supports path-choice contribution, not sole causal proof.
Candidate: increase lane distance cost (corner 0.20→2.4, straight 0.10→1.8) and lane-change reservation distance 20→17m. Same rule for all boats, no direct rank bonus; horizontal, pose and impulse integrators unchanged. Higher power experiment rejected because errors increased. Alternative reservation/traffic changes also rejected for errors or contact.
Validation: 30 seeds 151–180 each grade, all abilities 50, normalized hits .5/.72/.93, same 60Hz/wave/collision ON. Matched baseline comparison:
|grade|old finish|new finish|old mean rank|new mean rank|old pair ticks|new pair ticks|
|---|---:|---:|---:|---:|---:|---:|
|PERFECT|77.8348|73.5468|4.3333|3.3000|83|521|
|GOOD|76.3864|74.7032|3.9667|4.7000|106|305|
|MISS|76.5745|75.0597|4.1000|4.9000|53|242|
Both 90/90 complete, zero course/reverse/gate/pose errors. All player wins zero in both on these 90; candidate PERFECT faster than MISS by 1.513s and average rank better by 1.60. Contact cumulative time old 242/60=4.033s, new 1068/60=17.8s, 4.41x. P4 original 300-seed acceptance not rerun on candidate; cannot claim contact target passed. Additional candidate 50 matched seeds 101–150: PERFECT 74.008s, MISS 75.444s, ranks 3.74 vs 4.80; PERFECT 1/50 wins. All abilities 90, PERFECT 20 seeds 101–120: wins 8/20, mean rank 1.85, 68.485s, no errors. Not representative real-world probabilities.
Decision: publish separate candidate with AI switch, keep stable version untouched; do not proceed to final graphics until contact tradeoff is resolved. Next: estimate lane change risk using swept oriented boxes and time-to-collision; separate distance cost and reservation distance in factorial tests, quantify pair-time, and run matched 300 seeds plus untouched holdout. Real device and official race calibration pending.
