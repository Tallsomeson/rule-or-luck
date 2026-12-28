/**
 * Lucky? math engine.
 *
 * This module deliberately uses ordinary deterministic JavaScript only:
 * no AI, no storage, no randomness, and no floating-point decimal comparison.
 */

export const RULE_IDS = Object.freeze([
  "F_SOUND",
  "F_CANCEL",
  "N_SOUND",
  "N_ALWAYS_POSITIVE",
  "N_IGNORE_SIGNS",
  "D_SOUND",
  "D_LONGER",
  "D_SHORTER",
]);

const RULE_TOPICS = Object.freeze({
  F_SOUND: "fractions",
  F_CANCEL: "fractions",
  N_SOUND: "negative",
  N_ALWAYS_POSITIVE: "negative",
  N_IGNORE_SIGNS: "negative",
  D_SOUND: "decimals",
  D_LONGER: "decimals",
  D_SHORTER: "decimals",
});

function gcd(a, b) {
  let left = Math.abs(a);
  let right = Math.abs(b);
  while (right !== 0) {
    const remainder = left % right;
    left = right;
    right = remainder;
  }
  return left;
}

function reduceFraction(numerator, denominator) {
  const divisor = gcd(numerator, denominator);
  return {
    numerator: numerator / divisor,
    denominator: denominator / divisor,
  };
}

function scaledForComparison(value, places) {
  return value * 10 ** (3 - places);
}

function compareDecimals(problem) {
  const left = scaledForComparison(problem.left, problem.leftPlaces);
  const right = scaledForComparison(problem.right, problem.rightPlaces);
  if (left === right) {
    throw new Error("Decimal problems must contain two unequal numbers.");
  }
  return left > right ? "left" : "right";
}

function assertRuleTopic(ruleId, problem) {
  const topic = RULE_TOPICS[ruleId];
  if (!topic) {
    throw new Error(`Unknown rule: ${ruleId}`);
  }
  if (!problem || problem.topic !== topic) {
    throw new Error(`${ruleId} needs a ${topic} problem.`);
  }
}

/** Return the mathematically correct answer without using floating point. */
export function correctAnswer(problem) {
  if (!problem || !problem.topic) {
    throw new Error("A problem with a topic is required.");
  }

  switch (problem.topic) {
    case "fractions":
      return reduceFraction(problem.numerator, problem.denominator);
    case "negative":
      return problem.a - problem.b;
    case "decimals":
      return compareDecimals(problem);
    default:
      throw new Error(`Unknown problem topic: ${problem.topic}`);
  }
}

/**
 * Apply one fixed rule. A null result means the rule does not apply.
 * Fraction answers are { numerator, denominator }; subtraction answers are
 * integers; decimal answers are "left" or "right".
 */
export function applyRule(ruleId, problem) {
  assertRuleTopic(ruleId, problem);

  switch (ruleId) {
    case "F_SOUND":
      return reduceFraction(problem.numerator, problem.denominator);

    case "F_CANCEL": {
      const top = String(problem.numerator);
      const bottom = String(problem.denominator);
      if (top.length !== 2 || bottom.length !== 2) {
        throw new Error("F_CANCEL needs two-digit numerators and denominators.");
      }

      // Required order: top units/bottom tens, tens/tens, units/units,
      // top tens/bottom units.
      const positions = [
        [1, 0],
        [0, 0],
        [1, 1],
        [0, 1],
      ];

      for (const [topIndex, bottomIndex] of positions) {
        if (top[topIndex] === bottom[bottomIndex]) {
          const remainingTop = top[1 - topIndex];
          const remainingBottom = bottom[1 - bottomIndex];
          return {
            numerator: Number(remainingTop),
            denominator: Number(remainingBottom),
          };
        }
      }
      return null;
    }

    case "N_SOUND":
      return problem.a + -problem.b;

    case "N_ALWAYS_POSITIVE":
      if (problem.a >= 0 || problem.b >= 0) {
        return null;
      }
      return Math.abs(problem.a - problem.b);

    case "N_IGNORE_SIGNS":
      return Math.abs(Math.abs(problem.a) - Math.abs(problem.b));

    case "D_SOUND":
      return compareDecimals(problem);

    case "D_LONGER":
      return problem.left > problem.right ? "left" : "right";

    case "D_SHORTER":
      if (problem.leftPlaces !== problem.rightPlaces) {
        return problem.leftPlaces < problem.rightPlaces ? "left" : "right";
      }
      return problem.left > problem.right ? "left" : "right";

    default:
      throw new Error(`Unknown rule: ${ruleId}`);
  }
}

function answersMatch(problem, actual, expected) {
  switch (problem.topic) {
    case "fractions":
      return (
        actual !== null &&
        typeof actual === "object" &&
        actual.denominator !== 0 &&
        actual.numerator * expected.denominator ===
          expected.numerator * actual.denominator
      );
    case "negative":
    case "decimals":
      return actual === expected;
    default:
      return false;
  }
}

function fractionProblem(numerator, denominator) {
  return { topic: "fractions", numerator, denominator };
}

function negativeProblem(a, b) {
  return { topic: "negative", a, b };
}

function decimalProblem(left, leftPlaces, right, rightPlaces) {
  return { topic: "decimals", left, leftPlaces, right, rightPlaces };
}

function buildFractionProblems() {
  const problems = [];
  const seen = new Set();
  const add = (numerator, denominator) => {
    const key = `${numerator}/${denominator}`;
    if (!seen.has(key) && problems.length < 100) {
      seen.add(key);
      problems.push(fractionProblem(numerator, denominator));
    }
  };

  // Required examples, plus cases for every cancellation outcome.
  add(16, 64);
  add(12, 24);
  add(15, 25);
  add(19, 95);
  add(26, 65);
  add(12, 20);
  add(12, 34);
  add(10, 20);

  let denominator = 20;
  let round = 0;
  while (problems.length < 100) {
    const range = denominator - 10;
    const numerator = 10 + ((denominator * 17 + round * 29) % range);
    add(numerator, denominator);
    denominator += 1;
    if (denominator > 99) {
      denominator = 20;
      round += 1;
    }
  }
  return problems;
}

function buildNegativeProblems() {
  const problems = [];
  const seen = new Set();
  const add = (a, b) => {
    const key = `${a},${b}`;
    if (!seen.has(key) && problems.length < 100) {
      seen.add(key);
      problems.push(negativeProblem(a, b));
    }
  };

  add(-3, -5);
  add(-5, -3);
  add(4, 2);
  add(2, 4);
  add(5, -3);
  add(-5, 3);
  add(0, 0);
  add(-2, -2);
  add(3, 3);

  for (let a = -9; a <= 9 && problems.length < 100; a += 1) {
    for (let b = -9; b <= 9 && problems.length < 100; b += 1) {
      if (((a + 9) * 19 + (b + 9)) % 3 === 0) {
        add(a, b);
      }
    }
  }
  return problems;
}

function buildDecimalProblems() {
  const problems = [];
  const seen = new Set();
  const add = (left, leftPlaces, right, rightPlaces) => {
    if (left % 10 === 0 || right % 10 === 0) return;
    if (scaledForComparison(left, leftPlaces) === scaledForComparison(right, rightPlaces)) return;
    const key = `${left}.${leftPlaces}|${right}.${rightPlaces}`;
    if (!seen.has(key) && problems.length < 100) {
      seen.add(key);
      problems.push(decimalProblem(left, leftPlaces, right, rightPlaces));
    }
  };

  // Required examples for both flawed decimal shortcuts.
  add(625, 3, 5, 1);
  add(45, 2, 6, 1);
  add(4, 1, 35, 2);
  add(75, 2, 6, 1);

  // Thirteen deterministic problems per place-length pairing gives broad
  // coverage while preserving exactly 100 unique, repeatable problems.
  for (let leftPlaces = 1; leftPlaces <= 3 && problems.length < 100; leftPlaces += 1) {
    for (let rightPlaces = 1; rightPlaces <= 3 && problems.length < 100; rightPlaces += 1) {
      const target = problems.length + 13;
      const leftLimit = 10 ** leftPlaces;
      const rightLimit = 10 ** rightPlaces;
      for (let left = 1; left < leftLimit && problems.length < target && problems.length < 100; left += 1) {
        const start = (left * 17 + leftPlaces * 11 + rightPlaces * 7) % (rightLimit - 1);
        for (let offset = 0; offset < rightLimit - 1; offset += 1) {
          const right = 1 + ((start + offset) % (rightLimit - 1));
          const before = problems.length;
          add(left, leftPlaces, right, rightPlaces);
          if (problems.length > before) break;
        }
      }
    }
  }
  return problems;
}

function problemsForRule(ruleId) {
  switch (RULE_TOPICS[ruleId]) {
    case "fractions":
      return buildFractionProblems();
    case "negative":
      return buildNegativeProblems();
    case "decimals":
      return buildDecimalProblems();
    default:
      throw new Error(`Unknown rule: ${ruleId}`);
  }
}

/**
 * Return 100 fixed problems, each marked works, fails, or not_applicable.
 * Every call rebuilds the same fresh array in the same order.
 */
export function breakMap(ruleId) {
  if (!RULE_TOPICS[ruleId]) {
    throw new Error(`Unknown rule: ${ruleId}`);
  }

  return problemsForRule(ruleId).map((problem, index) => {
    const expected = correctAnswer(problem);
    const actual = applyRule(ruleId, problem);
    const status = actual === null
      ? "not_applicable"
      : answersMatch(problem, actual, expected)
        ? "works"
        : "fails";
    return {
      id: `${ruleId}-${String(index + 1).padStart(3, "0")}`,
      problem,
      expected,
      actual,
      status,
    };
  });
}

/** Format a scaled integer as a decimal string without creating a float. */
export function formatDecimal(value, places) {
  if (!Number.isInteger(value) || !Number.isInteger(places) || places < 1 || places > 3) {
    throw new Error("formatDecimal needs an integer value and 1–3 decimal places.");
  }
  return `0.${String(value).padStart(places, "0")}`;
}

export function formatProblem(problem) {
  switch (problem.topic) {
    case "fractions":
      return `${problem.numerator}/${problem.denominator}`;
    case "negative":
      return `${problem.a} - (${problem.b})`;
    case "decimals":
      return `${formatDecimal(problem.left, problem.leftPlaces)} vs ${formatDecimal(problem.right, problem.rightPlaces)}`;
    default:
      return "Unknown problem";
  }
}

export function formatAnswer(problem, answer) {
  if (answer === null) return "Not applicable";
  switch (problem.topic) {
    case "fractions":
      return `${answer.numerator}/${answer.denominator}${answer.denominator === 0 ? " (undefined)" : ""}`;
    case "negative":
      return String(answer);
    case "decimals":
      return answer === "left"
        ? formatDecimal(problem.left, problem.leftPlaces)
        : formatDecimal(problem.right, problem.rightPlaces);
    default:
      return "Unknown answer";
  }
}
