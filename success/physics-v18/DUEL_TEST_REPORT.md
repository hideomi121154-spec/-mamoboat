# Physics 1.9a — two boat interaction
2026-12-03. 30 seeds per scenario; fixed 60Hz. Paired ON/OFF wave and independent collision ON/OFF. The two normal lanes are predefined, not autonomous lane changes. Directional wake kernel and force coefficients are provisional. The contact solver uses an approximate contact point, normal impulse and bounded correction; no friction, capsize or continuous collision detection. Forced collision scenario is intentionally separate from normal finish tests. Same test seed affects initial longitudinal gap in normal scenarios; contact scenario has identical starting state across seeds (repeatability, not independent variations). Wave influence on finish times small. Real device and footage comparison not done. Next stage: six boats with dynamic lane-choice, general course and gate checks; do not claim full engine integration.
```json
{
  "out": {
    "inside": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "contacts": 0,
      "ticks": 0,
      "offTicks": 0,
      "maxDepth": 0,
      "maxResidual": 0,
      "maxImpulse": 0,
      "energyGain": 0,
      "wakeDose": 0,
      "delta": 0,
      "wins": 30
    },
    "outside": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "contacts": 0,
      "ticks": 0,
      "offTicks": 0,
      "maxDepth": 0,
      "maxResidual": 0,
      "maxImpulse": 0,
      "energyGain": 0,
      "wakeDose": 0,
      "delta": 0,
      "wins": 0
    },
    "blocked": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "contacts": 0,
      "ticks": 0,
      "offTicks": 0,
      "maxDepth": 0,
      "maxResidual": 0,
      "maxImpulse": 0,
      "energyGain": 0,
      "wakeDose": 6.964488127269827,
      "delta": 0.03277777777777942,
      "wins": 0
    },
    "wake": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "contacts": 0,
      "ticks": 0,
      "offTicks": 0,
      "maxDepth": 0,
      "maxResidual": 0,
      "maxImpulse": 0,
      "energyGain": 0,
      "wakeDose": 7.352308454304163,
      "delta": 0.008888888888889333,
      "wins": 0
    },
    "contact": {
      "runs": 30,
      "complete": 30,
      "errors": 0,
      "contacts": 30,
      "ticks": 30,
      "offTicks": 4200,
      "maxDepth": 0.06665054038124207,
      "maxResidual": 0.009012043230494093,
      "maxImpulse": 470.8792042004739,
      "energyGain": 0,
      "wakeDose": 0.9919341759366115,
      "delta": 0,
      "wins": 0
    }
  },
  "unit": {
    "parallel": 24.6971484375,
    "crossing": 70.56328125,
    "expired": 0,
    "far": 0,
    "separated": true,
    "overlap": true
  },
  "deterministic": true
}
```
