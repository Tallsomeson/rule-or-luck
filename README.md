# Rule or Luck

App: Lucky? Tagline: "You got it right. Would your method still work?"
- No login, payments, admin or dashboards. Do not collect names or personal data.
- Three topics only: fractions, negative numbers, decimals.
- Ordinary code decides whether math is right. The AI only matches a student's
  explanation to a rule in a fixed list. Never run AI-written code.
- Never invent results, users, testimonials or accuracy figures.
- Every button works. Mobile and desktop. Plain language for ages 13+.
- Style: off-white background, dark navy text, green = rule works,
  red with an X = rule fails, grey = rule does not apply.
- After each phase, report tests as PASS, FAIL or NOT RUN.

Build a pure JavaScript module with no AI and no database. Compare fractions by
cross-multiplication and decimals as scaled integers, never as floating point.

FRACTIONS: two-digit numerator and denominator, numerator < denominator.
F_SOUND: divide both by their greatest common divisor.
F_CANCEL: delete one matching digit from top and bottom. Check in this order:
top units/bottom tens, tens/tens, units/units, top tens/bottom units.
No match = not applicable. Zero denominator = fails.

SUBTRACTION a - b: integers from -9 to 9.
N_SOUND: a + (-b).
N_ALWAYS_POSITIVE: only when a<0 and b<0; answer is |a - b|.
N_IGNORE_SIGNS: answer is | |a| - |b| |.

DECIMALS: pick the larger of two unequal numbers between 0 and 1, 1-3 places.
D_SOUND: pad with zeros, then compare.
D_LONGER: compare the digits after the point as whole numbers.
D_SHORTER: the number with fewer places is larger; if equal length, compare digits.

Export: applyRule(ruleId, problem), correctAnswer(problem),
breakMap(ruleId) returning 100 fixed, repeatable problems marked
works / fails / not_applicable, including both works and fails for flawed rules.

Write tests:
F_CANCEL 16/64 -> 1/4 works; 12/24 -> 1/4 fails; 15/25 -> 1/2 fails.
N_ALWAYS_POSITIVE -3-(-5) -> 2 works; -5-(-3) -> 2 fails.
D_LONGER 0.625 vs 0.5 works; 0.45 vs 0.6 fails.
D_SHORTER 0.4 vs 0.35 works; 0.75 vs 0.6 fails.
Every SOUND rule has zero fails.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/53043960-181d-4c0e-b0f6-5708b356466e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
