# P4 follow-up — v1.9b4 local approach control
2026-12-03. Numerical P4 acceptance targets met, not full release.
Source: race-lab-v19b4.html commit fcbe3fac9a736f517f578f10315b2f372d46464f. Prior versions preserved.
Diagnostic: reserve strategy, seeds 181–195 x3 grades. 80 contact episodes; 73 turning with either hull >1.3m from target lane; 6 adjacent turning, 1 aligned turning. This is tracking error, not proof of active lane change. 702 pair ticks. Contact snapshots record pre-step positions, projected forward/lateral gaps, closing speed, tracking error and penetration. Restricting lane changes alone did not eliminate contacts.
Candidate: all boats use reserve strategy plus local approach control when corner brake>.05, projected forward range 0–12m, lateral <4.5m, ahead in course progress. Risk taper, target speed limited to max(9,front.v+(along-9)*1.2). No direct rank bonuses or changes to force solver. Compared lateral windows 3.5,3.8,4.5m on seeds181–188; selected 4.5m.
Independent matched holdout seeds231–260, 3 grades, 60Hz, same normalized input .5/.72/.93, all abilities50, waves and collision ON. 
|mode|grade|finish s|rank|wins|pair ticks|episodes|
|---|---|---:|---:|---:|---:|---:|
|reserve|PERFECT|74.505|3.567|1|437|55|
|reserve|GOOD|74.863|4.367|0|126|22|
|reserve|MISS|75.325|4.633|0|259|26|
|approach|PERFECT|75.591|2.833|3|70|11|
|approach|GOOD|76.158|4.600|0|39|4|
|approach|MISS|76.632|5.100|0|31|3|
90/90 each complete, all numerical errors zero. Pair seconds 13.7→2.333 (-82.97%); absolute finish times slower. PERFECT win and rank improved, GOOD/MISS rank worse.
Original 300-seed benchmark (701*i, i1–100, three grades) rerun on published core:
|grade|complete|finish s|rank|wins|pair ticks|episodes|
|---|---:|---:|---:|---:|---:|---:|
|PERFECT|100|75.088|2.82|11|328|34|
|GOOD|100|75.593|4.43|2|177|27|
|MISS|100|76.428|5.09|0|298|19|
300/300 complete; zero reverse/course/gate/pose errors and no positive contact energy gain detected. Pair seconds 803/60=13.383 vs original 1.7 77.333 (-82.69%) and 1.9b 18.417 (-27.33%). 50% original reduction target met. Contact not eliminated. Average finish and rank monotonic in grade. Holdout confirms direction, limited sample. Ability range revalidation and extreme cases pending. Repeat seed: {"deterministic":true,"complete":true,"contactLog":1,"errors":0}. Device rendering/FPS, real footage comparison, actual rules and full game integration unverified. Proceed to P5 graphics and device QA, not production release.
