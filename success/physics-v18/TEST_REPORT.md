# Physics v1.8a/b — baseline and horizontal force lab
2026-12-03. Baseline race-lab-v17.html blob e458efc5de0d6cd15ee3f42d725477d7240a3f4d.
100 seeds (701*i), each of PERFECT/GOOD/MISS, fixed 30Hz, all abilities 50, waves ON. Inputs at normalized .5/.72/.93. All 300 complete and valid; reverse, violations, gate errors zero. Deterministic repeat verified.
|grade|mean finish|mean first-turn exit|wins|contacts|pair ticks|
|---|---:|---:|---:|---:|---:|
|PERFECT|74.776|8.864|4|70|866|
|GOOD|75.831|9.738|0|66|771|
|MISS|76.879|10.914|0|54|683|
Total contact pair time 2320/30=77.333s. P4 target <=38.667 pair seconds. Device FPS unmeasured: use same device and brightness, 10min runs and p95.
P1: 30 seeds per grade at 60/120Hz, 30 seeds each straight acceleration/coast/left/right. Zero nonfinite/timeout/reverse/violation in 180 turn runs. Coast tolerance 1e-7 J/step. 30Hz selectable but not certified. Better grade faster but higher maximum slip; visual comparison remains unverified. All coefficients provisional, no actual boat measurement. P2 next: support force, pitch/roll/heave.
```json
{
  "turn": {
    "PERFECT": {
      "complete": 30,
      "reverse": 0,
      "violations": 0,
      "time": 11.207222222222361,
      "error": 2.4640565792437537,
      "slip": 13.375987540315203,
      "dtDiff": 0.00222386953297542
    },
    "GOOD": {
      "complete": 30,
      "reverse": 0,
      "violations": 0,
      "time": 11.717777777777943,
      "error": 2.4311438431201404,
      "slip": 12.364192092865117,
      "dtDiff": 0.0014204545454385715
    },
    "MISS": {
      "complete": 30,
      "reverse": 0,
      "violations": 0,
      "time": 12.39277777777797,
      "error": 2.517718298781018,
      "slip": 11.209755557415123,
      "dtDiff": 0.0013440860214845348
    }
  },
  "coast": 30,
  "accel": 30,
  "sym": 30,
  "deterministic": true
}
```
