# Physics 1.8c — heave / pitch / roll
2026-12-03. Numerical P2 passed. One-way horizontal-to-pose coupling, not CFD or full rigid-body coupling. No real boat measurements. 360 default simulations (6 scenarios × 30 seeds × 2 rates), 180 OFF comparisons and 120 extreme CG simulations. Rest and shift recover to equilibrium. Pose OFF/ON horizontal state identical. Turn final roll remains nonzero (exit controller needs tuning). Real device/footage comparison pending. Synthetic wave not actual wake. Rendering reference height provisional. 60/120Hz only.
```json
{
  "scenarios": {
    "rest": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "peakY": 0.11970454545454545,
      "minY": -0.0063437838063287256,
      "peakPitch": 0.08493475877192982,
      "peakRoll": 0.1297671783625731,
      "endY": 1.6937784971653158e-16,
      "endPitch": 1.0550451299057916e-9,
      "endRoll": 1.4129921659095784e-14,
      "dtDiff": 0.002083333333307187,
      "unchanged": 30
    },
    "shift": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "peakY": 0,
      "minY": 0,
      "peakPitch": 0.06695547668936717,
      "peakRoll": 0.0975623022303267,
      "endY": 0,
      "endPitch": 0.000003220869987083024,
      "endRoll": 1.430079101188766e-7,
      "dtDiff": 0.002083333333307187,
      "unchanged": 30
    },
    "accel": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "peakY": 0.10514307692298536,
      "minY": 0,
      "peakPitch": 0.07814166993087132,
      "peakRoll": 0,
      "endY": 0.10514307692298536,
      "endPitch": 0.07766836254978808,
      "endRoll": 0,
      "dtDiff": 0.002083333333307187,
      "unchanged": 30
    },
    "coast": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "peakY": 0.08815896198373753,
      "minY": 0,
      "peakPitch": 0.008266151322533175,
      "peakRoll": 0,
      "endY": 9.931778138307714e-11,
      "endPitch": 1.3932897441667308e-8,
      "endRoll": 0,
      "dtDiff": 0.002083333333307187,
      "unchanged": 30
    },
    "wave": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "peakY": 0.16783557113940215,
      "minY": 0,
      "peakPitch": 0.08133656963797894,
      "peakRoll": 0.005836412097718341,
      "endY": 0.1051429999147107,
      "endPitch": 0.07766833684865879,
      "endRoll": 1.7090054873397718e-8,
      "dtDiff": 0.002083333333307187,
      "unchanged": 30
    },
    "turn": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "peakY": 0.10514291309364161,
      "minY": 0,
      "peakPitch": 0.09107888475869522,
      "peakRoll": 0.18184432166611417,
      "endY": 0.10514289238639246,
      "endPitch": 0.08028285181146098,
      "endRoll": 0.11014910104452333,
      "dtDiff": 0.0014836795252106073,
      "unchanged": 30
    }
  },
  "limits": {
    "cases": 120,
    "errors": 0
  },
  "deterministic": true
}
```
