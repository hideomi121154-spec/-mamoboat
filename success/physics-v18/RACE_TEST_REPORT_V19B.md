# P4 / Ver.1.9b six-boat force model — numerical report
2026-12-03. Candidate, not production release. Source core is the tested optimized draft (broad-phase contact/wake rejection). 100 seeds (701*i) per input category; same initial profile, wave ON and collision ON, 60Hz. Same seed and normalized .5/.72/.93 input thresholds as baseline Ver1.7, 30Hz.
|grade|complete|valid player ST|player wins|mean finish s|mean first exit s|contacts|pair ticks|post-contact ticks|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|PERFECT|100|100|0|77.2593|9.2410|65|420|420|
|GOOD|100|100|0|76.7264|10.1592|41|335|335|
|MISS|100|100|0|76.5271|10.8555|44|350|350|
All 1800 boats finish; no course, reverse, gate, or pose errors. Max residual overlap 0.011642m. Max impulse 225.47 N·s. No positive contact energy gain detected. 1105/60=18.4167 pair seconds vs 2320/30=77.3333, reduction 76.185%. Contact definitions differ in timestep; same geometry and matched seed/inputs, but multiple changes, not causal proof of impact of solver alone. Post-contact ticks include tiny tolerated overlaps. Repeat seed 701 exact.
IMPORTANT: gameplay balance FAIL. PERFECT improves first exit time but is slower at final finish than MISS on this sample. All player wins zero. Hypothesis: traffic and path choices, motor cap and conservative controller; not yet isolated. Next test paired trajectory segments, isolated player vs traffic, ablation of lane costs and motor cap; evaluate profiles and holdout seeds. Do not add rank bonuses. P4 numerical targets pass, game balance not accepted; device rendering/FPS, comparative footage, official race rules pending. Vertical dynamics one-way, wake simplified, no CFD/capsize/friction/continuous collision. High graphics reused from v1.7, no visual quality claim.
