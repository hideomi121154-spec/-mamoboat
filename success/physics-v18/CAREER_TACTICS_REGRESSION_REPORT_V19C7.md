# Career tactical preference regression — 2026-12-04
Engine commit 2be7a39ab42a7487dc5b9b7498fb9af8b7e6a089; test 6e83c4a929f3d48b588ba654681a29f54b87ad93. Draft PR #137.
Initial 12-race screening found identical target-change counts with old bias and no bias. Trial now uses bounded phase-specific scoring after existing lane exclusion checks, with no forced maneuver or artificial rank change. Early start specialist favors outer route; motor specialist prefers outer passing on straight when top speed advantage exists; turn and tactics specialists prefer inner route during approach; champion has modest mixed preferences. Stable preference rather than repeated lateral-change reward selected to reduce unnecessary movements.
Paired 48 scenarios (96 executions), months 1–12, player boats 1/3/4/6, fixed profile, seed and scripted input in each pair; control disables bias only.
|Metric|No bias|Trial|
|---|---:|---:|
|All six boats complete + valid player start|48|48|
|All-boat diagnostic errors|0|0|
|Contact events|9|11|
|Player wins|18|18|
|Motor specialist outward target changes on straight|10|24|
|Start specialist outward target changes before first mark|0|0|
|Turn specialist inward target changes during approach|19|17|
|Tactics specialist inward target changes during approach|14|14|
Finish times of at least one boat changed in 10/48 pairs. Controlled identical-ability decision states (24 checks): start specialist chooses outer on first approach (target 6 vs neutral 0); motor specialist chooses outer on straight (6 vs neutral 0); all six styles retain target 3 with nearby obstruction. Turn/decision specialists select same inner target as neutral in tested state. Changes count target commands, not successful overtakes or official winning techniques. Existing safety filter is not collision guarantee; contacts increased by two. Full distinction of all five styles not established, particularly start and turn. Real device, rendered visual assessment, human operation and independent large samples pending. Do not merge as finished. Next investigate opening spacing/trajectory constraints and inspect visual race playback; do not weaken collision safeguards to force maneuvers.
Reproduce: node success/physics-v18/career-tactics-regression-v19c7.mjs
