/**
 * Exam-shaped multi-case templates — loans and bonds.
 *
 * Scenario types the real-exam blueprint draws on that the bank lacked:
 * interest-only periods and capitalised interest, geometrically and
 * arithmetically varying loan payments, missed payments, quarterly payments
 * at an annual effective rate, call schedules with declining premiums,
 * selling a bond before maturity, yields quoted as annual effective rates on
 * semiannual bonds, and redemption at a premium. Level 1 asks a direct
 * question; level 2 an inverse or multi-date question about the same
 * situation; each level has several cases.
 */
import type { AnswerFormat, Difficulty, QuestionDraft, QuestionTemplate } from "../types";
import type { MisconceptionId } from "../misconceptions";
import type { Rng } from "../random";
import { MONEY2, amt, gridAmount, gridRate, ord, pc, step } from "./kit";
import { K, X, add, adue, an, at, da, div, geoA, ia, mul, nameOf, pick, pow, sn, std, sub, sum, vt, type Eq, type Trap } from "./elite-kit";

const PCT3: AnswerFormat = { kind: "percent", decimals: 3 };
const pct = (x: number) => pc(x, 3);
const t = (id: MisconceptionId, value: X | Eq, label: string, method: string, feedback: string): Trap => ({ id, value, label, method, feedback });
const flows = (n: number, term: (k: number) => X): X => sum(Array.from({ length: n }, (_, k) => term(k)));
const caseOf = <T extends string>(rng: Rng, level: Difficulty, direct: readonly T[], harder: readonly T[]): T => pick(rng, level === 1 ? direct : harder);
/** Price of a bond: coupon c per period for n periods at rate j per period, redemption C. */
const bondPrice = (c: number, C: number, j: number | X, n: number) => add(mul(c, an(j, n)), mul(C, vt(j, n)));

// ===================================================================== LOANS 1: interest-only period, then amortization

const interestOnly: QuestionTemplate = {
  id: "ex-loan-interest-only",
  family: "ex-loan-interest-only",
  topic: "LOANS",
  levels: [1, 2],
  objective: "LOANS.amortization",
  secondary: ["LOANS.principal_interest", "LOANS.outstanding_balance"],
  reasoning: ["cashflow_modelling", "valuation_dates", "formula_selection"],
  soaConcept: "A loan on which only interest is paid for the first years, then amortized by level payments: total interest, a later balance, or the cost of capitalising the interest instead.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const L = gridAmount(rng, 20000, 300000, 1000);
    const i = gridRate(rng, 0.03, 0.09, 0.0025);
    const k = rng.int(2, 6);
    const n = rng.int(8, 25);
    const P = div(L, an(i, n));
    const kase = caseOf(rng, level, ["total-interest", "balance"] as const, ["capitalise"] as const);
    const setup = `${name} borrows ${amt(L)} at an annual effective rate of ${pct(i)}. For the first ${k} years ${name} pays only the interest due at the end of each year; the loan is then repaid by level payments at the end of each year for ${n} years.`;
    if (kase === "total-interest") {
      const ans = add(K(k * i * L), sub(mul(n, P), L));
      return std({
        stem: `${setup}\n\nCalculate the total interest paid over the life of the loan.`,
        fmt: MONEY2,
        answer: ans,
        model: sub(add(K(k * i * L), flows(n, () => P)), L),
        modelDescription: "Everything paid minus the amount borrowed.",
        traps: [
          t("CONC_DOUBLE_COUNTED", sub(mul(n, P), L), "interest-only years left out", "Counted only the amortization period's interest.", `The first ${k} years' payments are all interest.`),
          t("VAR_TOTAL_FOR_COMPONENT", add(K(k * i * L), mul(n, P)), "total payments", "Gave the total of all payments.", "Subtract the principal repaid."),
          t("SEQ_TERM_COUNT", sub(mul(n + k, div(L, an(i, n + k))), L), "amortized over the whole term", `Amortized over ${n + k} years from the start.`, `Amortization starts after year ${k}.`),
          t("MODEL_INTEREST_ON_ORIGINAL", K((n + k) * i * L), "interest on the original loan every year", "Charged interest on the full loan every year.", "Once amortization starts, interest is on the falling balance."),
          t("TIMING_IMMEDIATE_AS_DUE", add(K(k * i * L), sub(mul(n, div(L, adue(i, n))), L)), "level payments in advance", "Used an annuity-due for the level payments.", "Payments are at the end of each year."),
        ],
        steps: [
          step("A.simple", "Interest-only payments.", ["I_1", k * i * L, "interest in the first years"], ["L", "i"]),
          step("D.loan-payment", "Level payment once amortization starts.", ["P", P.v, "level payment"], ["L", "i"], { rearranged: true }),
          step("D.total-interest", "Payments minus principal.", ["I", ans.v, "total interest"], ["I_1", "P"]),
        ],
        methods: ["decomposition"],
        reasoning: "Total interest = k·iL + (nP − L), with P = L / a(n).",
        intuition: "During the interest-only years the balance does not move; afterwards it is an ordinary amortized loan.",
        unknown: ["$I$", "total interest"],
        relationships: [`$I = ${k}iL + (${n}P - L)$`, `$P = L / a_{\\overline{${n}|}}$`],
        valuationDate: "Undiscounted totals",
        principle: "Total interest is total payments minus the principal repaid.",
        misread: "Leaving out the interest-only years.",
        presentation: ["deferred", "direct"],
        params: { kase, L, i, k, n },
        route: "interest-only total, level payment, payments minus principal",
      });
    }
    if (kase === "balance") {
      const r = rng.int(2, n - 3);
      const ans = mul(P, an(i, n - r));
      return std({
        stem: `${setup}\n\nCalculate the outstanding balance immediately after the ${ord(r)} level payment.`,
        fmt: MONEY2,
        answer: ans,
        model: sub(mul(L, at(i, r)), mul(P, sn(i, r))),
        modelDescription: "Retrospective: the loan grown to the date minus the level payments grown to the date (the interest-only years leave the balance at L).",
        traps: [
          t("TIMING_BALANCE_INDEX", mul(P, an(i, n - r + 1)), "balance one payment earlier", `Used ${n - r + 1} remaining payments.`, `After ${r} payments, ${n - r} remain.`),
          t("TIMING_IGNORED_DEFERRAL", mul(div(L, an(i, n + k)), an(i, n + k - k - r)), "amortized from time 0", `Treated the loan as amortized over ${n + k} years from the start.`, `The balance stays at ${amt(L)} for the first ${k} years.`),
          t("CONC_LOAN_RETRO_WITHOUT_INTEREST", sub(L, mul(r, P)), "payments subtracted at face value", "Subtracted the payments made.", "Part of each payment is interest."),
          t("CONC_LOAN_BEFORE_AFTER_PAYMENT", mul(P, an(i, n - r), 1 + i), "balance just before the payment", "Gave the balance before the payment.", "The question asks just after the payment."),
          t("TIMING_IMMEDIATE_AS_DUE", mul(div(L, adue(i, n)), adue(i, n - r)), "payments in advance", "Used annuities-due.", "Payments are at the end of each year."),
        ],
        steps: [
          step("D.loan-payment", "Level payment.", ["P", P.v, "level payment"], ["L", "i"], { rearranged: true }),
          step("D.prospective", "Balance as the value of the payments still due.", ["B", ans.v, `balance after the ${ord(r)} level payment`], ["P", "i"]),
        ],
        methods: ["substitution"],
        reasoning: `B = P a(${n - r}).`,
        intuition: "The interest-only years only delay the amortization; afterwards count the payments left.",
        unknown: ["$B$", "outstanding balance"],
        relationships: [`$B = P\\,a_{\\overline{${n - r}|}}$`],
        valuationDate: `Year ${k + r}`,
        principle: "The prospective balance is the value of the payments still to come.",
        misread: "Amortizing from time 0.",
        presentation: ["deferred", "direct"],
        params: { kase, L, i, k, n, r },
        route: "level payment, prospective balance",
      });
    }
    const PB = div(mul(L, at(i, k)), an(i, n));
    const ans = sub(PB, P);
    return std({
      stem: `${name} borrows ${amt(L)} at an annual effective rate of ${pct(i)} and must repay it by level payments at the end of each year for ${n} years, starting at the end of year ${k + 1}.\n\nUnder Option A, ${name} pays the interest due at the end of each of the first ${k} years. Under Option B, ${name} pays nothing in those years and the interest is added to the loan.\n\nCalculate how much larger the level payment is under Option B than under Option A.`,
      fmt: MONEY2,
      answer: ans,
      model: div(mul(L, sub(at(i, k), 1)), an(i, n)),
      modelDescription: "Option B amortizes the capitalised interest L[(1 + i)^k − 1] on top of L.",
      traps: [
        t("MODEL_COMPOUND_AS_SIMPLE", div(K(L * i * k), an(i, n)), "interest capitalised without compounding", `Added ${k} years of simple interest.`, "Capitalised interest earns interest."),
        t("VAR_TOTAL_FOR_COMPONENT", mul(n, ans), "difference in total payments", "Multiplied by the number of payments.", "The question asks about one payment."),
        t("VAR_OTHER_UNKNOWN", PB, "Option B payment", "Gave Option B's payment.", "Subtract Option A's payment."),
        t("TIMING_MISSING_PERIOD", sub(div(mul(L, at(i, k - 1)), an(i, n)), P), "one year of capitalisation too few", `Capitalised for ${k - 1} years.`, `Interest is added for ${k} years.`),
        t("TIMING_EXTRA_PERIOD", sub(div(mul(L, at(i, k + 1)), an(i, n)), P), "one year of capitalisation too many", `Capitalised for ${k + 1} years.`, `The first level payment is at the end of year ${k + 1}; the balance then is L(1 + i)^${k}.`),
      ],
      steps: [
        step("D.loan-payment", "Option A payment.", ["P_A", P.v, "Option A payment"], ["L", "i"], { rearranged: true }),
        step("A.compound", "Balance after capitalising the interest.", ["L'", L * at(i, k).v, `balance at time ${k}`], ["L", "i"], { valuationDate: `Time ${k}` }),
        step("D.loan-payment", "Option B payment.", ["P_B", PB.v, "Option B payment"], ["L'"], { rearranged: true }),
        step("A.equation-of-value", "Difference.", ["\\Delta", ans.v, "difference in level payments"], ["P_A", "P_B"]),
      ],
      methods: ["decomposition", "valuation_dates"],
      reasoning: "P_B − P_A = L[(1 + i)^k − 1] / a(n).",
      intuition: "Option B also has to repay the interest that Option A paid as it went, with interest on it.",
      unknown: ["$\\Delta$", "difference in level payments"],
      relationships: [`$P_B - P_A = \\dfrac{L(1+i)^{${k}} - L}{a_{\\overline{${n}|}}}$`],
      valuationDate: `Time ${k}`,
      principle: "Unpaid interest is capitalised and compounds.",
      misread: "Capitalising with simple interest.",
      presentation: ["compare-streams", "valuation-date"],
      params: { kase, L, i, k, n },
      route: "two payments, capitalised balance, difference",
    });
  },
};

// ===================================================================== LOANS 2: geometrically increasing payments

const geometricLoan: QuestionTemplate = {
  id: "ex-loan-geometric",
  family: "ex-loan-geometric",
  topic: "LOANS",
  levels: [1, 2],
  objective: "LOANS.amortization",
  secondary: ["LOANS.payment_components", "LOANS.outstanding_balance"],
  reasoning: ["formula_selection", "cashflow_modelling", "valuation_dates"],
  soaConcept: "A loan repaid by payments that grow by a fixed percentage each year: the first payment, the balance after some payments, or the interest in a later payment.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const L = gridAmount(rng, 20000, 250000, 1000);
    const i = gridRate(rng, 0.04, 0.09, 0.0025);
    const g = gridRate(rng, 0.01, Math.min(0.04, i - 0.015), 0.005);
    const n = rng.int(8, 20);
    const P1 = div(L, geoA(i, g, n));
    const kase = caseOf(rng, level, ["first"] as const, ["balance", "interest"] as const);
    const setup = `${name} repays a loan of ${amt(L)} with ${n} annual payments at the end of each year. Each payment is ${pc(g, 1)} larger than the one before. The annual effective rate of interest is ${pct(i)}.`;
    if (kase === "first") {
      return std({
        stem: `${setup}\n\nCalculate the first payment.`,
        fmt: MONEY2,
        answer: P1,
        model: { eq: (x: X) => sub(flows(n, (q) => mul(x, pow(1 + g, q), vt(i, q + 1))), L), lo: 1, hi: L },
        modelDescription: "Each payment, P₁(1 + g)^{t−1}, discounted from its own date; total equals the loan.",
        traps: [
          t("MODEL_LEVEL_FOR_VARYING", div(L, an(i, n)), "level payment", "Used a level annuity.", "The payments grow."),
          t("SEQ_GROWTH_RATE_DIFFERENCE", div(L, an(i - g, n)), "annuity at i minus g", `Used an annuity at ${pct(i - g)}.`, "The growing annuity factor is $[1 - ((1+g)/(1+i))^n]/(i - g)$."),
          t("TIMING_IMMEDIATE_AS_DUE", div(P1, 1 + i), "payments in advance", "Valued the payments at the start of each year.", "Payments are at the end of each year."),
          t("SEQ_TERM_COUNT", div(P1, 1 + g), "first payment already grown", "Applied growth to the first payment too.", "The first payment is the base; growth starts with the second."),
          t("VAR_OTHER_UNKNOWN", mul(P1, pow(1 + g, n - 1)), "last payment", "Gave the last payment.", "The question asks for the first payment."),
        ],
        steps: [
          step("B.geometric-annuity", "Value of payments 1, 1 + g, … at i.", ["A", geoA(i, g, n).v, "growing annuity factor"], ["i", "g"]),
          step("D.loan-payment", "Divide the loan by it.", ["P_1", P1.v, "first payment"], ["L", "A"], { rearranged: true }),
        ],
        methods: ["geometric_series", "rearrangement"],
        reasoning: "L = P₁[1 − ((1 + g)/(1 + i))ⁿ]/(i − g).",
        intuition: "The loan is the present value of the growing payments.",
        unknown: ["$P_1$", "first payment"],
        relationships: [`$L = P_1\\,\\dfrac{1 - \\left(\\frac{1+g}{1+i}\\right)^{${n}}}{i - g}$`],
        valuationDate: "Time 0",
        principle: "A loan equals the present value of its payments, whatever their pattern.",
        misread: "Discounting at i − g.",
        presentation: ["direct"],
        params: { kase, L, i, g, n },
        route: "growing annuity factor, divide",
      });
    }
    const k = rng.int(2, n - 3);
    const next = mul(P1, pow(1 + g, k));
    const B = mul(next, geoA(i, g, n - k));
    if (kase === "balance") {
      return std({
        stem: `${setup}\n\nCalculate the outstanding balance immediately after the ${ord(k)} payment.`,
        fmt: MONEY2,
        answer: B,
        model: sub(mul(L, at(i, k)), flows(k, (q) => mul(P1, pow(1 + g, q), at(i, k - q - 1)))),
        modelDescription: "Retrospective: the loan accumulated to the date minus every payment made, accumulated.",
        traps: [
          t("MODEL_LEVEL_FOR_VARYING", mul(next, an(i, n - k)), "remaining payments treated as level", `Valued ${n - k} level payments of the next amount.`, "The remaining payments keep growing."),
          t("SEQ_TERM_COUNT", mul(P1, geoA(i, g, n - k)), "remaining payments restarted at the first payment's size", "Valued the remaining payments from the first payment's size.", `The next payment is $P_1(1+g)^{${k}}$.`),
          t("TIMING_BALANCE_INDEX", mul(P1, pow(1 + g, k - 1), geoA(i, g, n - k)), "growth exponent one short", `Used $(1+g)^{${k - 1}}$ for the next payment.`, `Payment ${k + 1} has grown ${k} times.`),
          t("CONC_LOAN_RETRO_WITHOUT_INTEREST", sub(L, mul(P1, div(sub(pow(1 + g, k), 1), g))), "payments subtracted at face value", "Subtracted the payments made from the loan.", "Payments include interest."),
          t("CONC_LOAN_BEFORE_AFTER_PAYMENT", mul(B, 1 + i), "balance just before the next payment", "Gave the balance a year later, before the next payment.", "The question asks just after the payment."),
        ],
        steps: [
          step("D.loan-payment", "First payment.", ["P_1", P1.v, "first payment"], ["L"], { rearranged: true }),
          step("B.geometric-annuity", "Size of the next payment.", [`P_{${k + 1}}`, next.v, `payment ${k + 1}`], ["P_1", "g"]),
          step("D.prospective", "Value of the remaining growing payments.", ["B", B.v, "outstanding balance"], [`P_{${k + 1}}`, "i", "g"]),
        ],
        methods: ["geometric_series", "valuation_dates"],
        reasoning: "B_k = P_{k+1}[1 − ((1 + g)/(1 + i))^{n−k}]/(i − g).",
        intuition: "The balance is the value of what is still to be paid.",
        unknown: ["$B_k$", "outstanding balance"],
        relationships: [`$B_{${k}} = P_1(1+g)^{${k}}\\,\\dfrac{1 - \\left(\\frac{1+g}{1+i}\\right)^{${n - k}}}{i - g}$`],
        valuationDate: `Time ${k}`,
        principle: "The prospective balance values the remaining payments as they actually are.",
        misread: "Restarting the remaining payments at the first payment's size.",
        presentation: ["valuation-date", "rearrange-first"],
        params: { kase, L, i, g, n, k },
        route: "first payment, next payment, prospective growing annuity",
      });
    }
    const I = mul(i, B);
    return std({
      stem: `${setup}\n\nCalculate the amount of interest in payment ${k + 1}.`,
      fmt: MONEY2,
      answer: I,
      model: mul(i, sub(mul(L, at(i, k)), flows(k, (q) => mul(P1, pow(1 + g, q), at(i, k - q - 1))))),
      modelDescription: "Interest at i on the retrospective balance after payment k.",
      traps: [
        t("MODEL_INTEREST_ON_ORIGINAL", K(i * L), "interest on the original loan", "Charged interest on the full loan.", "Interest is on the balance after the previous payment."),
        t("VAR_INTEREST_FOR_PRINCIPAL", sub(next, I), "principal portion", "Gave the principal in the payment.", "Interest = i × previous balance."),
        t("CONC_LOAN_INTEREST_ON_CLOSING", mul(i, sub(B, sub(next, I))), "interest on the balance after the payment", "Applied i to the balance after this payment.", "Interest accrues on the balance before it."),
        t("MODEL_LEVEL_FOR_VARYING", mul(i, next, an(i, n - k)), "balance from level payments", "Valued the remaining payments as level.", "They keep growing."),
        t("TIMING_BALANCE_INDEX", mul(i, P1, pow(1 + g, k - 1), geoA(i, g, n - k + 1)), "balance one payment earlier", `Used the balance after payment ${k - 1}.`, `Interest in payment ${k + 1} is earned on the balance after payment ${k}.`),
      ],
      steps: [
        step("D.loan-payment", "First payment.", ["P_1", P1.v, "first payment"], ["L"], { rearranged: true }),
        step("D.prospective", "Balance after payment k.", [`B_{${k}}`, B.v, `balance after payment ${k}`], ["P_1", "g"]),
        step("D.interest-component", "Interest on that balance.", ["I", I.v, `interest in payment ${k + 1}`], [`B_{${k}}`, "i"]),
      ],
      methods: ["geometric_series", "valuation_dates"],
      reasoning: "I_{k+1} = i·B_k, with B_k the value of the remaining growing payments.",
      intuition: "Interest in any payment is the rate times what was owed just before it.",
      unknown: ["$I$", `interest in payment ${k + 1}`],
      relationships: [`$I_{${k + 1}} = i\\,B_{${k}}$`],
      valuationDate: `Time ${k}`,
      principle: "Interest due is always i × the balance after the previous payment.",
      misread: "Charging interest on the original loan.",
      presentation: ["valuation-date", "rearrange-first"],
      params: { kase, L, i, g, n, k },
      route: "first payment, prospective balance, interest",
    });
  },
};

// ===================================================================== LOANS 3: arithmetically increasing payments

const arithLoan: QuestionTemplate = {
  id: "ex-loan-arithmetic",
  family: "ex-loan-arithmetic",
  topic: "LOANS",
  levels: [1, 2],
  objective: "LOANS.payment_components",
  secondary: ["LOANS.amortization", "LOANS.outstanding_balance"],
  reasoning: ["formula_selection", "cashflow_modelling", "algebra"],
  soaConcept: "A loan repaid by payments that increase by a fixed amount each year: the first payment from the loan, the balance after some payments, or the principal in a later payment.",
  generate(rng, level): QuestionDraft {
    const i = gridRate(rng, 0.04, 0.09, 0.0025);
    const n = rng.int(8, 20);
    const Q = gridAmount(rng, 50, 500, 25);
    const P = gridAmount(rng, 1000, 8000, 50);
    const factor = (m: number, first: number | X) => add(mul(sub(first, Q), an(i, m)), mul(Q, ia(i, m)));
    const L = Math.round(factor(n, P).v / 100) * 100;
    const kase = caseOf(rng, level, ["first"] as const, ["balance", "principal"] as const);
    const setup = (amount: number) => `A loan of ${amt(amount)} is repaid by ${n} annual payments at the end of each year. Each payment is ${amt(Q)} more than the previous one. The annual effective rate of interest is ${pct(i)}.`;
    if (kase === "first") {
      const ans = div(sub(L, mul(Q, sub(ia(i, n), an(i, n)))), an(i, n));
      return std({
        stem: `${setup(L)}\n\nCalculate the first payment.`,
        fmt: MONEY2,
        answer: ans,
        model: { eq: (x: X) => sub(flows(n, (q) => mul(add(x, q * Q), vt(i, q + 1))), L), lo: 1, hi: L },
        modelDescription: "Each payment P + (t − 1)Q discounted from its own date; total equals the loan.",
        traps: [
          t("MODEL_LEVEL_FOR_VARYING", div(L, an(i, n)), "level payment", "Used a level annuity.", "The payments increase."),
          t("SEQ_UNDISCOUNTED_SUM", K((L - (Q * n * (n - 1)) / 2) / n), "increases subtracted undiscounted", "Took the increases off the loan at face value.", "The increases are paid later and must be discounted."),
          t("TIMING_IMMEDIATE_AS_DUE", div(sub(div(L, 1 + i), mul(Q, sub(ia(i, n), an(i, n)))), an(i, n)), "payments in advance", "Valued payments at the start of each year.", "Payments are at the end of each year."),
          t("VAR_OTHER_UNKNOWN", add(ans, (n - 1) * Q), "last payment", "Gave the last payment.", "The question asks for the first payment."),
          t("FORMULA_DECREASING_FOR_INCREASING", div(sub(L, mul(Q, da(i, n - 1))), an(i, n)), "increases valued as a decreasing annuity", "Valued the increases with $(Da)$.", "The increases accumulate: value them with $(Ia)$."),
        ],
        steps: [
          step("B.increasing", "Value of the increases.", ["Q((Ia)_n - a_n)", Q * (ia(i, n).v - an(i, n).v), "value of the increases"], ["Q", "i"]),
          step("B.annuity-immediate", "Level factor.", ["a_n", an(i, n).v, "annuity factor"], ["i"]),
          step("D.loan-payment", "Solve for the first payment.", ["P", ans.v, "first payment"], ["L"], { rearranged: true }),
        ],
        methods: ["decomposition", "rearrangement"],
        reasoning: "L = P aₙ + Q[(Ia)ₙ − aₙ].",
        intuition: "Split each payment into the first payment plus its accumulated increases.",
        unknown: ["$P$", "first payment"],
        relationships: [`$L = P\\,a_{\\overline{${n}|}} + Q\\left[(Ia)_{\\overline{${n}|}} - a_{\\overline{${n}|}}\\right]$`],
        valuationDate: "Time 0",
        principle: "Payments P, P + Q, … are worth P aₙ + Q[(Ia)ₙ − aₙ].",
        misread: "Treating the payments as level.",
        presentation: ["inverse"],
        params: { kase, L, i, n, Q },
        route: "value of increases, level factor, solve",
      });
    }
    const k = rng.int(2, n - 3);
    const firstX = div(sub(L, mul(Q, sub(ia(i, n), an(i, n)))), an(i, n));
    const nextX = add(firstX, k * Q);
    const BkX = factor(n - k, nextX);
    if (kase === "balance") {
      return std({
        stem: `${setup(L)}\n\nCalculate the outstanding balance immediately after the ${ord(k)} payment.`,
        fmt: MONEY2,
        answer: BkX,
        model: sub(mul(L, at(i, k)), flows(k, (q) => mul(add(firstX, q * Q), at(i, k - q - 1)))),
        modelDescription: "Retrospective: the loan accumulated minus the payments made, accumulated.",
        traps: [
          t("MODEL_LEVEL_FOR_VARYING", mul(nextX, an(i, n - k)), "remaining payments as level", "Valued the remaining payments as level at the next payment.", "They keep increasing."),
          t("SEQ_TERM_COUNT", factor(n - k, firstX), "remaining payments restarted at the first payment", "Started the remaining payments at the first payment's size.", `Payment ${k + 1} is the first payment plus ${k} increases.`),
          t("TIMING_BALANCE_INDEX", factor(n - k, add(firstX, (k - 1) * Q)), "one increase short", `Used ${k - 1} increases for payment ${k + 1}.`, `Payment ${k + 1} carries ${k} increases.`),
          t("CONC_LOAN_RETRO_WITHOUT_INTEREST", sub(L, add(mul(k, firstX), (Q * k * (k - 1)) / 2)), "payments subtracted at face value", "Subtracted the payments made.", "Payments include interest."),
          t("CONC_LOAN_BEFORE_AFTER_PAYMENT", mul(BkX, 1 + i), "balance a year later, before the next payment", "Gave the balance just before the next payment.", "The question asks just after the payment."),
        ],
        steps: [
          step("D.loan-payment", "First payment from the loan.", ["P", firstX.v, "first payment"], ["L", "Q"], { rearranged: true }),
          step("A.equation-of-value", "Next payment.", [`P_{${k + 1}}`, nextX.v, `payment ${k + 1}`], ["P", "Q"]),
          step("B.increasing", "Remaining payments as a level part plus increases.", ["V", BkX.v, "value of the remaining payments"], [`P_{${k + 1}}`, "Q", "i"]),
          step("D.prospective", "That value is the balance.", ["B", BkX.v, "outstanding balance"], ["V"]),
        ],
        methods: ["decomposition", "valuation_dates"],
        reasoning: "B_k = (P_{k+1} − Q) a(n − k) + Q (Ia)(n − k).",
        intuition: "The balance is what the remaining increasing payments are worth.",
        unknown: ["$B_k$", "outstanding balance"],
        relationships: [`$B_{${k}} = (P_{${k + 1}} - Q)\\,a_{\\overline{${n - k}|}} + Q\\,(Ia)_{\\overline{${n - k}|}}$`],
        valuationDate: `Time ${k}`,
        principle: "The prospective balance values the remaining payments as they actually are.",
        misread: "Starting the remaining payments at the first payment.",
        presentation: ["valuation-date", "direct"],
        params: { kase, L, i, n, Q, k },
        route: "next payment, increasing annuity, prospective balance",
      });
    }
    const interest = mul(i, BkX);
    const pay = nextX;
    const principal = sub(pay, interest);
    return std({
      stem: `${setup(L)}\n\nCalculate the amount of principal repaid in payment ${k + 1}.`,
      fmt: MONEY2,
      answer: principal,
      model: sub(nextX, mul(i, sub(mul(L, at(i, k)), flows(k, (q) => mul(add(firstX, q * Q), at(i, k - q - 1)))))),
      modelDescription: "Payment minus interest on the retrospective balance.",
      traps: [
        t("VAR_INTEREST_FOR_PRINCIPAL", interest, "interest portion", "Gave the interest in the payment.", "Principal = payment − interest."),
        t("MODEL_INTEREST_ON_ORIGINAL", sub(pay, K(i * L)), "interest on the original loan", "Deducted interest on the full loan.", "Interest is on the balance after the previous payment."),
        t("MODEL_LEVEL_FOR_VARYING", sub(pay, mul(i, nextX, an(i, n - k))), "balance from level payments", "Valued the remaining payments as level.", "They keep increasing."),
        t("TIMING_BALANCE_INDEX", sub(add(firstX, (k - 1) * Q), mul(i, factor(n - k + 1, add(firstX, (k - 1) * Q)))), "payment k instead of k + 1", `Gave the principal in payment ${k}.`, `The question asks about payment ${k + 1}.`),
        t("CONC_LOAN_PRINCIPAL_LEVEL", div(K(L), n), "equal principal each year", "Assumed principal is repaid evenly.", "Principal repaid changes from payment to payment."),
      ],
      steps: [
        step("D.loan-payment", "First payment from the loan.", ["P", firstX.v, "first payment"], ["L", "Q"], { rearranged: true }),
        step("D.prospective", "Balance after payment k.", [`B_{${k}}`, BkX.v, `balance after payment ${k}`], ["P", "Q", "i"]),
        step("D.interest-component", "Interest in the next payment.", ["I", interest.v, `interest in payment ${k + 1}`], [`B_{${k}}`, "i"]),
        step("D.principal-component", "Principal is the rest of the payment.", ["PR", principal.v, `principal in payment ${k + 1}`], [`P_{${k + 1}}`, "I"]),
      ],
      methods: ["decomposition"],
      reasoning: "PR_{k+1} = P_{k+1} − i·B_k.",
      intuition: "First find what is owed, then split the next payment.",
      unknown: ["$PR$", `principal in payment ${k + 1}`],
      relationships: [`$PR_{${k + 1}} = P_{${k + 1}} - i\\,B_{${k}}$`],
      valuationDate: `Time ${k}`,
      principle: "Each payment first pays the interest due; the rest repays principal.",
      misread: "Giving the interest portion.",
      presentation: ["valuation-date", "rearrange-first"],
      params: { kase, L, i, n, Q, k },
      route: "prospective balance, interest, principal",
    });
  },
};

// ===================================================================== LOANS 4: missed payments

const missed: QuestionTemplate = {
  id: "ex-loan-missed",
  family: "ex-loan-missed",
  topic: "LOANS",
  levels: [1, 2],
  objective: "LOANS.outstanding_balance",
  secondary: ["LOANS.refinancing", "LOANS.amortization"],
  reasoning: ["valuation_dates", "cashflow_modelling", "formula_selection"],
  soaConcept: "A level-payment loan on which some payments are missed: the balance once interest has accrued, the lump sum that restores the schedule, or the new payment that still finishes on time.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const L = gridAmount(rng, 20000, 250000, 1000);
    const i = gridRate(rng, 0.03, 0.09, 0.0025);
    const n = rng.int(12, 30);
    const k = rng.int(2, n - 8);
    const s = rng.int(2, 4);
    const P = div(L, an(i, n));
    const Bk = mul(P, an(i, n - k));
    const setup = `${name} borrows ${amt(L)} at an annual effective rate of ${pct(i)}, to be repaid by ${n} level payments at the end of each year. ${name} makes the first ${k} payments and then misses the next ${s}.`;
    const kase = caseOf(rng, level, ["balance", "catch-up"] as const, ["new-payment"] as const);
    if (kase === "balance") {
      const ans = mul(Bk, at(i, s));
      return std({
        stem: `${setup}\n\nCalculate the outstanding balance at the end of year ${k + s}, when the last missed payment was due.`,
        fmt: MONEY2,
        answer: ans,
        model: sub(mul(L, at(i, k + s)), flows(k, (q) => mul(P, at(i, k + s - q - 1)))),
        modelDescription: "Retrospective: the loan accumulated minus only the payments actually made.",
        traps: [
          t("TIMING_IGNORED_DEFERRAL", Bk, "no interest on the missed years", `Gave the balance after payment ${k}.`, `Interest keeps accruing for ${s} more years.`),
          t("TRANS_IGNORED_CONDITION", mul(P, an(i, n - k - s)), "scheduled balance", "Gave the balance as if the payments had been made.", "The payments were missed."),
          t("SEQ_UNDISCOUNTED_SUM", add(Bk, mul(s, P)), "missed payments added", "Added the missed payments to the balance.", "Accumulate the balance with interest instead."),
          t("MODEL_COMPOUND_AS_SIMPLE", mul(Bk, 1 + s * i), "simple interest on the balance", "Used simple interest.", "Unpaid interest compounds."),
          t("TIMING_EXTRA_PERIOD", mul(Bk, at(i, s + 1)), "one year too many", `Accumulated ${s + 1} years.`, `From year ${k} to year ${k + s} is ${s} years.`),
        ],
        steps: [
          step("D.loan-payment", "Level payment.", ["P", P.v, "level payment"], ["L"], { rearranged: true }),
          step("D.prospective", "Balance after the last payment made.", [`B_{${k}}`, Bk.v, `balance at time ${k}`], ["P"]),
          step("A.compound", "Accumulate through the missed years.", ["B", ans.v, `balance at time ${k + s}`], [`B_{${k}}`, "i"], { valuationDate: `Time ${k + s}` }),
        ],
        methods: ["valuation_dates"],
        reasoning: `B = B_${k}(1 + i)^${s}.`,
        intuition: "With no payments, the balance simply grows with interest.",
        unknown: ["$B$", `balance at time ${k + s}`],
        relationships: [`$B = P\\,a_{\\overline{${n - k}|}}\\,(1+i)^{${s}}$`],
        valuationDate: `Time ${k + s}`,
        principle: "A balance accumulates at the loan rate between payments.",
        misread: "Using the scheduled balance.",
        presentation: ["valuation-date", "direct"],
        params: { kase, L, i, n, k, s },
        route: "payment, balance, accumulate",
      });
    }
    if (kase === "catch-up") {
      const ans = mul(P, sn(i, s));
      return std({
        stem: `${setup}\n\nAt the end of year ${k + s}, when the last missed payment was due, ${name} pays a single amount that puts the loan back on its original schedule. Calculate that amount.`,
        fmt: MONEY2,
        answer: ans,
        model: sub(mul(Bk, at(i, s)), mul(P, an(i, n - k - s))),
        modelDescription: "Actual balance at that date minus the balance the schedule called for.",
        traps: [
          t("SEQ_UNDISCOUNTED_SUM", mul(s, P), "missed payments added", "Added the missed payments.", "The earlier missed payments are late and owe interest."),
          t("TIMING_IMMEDIATE_AS_DUE", mul(P, sn(i, s), 1 + i), "one extra year of interest on each", "Used an accumulated annuity-due.", `The last missed payment is due at time ${k + s}, so it has no interest.`),
          t("TIMING_MISSING_PERIOD", mul(P, sn(i, s - 1)), "last missed payment left out", `Accumulated only ${s - 1} payments.`, `All ${s} missed payments must be made up.`),
          t("FORMULA_AV_FOR_PV", mul(P, an(i, s)), "missed payments discounted", "Discounted the missed payments.", "They are overdue: accumulate them."),
          t("TIMING_EXTRA_PERIOD", mul(P, sn(i, s + 1)), "one payment too many", `Accumulated ${s + 1} payments.`, `${s} payments were missed.`),
        ],
        steps: [
          step("D.loan-payment", "Level payment.", ["P", P.v, "level payment"], ["L"], { rearranged: true }),
          step("B.annuity-immediate-av", "Missed payments with interest to the catch-up date.", ["C", ans.v, "catch-up amount"], ["P", "i"], { valuationDate: `Time ${k + s}` }),
        ],
        methods: ["valuation_dates"],
        reasoning: `Catch-up = P s(${s}).`,
        intuition: "Restoring the schedule means paying every missed payment with the interest it would have saved.",
        unknown: ["$C$", "catch-up amount"],
        relationships: [`$C = P\\,s_{\\overline{${s}|}}$`],
        valuationDate: `Time ${k + s}`,
        principle: "Overdue payments are accumulated to the date they are finally paid.",
        misread: "Adding the missed payments without interest.",
        presentation: ["valuation-date", "direct"],
        params: { kase, L, i, n, k, s },
        route: "payment, accumulate missed payments",
      });
    }
    const rem = n - k - s;
    const ans = div(mul(Bk, at(i, s)), an(i, rem));
    return std({
      stem: `${setup}\n\n${name} then resumes payments at the end of year ${k + s + 1} with a new level payment, chosen so that the loan is still repaid by the end of year ${n}. Calculate the new payment.`,
      fmt: MONEY2,
      answer: ans,
      model: { eq: (x: X) => sub(flows(rem, (q) => mul(x, vt(i, q + 1))), sub(mul(L, at(i, k + s)), flows(k, (q) => mul(P, at(i, k + s - q - 1))))), lo: 1, hi: L },
      modelDescription: "Remaining payments, discounted to time k + s, equal the retrospective balance there.",
      traps: [
        t("TIMING_IGNORED_DEFERRAL", div(Bk, an(i, rem)), "no interest on the missed years", `Spread the balance at time ${k} over the remaining payments.`, `Accumulate it ${s} years first.`),
        t("SEQ_UNDISCOUNTED_SUM", add(P, div(mul(s, P), rem)), "missed payments spread without interest", "Spread the missed payments evenly at face value.", "Recompute from the accumulated balance."),
        t("TIMING_REFINANCE_PERIODS", div(mul(Bk, at(i, s)), an(i, n - k)), "too many remaining payments", `Used ${n - k} remaining payments.`, `Only ${rem} payments remain.`),
        t("MODEL_COMPOUND_AS_SIMPLE", div(mul(Bk, 1 + s * i), an(i, rem)), "simple interest on the missed years", "Used simple interest for the missed years.", "Unpaid interest compounds."),
        t("TIMING_IMMEDIATE_AS_DUE", div(mul(Bk, at(i, s)), adue(i, rem)), "payments in advance", "Used an annuity-due.", `The first new payment is at the end of year ${k + s + 1}.`),
      ],
      steps: [
        step("D.loan-payment", "Original payment.", ["P", P.v, "original payment"], ["L"], { rearranged: true }),
        step("D.prospective", "Balance after the last payment made.", [`B_{${k}}`, Bk.v, `balance at time ${k}`], ["P"]),
        step("A.compound", "Accumulate through the missed years.", ["B'", Bk.v * at(i, s).v, `balance at time ${k + s}`], [`B_{${k}}`], { valuationDate: `Time ${k + s}` }),
        step("D.loan-payment", "Spread over the remaining payments.", ["P'", ans.v, "new payment"], ["B'"], { rearranged: true }),
      ],
      methods: ["valuation_dates", "rearrangement"],
      reasoning: `P' = B_${k}(1 + i)^${s} / a(${rem}).`,
      intuition: "The missed years add interest and remove payment dates.",
      unknown: ["$P'$", "new payment"],
      relationships: [`$P' = \\dfrac{B_{${k}}(1+i)^{${s}}}{a_{\\overline{${rem}|}}}$`],
      valuationDate: `Time ${k + s}`,
      principle: "Re-amortize the actual balance over the payments that remain.",
      misread: "Forgetting the interest that accrued while payments were missed.",
      presentation: ["valuation-date", "rearrange-first"],
      params: { kase, L, i, n, k, s },
      route: "balance, accumulate, re-amortize",
    });
  },
};

// ===================================================================== LOANS 5: quarterly payments, annual effective rate

const quarterly: QuestionTemplate = {
  id: "ex-loan-quarterly",
  family: "ex-loan-quarterly",
  topic: "LOANS",
  levels: [1, 2],
  objective: "LOANS.principal_interest",
  secondary: ["LOANS.amortization", "LOANS.unknown_variables"],
  reasoning: ["translation", "formula_selection", "arithmetic"],
  soaConcept: "A loan repaid quarterly at an annual effective rate: the quarterly payment, the interest paid in a given year, or the annual effective rate implied by the payment.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const L = gridAmount(rng, 10000, 200000, 1000);
    const n = rng.int(5, 20);
    const kase = caseOf(rng, level, ["payment", "year-interest"] as const, ["rate"] as const);
    if (kase === "payment" || kase === "year-interest") {
      const i = gridRate(rng, 0.03, 0.09, 0.0025);
      const j = sub(pow(1 + i, 0.25), 1);
      const P = div(L, an(j, 4 * n));
      if (kase === "payment") {
        return std({
          stem: `${name} borrows ${amt(L)} and repays it with level payments at the end of each quarter for ${n} years. The annual effective rate of interest is ${pct(i)}.\n\nCalculate the quarterly payment.`,
          fmt: MONEY2,
          answer: P,
          model: { eq: (x: X) => sub(flows(4 * n, (q) => mul(x, vt(i, (q + 1) / 4))), L), lo: 1, hi: L },
          modelDescription: "Each quarterly payment discounted with (1 + i)^{−t} at its date in years.",
          traps: [
            t("RATE_DIVIDED_EFFECTIVE", div(L, an(i / 4, 4 * n)), "quarterly rate as i/4", `Used ${pct(i / 4)} per quarter.`, "The quarterly rate is $(1+i)^{1/4} - 1$."),
            t("RATE_PAYMENT_FREQUENCY", div(div(L, an(i, n)), 4), "annual payment divided by 4", "Divided the annual payment by 4.", "Quarterly payments are made earlier, so they are smaller than a quarter of the annual payment."),
            t("TIMING_IMMEDIATE_AS_DUE", div(L, adue(j, 4 * n)), "payments in advance", "Used an annuity-due.", "Payments are at the end of each quarter."),
            t("SEQ_UNDISCOUNTED_SUM", K(L / (4 * n)), "loan divided by the number of payments", `Divided by ${4 * n}.`, "Payments include interest."),
            t("COMP_PERIODS_AS_YEARS", div(L, an(j, n)), "years used as quarters", `Used ${n} payments.`, `There are ${4 * n} quarterly payments.`),
          ],
          steps: [
            step("A.nominal-equivalence", "Effective rate per quarter.", ["j", j.v, "quarterly rate"], ["i"]),
            step("D.loan-payment", "Payment over the quarterly annuity.", ["P", P.v, "quarterly payment"], ["L", "j"], { rearranged: true }),
          ],
          methods: ["substitution", "rearrangement"],
          reasoning: "j = (1 + i)^{1/4} − 1; P = L / a(4n) at j.",
          intuition: "Match the rate's period to the payment period first.",
          unknown: ["$P$", "quarterly payment"],
          relationships: [`$P = L / a_{\\overline{${4 * n}|}\\,j}$, $j = (1+i)^{1/4} - 1$`],
          valuationDate: "Time 0",
          principle: "An annual effective rate gives the quarterly rate by a fourth root, not by dividing by 4.",
          misread: "Using i/4 per quarter.",
          presentation: ["frequency", "direct"],
          params: { kase, L, n, i },
          route: "quarterly rate, payment",
        });
      }
      const y = rng.int(2, n - 1);
      const Bstart = mul(P, an(j, 4 * (n - y + 1)));
      const Bend = mul(P, an(j, 4 * (n - y)));
      const ans = sub(mul(4, P), sub(Bstart, Bend));
      return std({
        stem: `${name} borrows ${amt(L)} and repays it with level payments at the end of each quarter for ${n} years. The annual effective rate of interest is ${pct(i)}.\n\nCalculate the total interest paid in year ${y}.`,
        fmt: MONEY2,
        answer: ans,
        model: flows(4, (q) => mul(j, P, an(j, 4 * (n - y + 1) - q))),
        modelDescription: "Interest in each of the four payments: the quarterly rate times the balance just before it.",
        traps: [
          t("MODEL_INTEREST_ON_ORIGINAL", mul(i, Bstart), "a year's interest on the opening balance", "Charged a year's interest on the balance at the start of the year.", "The balance falls with every quarterly payment."),
          t("VAR_INTEREST_FOR_PRINCIPAL", sub(Bstart, Bend), "principal repaid in the year", "Gave the principal repaid.", "Interest = payments − principal."),
          t("RATE_DIVIDED_EFFECTIVE", (() => {
            const Pw = div(L, an(i / 4, 4 * n));
            return sub(mul(4, Pw), sub(mul(Pw, an(i / 4, 4 * (n - y + 1))), mul(Pw, an(i / 4, 4 * (n - y)))));
          })(), "quarterly rate as i/4", `Used ${pct(i / 4)} per quarter.`, "The quarterly rate is $(1+i)^{1/4} - 1$."),
          t("TIMING_BALANCE_INDEX", sub(mul(4, P), sub(Bend, mul(P, an(j, 4 * (n - y - 1))))), "the following year", `Gave the interest in year ${y + 1}.`, `Year ${y} runs from time ${y - 1} to time ${y}.`),
          t("VAR_TOTAL_FOR_COMPONENT", mul(4, P), "total payments in the year", "Gave the year's payments.", "Subtract the principal repaid in the year."),
        ],
        steps: [
          step("A.nominal-equivalence", "Effective rate per quarter.", ["j", j.v, "quarterly rate"], ["i"]),
          step("D.loan-payment", "Quarterly payment.", ["P", P.v, "quarterly payment"], ["L", "j"], { rearranged: true }),
          step("D.prospective", "Balances at the start and end of the year.", ["B_{start} - B_{end}", Bstart.v - Bend.v, "principal repaid in the year"], ["P", "j"]),
          step("D.total-interest", "Payments in the year minus principal repaid.", ["I", ans.v, `interest in year ${y}`], ["P"]),
        ],
        methods: ["decomposition"],
        reasoning: "Interest in the year = 4P − (B at the start − B at the end).",
        intuition: "Whatever part of the year's payments did not reduce the balance was interest.",
        unknown: ["$I$", `interest in year ${y}`],
        relationships: [`$I = 4P - (B_{${4 * (y - 1)}} - B_{${4 * y}})$`],
        valuationDate: `Times ${y - 1} and ${y}`,
        principle: "Interest over any stretch of a loan = payments made − principal repaid.",
        misread: "Charging a year's interest on the opening balance.",
        presentation: ["frequency", "direct"],
        params: { kase, L, n, i, y },
        route: "quarterly rate, payment, two balances, difference",
      });
    }
    const iTrue = gridRate(rng, 0.03, 0.09, 0.0025);
    const jTrue = Math.pow(1 + iTrue, 0.25) - 1;
    const Pq = Math.round((L / ((1 - Math.pow(1 + jTrue, -4 * n)) / jTrue)) * 100) / 100;
    const jEq: Eq = { eq: (x: X) => sub(mul(Pq, an(x, 4 * n)), L), lo: 0.0005, hi: 0.1 };
    const jRoot = (() => {
      let lo = 0.0005;
      let hi = 0.1;
      for (let q = 0; q < 200; q += 1) {
        const mid = (lo + hi) / 2;
        if (Pq * (1 - Math.pow(1 + mid, -4 * n)) / mid - L > 0) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    })();
    const ans: Eq = { eq: (x: X) => sub(mul(Pq, an(sub(pow(add(1, x), 0.25), 1), 4 * n)), L), lo: 0.002, hi: 0.5 };
    return std({
      stem: `${name} borrows ${amt(L)} and repays it with ${4 * n} level payments of ${amt(Pq)} at the end of each quarter.\n\nCalculate the annual effective rate of interest on the loan.`,
      fmt: PCT3,
      answer: ans,
      model: { eq: (x: X) => sub(flows(4 * n, (q) => mul(Pq, pow(add(1, x), -(q + 1) / 4))), L), lo: 0.002, hi: 0.5 },
      modelDescription: "Each payment discounted at the unknown annual rate from its date in years.",
      traps: [
        t("RATE_NOMINAL_AS_EFFECTIVE", K(4 * jRoot), "nominal rate convertible quarterly", "Gave 4 times the quarterly rate.", "Compound the quarterly rate: $(1+j)^4 - 1$."),
        t("RATE_ANNUAL_FOR_PERIODIC", jEq, "quarterly rate", "Gave the rate per quarter.", "Convert to an annual effective rate."),
        t("COMP_PERIODS_AS_YEARS", { eq: (x: X) => sub(mul(4 * Pq, an(x, n)), L), lo: 0.0005, hi: 0.5 }, "four payments lumped at each year end", "Treated the year's four payments as one payment at the year end.", "Quarterly payments are made earlier in the year."),
        t("MODEL_COMPOUND_AS_SIMPLE", K((4 * n * Pq - L) / (L * n)), "total interest over loan times term", "Divided total interest by the loan and the term.", "Solve the equation of value."),
        t("TIMING_IMMEDIATE_AS_DUE", { eq: (x: X) => sub(mul(Pq, an(sub(pow(add(1, x), 0.25), 1), 4 * n), pow(add(1, x), 0.25)), L), lo: 0.002, hi: 0.5 }, "payments in advance", "Valued payments at the start of each quarter.", "Payments are at the end of each quarter."),
      ],
      steps: [
        step("M.root-finding", "Quarterly rate from the payment.", ["j", jRoot, "quarterly rate"], ["P", "L"], { rearranged: true }),
        step("A.nominal-equivalence", "Annual effective rate.", ["i", Math.pow(1 + jRoot, 4) - 1, "annual effective rate"], ["j"]),
      ],
      methods: ["numerical_root"],
      reasoning: "Solve L = P a(4n) at j, then i = (1 + j)^4 − 1.",
      intuition: "The calculator gives the quarterly rate; the question wants the annual effective rate.",
      unknown: ["$i$", "annual effective rate"],
      relationships: [`$L = P\\,a_{\\overline{${4 * n}|}\\,j}$`, "$i = (1 + j)^4 - 1$"],
      valuationDate: "Time 0",
      principle: "A rate found per payment period must be converted to the basis asked for.",
      misread: "Giving 4j as the annual effective rate.",
      presentation: ["unknown-rate", "frequency"],
      params: { kase, L, n, P: Pq },
      route: "solve quarterly rate, convert",
    });
  },
};

// ===================================================================== BONDS 1: call schedule with declining premiums

/** "A" or "An" before a number of years, as spoken (an 8-, 11-, 18-year bond). */
const An = (n: number) => (n === 11 || n === 18 || String(n).startsWith("8") ? "An" : "A");

const callSchedule: QuestionTemplate = {
  id: "ex-bond-call-schedule",
  family: "ex-bond-call-schedule",
  topic: "BONDS",
  levels: [1, 2],
  objective: "BONDS.callable",
  secondary: ["BONDS.price_redemption", "BONDS.yield"],
  reasoning: ["formula_selection", "financial_intuition", "cashflow_modelling"],
  soaConcept: "A bond callable on several dates at declining call prices: the price that guarantees a yield is the lowest of the prices to each date; or the yield earned if the bond is called on a given date.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const F = pick(rng, [1000, 1000, 5000, 10000]);
    const r = gridRate(rng, 0.04, 0.1, 0.005);
    const N = pick(rng, [15, 20]);
    const dates = N === 15 ? [8, 10, 12, 15] : [10, 13, 16, 20];
    const prem = pick(rng, [0.03, 0.04, 0.05, 0.06]);
    const callPrice = dates.map((_, q) => Math.round(F * (1 + prem * (dates.length - 1 - q)) * 100) / 100);
    const c = (F * r) / 2;
    const kase = caseOf(rng, level, ["price"] as const, ["yield-if-called"] as const);
    const schedule = dates.map((d, q) => (q === dates.length - 1 ? `and at par at maturity (end of year ${d})` : `at ${amt(callPrice[q])} at the end of year ${d}`)).join(", ");
    if (kase === "price") {
      const j = gridRate(rng, 0.03, 0.11, 0.005);
      const prices = dates.map((d, q) => bondPrice(c, callPrice[q], j / 2, 2 * d));
      const minIdx = prices.reduce((b, p, q) => (p.v < prices[b].v ? q : b), 0);
      const ans = prices[minIdx];
      const otherIdx = minIdx === 0 ? dates.length - 2 : 0;
      return std({
        stem: `${An(N)} ${N}-year bond with face amount ${amt(F)} pays coupons at a nominal annual rate of ${pct(r)} convertible semiannually. It is callable on a coupon date ${schedule}.\n\n${name} wants to be sure of a yield of at least ${pct(j)} convertible semiannually. Calculate the most ${name} can pay for the bond.`,
        fmt: MONEY2,
        answer: ans,
        model: add(flows(2 * dates[minIdx], (q) => mul(c, vt(j / 2, q + 1))), mul(callPrice[minIdx], vt(j / 2, 2 * dates[minIdx]))),
        modelDescription: "The lowest price among the redemption dates, written coupon by coupon for that date.",
        traps: [
          t("CONC_BOND_CALL_IGNORED", prices[prices.length - 1], "priced to maturity", "Priced the bond to maturity.", "The issuer will call when it hurts the investor; take the lowest price."),
          t("MODEL_WRONG_CALL_DATE", prices[otherIdx], `priced to the year-${dates[otherIdx]} date`, `Priced to the end of year ${dates[otherIdx]}.`, "Compare the price to every redemption date and take the lowest."),
          t("CONC_BOND_CALL_AVERAGE", K(prices.reduce((a, p) => a + p.v, 0) / prices.length), "average of the prices", "Averaged the prices to the call dates.", "Only the lowest price guarantees the yield."),
          t("CONC_BOND_REDEMPTION_AS_FACE", bondPrice(c, F, j / 2, 2 * dates[minIdx]), "call premium ignored", `Redeemed at ${amt(F)} on the worst date.`, "Use the call price on that date."),
          t("RATE_ANNUAL_FOR_PERIODIC", bondPrice(c, callPrice[minIdx], j, 2 * dates[minIdx]), "annual yield used per half-year", `Discounted at ${pct(j)} per half-year.`, "Use half the nominal yield per half-year."),
          t("COMP_PERIODS_AS_YEARS", bondPrice(c, callPrice[minIdx], j / 2, dates[minIdx]), "years used as half-years", `Used ${dates[minIdx]} coupons.`, `There are ${2 * dates[minIdx]} coupons to that date.`),
        ],
        steps: [
          step("E.price", "Price to each possible redemption date.", ["P_t", ans.v, "price to the worst date"], ["coupons", "call prices", "j/2"]),
          step("E.callable", "Take the lowest.", ["P", ans.v, "guaranteed-yield price"], ["P_t"]),
        ],
        methods: ["substitution"],
        reasoning: "Price the bond to every call date (and maturity) at the yield; the lowest price guarantees it.",
        intuition: "The issuer calls when that is worst for the investor, so pay no more than the worst case.",
        unknown: ["$P$", "price"],
        relationships: ["$P = \\min_t\\left[Fr/2\\,a_{\\overline{2t|}\\,j/2} + C_t\\,v^{2t}\\right]$"],
        valuationDate: "Time 0",
        principle: "A callable bond's guaranteed-yield price is the minimum over redemption dates.",
        misread: "Pricing to the earliest call date by habit.",
        presentation: ["compare-streams", "direct"],
        params: { kase, F, r, N, prem, j, worst: dates[minIdx] },
        route: "price to each date, minimum",
      });
    }
    // Bought at a premium (yield below the coupon rate): the issuer calls early, as it would in practice.
    const jg = gridRate(rng, 0.025, Math.max(0.025, r - 0.01), 0.005);
    const prices = dates.map((d, q) => bondPrice(c, callPrice[q], jg / 2, 2 * d));
    const Pv = Math.round(prices.reduce((b, p) => (p.v < b.v ? p : b), prices[0]).v * 100) / 100;
    const q = rng.int(0, dates.length - 2);
    const d = dates[q];
    const Cd = callPrice[q];
    const yEq = (C: number, periods: number): Eq => ({ eq: (x: X) => sub(bondPrice(c, C, div(x, 2), periods), Pv), lo: 0.0005, hi: 0.5 });
    const yh = yEq(Cd, 2 * d);
    const half = (() => {
      let lo = 0.00025;
      let hi = 0.25;
      for (let s = 0; s < 200; s += 1) {
        const mid = (lo + hi) / 2;
        if (bondPrice(c, Cd, mid, 2 * d).v - Pv > 0) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    })();
    return std({
      stem: `${An(N)} ${N}-year bond with face amount ${amt(F)} pays coupons at a nominal annual rate of ${pct(r)} convertible semiannually. It is callable on a coupon date ${schedule}. ${name} buys it for ${amt(Pv)}.\n\nThe bond is called at the end of year ${d}. Calculate ${name}'s yield, as a nominal annual rate convertible semiannually.`,
      fmt: PCT3,
      answer: yh,
      model: { eq: (x: X) => sub(add(flows(2 * d, (s) => mul(c, pow(add(1, div(x, 2)), -(s + 1)))), mul(Cd, pow(add(1, div(x, 2)), -2 * d))), Pv), lo: 0.0005, hi: 0.5 },
      modelDescription: "Coupons to the call date and the call price, discounted coupon by coupon at the unknown yield, equal the price paid.",
      traps: [
        t("MODEL_WRONG_CALL_DATE", yEq(F, 2 * N), "yield to maturity", "Solved to maturity.", `The bond was called at the end of year ${d}.`),
        t("CONC_BOND_REDEMPTION_AS_FACE", yEq(F, 2 * d), "call price taken as par", `Used ${amt(F)} on the call date.`, `The call price on that date is ${amt(Cd)}.`),
        t("RATE_NOMINAL_AS_EFFECTIVE", K(Math.pow(1 + half, 2) - 1), "annual effective yield", "Gave the annual effective yield.", "The question asks for a nominal rate convertible semiannually."),
        t("RATE_ANNUAL_FOR_PERIODIC", K(half), "half-year yield", "Gave the yield per half-year.", "Multiply by 2."),
        t("FORMULA_CURRENT_YIELD", K((2 * c) / Pv), "current yield", "Divided the annual coupon by the price.", "Solve the equation of value."),
        t("CONC_BOND_REALIZED_EQUALS_YIELD", K(jg), "guaranteed minimum yield", "Gave the yield the price was set to guarantee.", "A call on a date other than the worst one gives a higher yield."),
      ],
      steps: [
        step("E.price", "Equation of value to the call date.", ["P", Pv, "price paid"], ["coupons", "call price"]),
        step("M.root-finding", "Half-year yield.", ["j/2", half, "yield per half-year"], ["P"], { rearranged: true }),
        step("A.nominal-equivalence", "Nominal annual yield.", ["j", 2 * half, "nominal yield"], ["j/2"]),
      ],
      methods: ["numerical_root"],
      reasoning: "Solve P = Fr/2 a(2d) + C_d v^{2d} at the half-year rate, then double it.",
      intuition: "Once the call date is known, the bond is just a shorter bond redeemed at the call price.",
      unknown: ["$j$", "nominal yield convertible semiannually"],
      relationships: [`$${Pv} = ${c}\\,a_{\\overline{${2 * d}|}\\,j/2} + ${Cd}\\,v^{${2 * d}}$`],
      valuationDate: "Time 0",
      principle: "The yield actually earned depends on the date the bond is redeemed and the amount paid then.",
      misread: "Solving to maturity.",
      presentation: ["unknown-rate", "frequency"],
      params: { kase, F, r, N, prem, jg, d, P: Pv },
      route: "equation of value to call date, root, double",
    });
  },
};

// ===================================================================== BONDS 2: selling before maturity

const holding: QuestionTemplate = {
  id: "ex-bond-holding",
  family: "ex-bond-holding",
  topic: "BONDS",
  levels: [1, 2],
  objective: "BONDS.yield",
  secondary: ["BONDS.book_market", "BONDS.price_redemption"],
  reasoning: ["valuation_dates", "formula_selection", "financial_intuition"],
  soaConcept: "A bond bought at one yield and sold before maturity at another: the sale price from the remaining cash flows, or the yield earned over the holding period.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const F = pick(rng, [1000, 1000, 5000]);
    const r = gridRate(rng, 0.03, 0.1, 0.005);
    const N = rng.int(10, 25);
    const k = rng.int(3, N - 4);
    const j1 = gridRate(rng, 0.03, 0.1, 0.005);
    let j2 = gridRate(rng, 0.03, 0.1, 0.005);
    if (Math.abs(j2 - j1) < 0.01) j2 = j1 >= 0.065 ? j1 - 0.015 : j1 + 0.015;
    const c = (F * r) / 2;
    const P0 = bondPrice(c, F, j1 / 2, 2 * N);
    const Pk = bondPrice(c, F, j2 / 2, 2 * (N - k));
    const kase = caseOf(rng, level, ["sale-price"] as const, ["holding-yield"] as const);
    const intro = `${An(N)} ${N}-year bond with face amount ${amt(F)}, redeemable at par, pays coupons at a nominal annual rate of ${pct(r)} convertible semiannually.`;
    if (kase === "sale-price") {
      return std({
        stem: `${intro} ${name} bought it at issue to yield ${pct(j1)} convertible semiannually. ${k} years later, just after a coupon, ${name} sells it to an investor who wants a yield of ${pct(j2)} convertible semiannually.\n\nCalculate the sale price.`,
        fmt: MONEY2,
        answer: Pk,
        model: add(flows(2 * (N - k), (q) => mul(c, vt(j2 / 2, q + 1))), mul(F, vt(j2 / 2, 2 * (N - k)))),
        modelDescription: "Remaining coupons and redemption discounted one by one at the buyer's yield.",
        traps: [
          t("CONC_BOOK_MARKET_CONFUSION", bondPrice(c, F, j1 / 2, 2 * (N - k)), "book value at the original yield", `Valued at ${pct(j1)}.`, "The sale price uses the buyer's yield."),
          t("TIMING_VALUATION_DATE", bondPrice(c, F, j2 / 2, 2 * N), "full term at the new yield", `Priced all ${2 * N} coupons.`, `Only ${2 * (N - k)} coupons remain.`),
          t("RATE_NOMINAL_AS_EFFECTIVE", bondPrice(c, F, Math.pow(1 + j2, 0.5) - 1, 2 * (N - k)), "yield taken as annual effective", "Took the square root of $1 + j$ per half-year.", "The yield is nominal: divide by 2."),
          t("COMP_PERIODS_AS_YEARS", bondPrice(c, F, j2 / 2, N - k), "years used as half-years", `Used ${N - k} periods.`, `There are ${2 * (N - k)} half-years left.`),
          t("VAR_FACE_FOR_PRICE", P0, "original purchase price", "Gave the price paid at issue.", "Market price changes with the yield and the time left."),
        ],
        steps: [
          step("A.nominal-equivalence", "Half-year yield.", ["j_2/2", j2 / 2, "half-year yield"], ["j_2"]),
          step("E.price", "Price of the remaining bond at the buyer's yield.", ["P_k", Pk.v, "sale price"], ["coupons", "F"], { valuationDate: `Year ${k}` }),
        ],
        methods: ["substitution"],
        reasoning: `P_k = Fr/2 a(${2 * (N - k)}) + F v^${2 * (N - k)} at j₂/2.`,
        intuition: "A buyer pays the value of what is still to come, at the buyer's own yield.",
        unknown: ["$P_k$", "sale price"],
        relationships: [`$P_k = ${c}\\,a_{\\overline{${2 * (N - k)}|}\\,j_2/2} + ${F}\\,v^{${2 * (N - k)}}$`],
        valuationDate: `Year ${k}`,
        principle: "Market value is the remaining cash flows at the current market yield.",
        misread: "Using the original yield (book value).",
        presentation: ["valuation-date", "direct"],
        params: { kase, F, r, N, k, j1, j2 },
        route: "half-year yield, remaining bond price",
      });
    }
    const P0r = Math.round(P0.v * 100) / 100;
    const Pkr = Math.round(Pk.v * 100) / 100;
    const hEq = (C: number): Eq => ({ eq: (x: X) => sub(bondPrice(c, C, div(x, 2), 2 * k), P0r), lo: 0.0005, hi: 0.5 });
    const half = (() => {
      let lo = 0.00025;
      let hi = 0.25;
      for (let s = 0; s < 200; s += 1) {
        const mid = (lo + hi) / 2;
        if (bondPrice(c, Pkr, mid, 2 * k).v - P0r > 0) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    })();
    return std({
      stem: `${intro} ${name} buys it at issue for ${amt(P0r)} and sells it ${k} years later, just after a coupon, for ${amt(Pkr)}.\n\nCalculate ${name}'s yield over the ${k} years held, as a nominal annual rate convertible semiannually.`,
      fmt: PCT3,
      answer: hEq(Pkr),
      model: { eq: (x: X) => sub(add(flows(2 * k, (s) => mul(c, pow(add(1, div(x, 2)), -(s + 1)))), mul(Pkr, pow(add(1, div(x, 2)), -2 * k))), P0r), lo: 0.0005, hi: 0.5 },
      modelDescription: "Coupons received and the sale price, discounted coupon by coupon at the unknown yield, equal the purchase price.",
      traps: [
        t("CONC_BOND_REALIZED_EQUALS_YIELD", K(j1), "yield at purchase", "Gave the yield at purchase.", "Selling at a different market yield changes the return."),
        t("VAR_OTHER_UNKNOWN", K(j2), "buyer's yield", "Gave the buyer's yield.", "That is the yield on the remaining bond, not on the holding period."),
        t("CONC_BOND_REDEMPTION_AS_FACE", hEq(F), "redeemed at par after k years", "Used the face amount instead of the sale price.", "The bond is sold, not redeemed."),
        t("RATE_NOMINAL_AS_EFFECTIVE", K(Math.pow(1 + half, 2) - 1), "annual effective yield", "Gave the annual effective yield.", "The question asks for a nominal rate convertible semiannually."),
        t("MODEL_COMPOUND_AS_SIMPLE", K((2 * k * c + Pkr - P0r) / (P0r * k)), "simple average return", "Divided total income by the price and the years.", "Solve the equation of value."),
      ],
      steps: [
        step("C.yield-rate", "Equation of value over the holding period.", ["P_0", P0r, "purchase price"], ["coupons", "sale price"]),
        step("M.root-finding", "Half-year yield.", ["h/2", half, "half-year yield"], ["P_0"], { rearranged: true }),
        step("A.nominal-equivalence", "Nominal annual yield.", ["h", 2 * half, "holding-period yield"], ["h/2"]),
      ],
      methods: ["numerical_root"],
      reasoning: "Solve P₀ = Fr/2 a(2k) + P_k v^{2k} at the half-year rate, then double it.",
      intuition: "Over the holding period the bond is a k-year bond 'redeemed' at the sale price.",
      unknown: ["$h$", "holding-period yield"],
      relationships: [`$${P0r} = ${c}\\,a_{\\overline{${2 * k}|}\\,h/2} + ${Pkr}\\,v^{${2 * k}}$`],
      valuationDate: "Time 0",
      principle: "A holding-period yield equates the price paid with the coupons received and the price realised.",
      misread: "Quoting the yield at purchase.",
      presentation: ["unknown-rate", "valuation-date"],
      params: { kase, F, r, N, k, P0: P0r, Pk: Pkr },
      route: "equation of value to sale date, root, double",
    });
  },
};

// ===================================================================== BONDS 3: annual effective yield on a semiannual bond

const effectiveYield: QuestionTemplate = {
  id: "ex-bond-effective-yield",
  family: "ex-bond-effective-yield",
  topic: "BONDS",
  levels: [1, 2],
  objective: "BONDS.price_redemption",
  secondary: ["BONDS.yield", "BONDS.book_market"],
  reasoning: ["translation", "formula_selection", "arithmetic"],
  soaConcept: "Semiannual coupons with the yield quoted as an annual effective rate: convert to a half-year rate for the price or a book value, or recover the annual effective yield from a price.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const F = pick(rng, [1000, 1000, 5000, 10000]);
    const C = Math.round(F * pick(rng, [1, 1, 1.05, 1.1]));
    const r = gridRate(rng, 0.03, 0.1, 0.005);
    const N = rng.int(5, 20);
    const c = (F * r) / 2;
    const redeem = C === F ? "redeemable at par" : `redeemable at ${amt(C)}`;
    const kase = caseOf(rng, level, ["price", "book"] as const, ["yield"] as const);
    if (kase === "price" || kase === "book") {
      let i = gridRate(rng, 0.03, 0.1, 0.0025);
      // Keep the bond clearly off par, so the rate conversion actually matters.
      if (Math.abs(i - r) < 0.02) i = Number((r + (r < 0.065 ? 0.025 : -0.025)).toFixed(4));
      const j = sub(pow(1 + i, 0.5), 1);
      const k = kase === "book" ? rng.int(2, N - 2) : 0;
      const m = 2 * (N - k);
      const ans = bondPrice(c, C, j, m);
      return std({
        stem: `${An(N)} ${N}-year bond with face amount ${amt(F)}, ${redeem}, pays semiannual coupons at a nominal annual rate of ${pct(r)}. ${name} buys it at issue to yield an annual effective rate of ${pct(i)}.\n\n${k ? `Calculate the book value of the bond immediately after the ${ord(2 * k)} coupon.` : "Calculate the price."}`,
        fmt: MONEY2,
        answer: ans,
        model: add(flows(m, (q) => mul(c, vt(i, (q + 1) / 2))), mul(C, vt(i, N - k))),
        modelDescription: "Each remaining coupon and the redemption discounted at the annual effective rate from its date in years.",
        traps: [
          t("RATE_DIVIDED_EFFECTIVE", bondPrice(c, C, i / 2, m), "half-year rate as i/2", `Used ${pct(i / 2)} per half-year.`, "The half-year rate is $(1+i)^{1/2} - 1$."),
          t("RATE_PAYMENT_FREQUENCY", bondPrice(2 * c, C, i, N - k), "coupons treated as annual", "Treated the two coupons of each year as one annual coupon.", "Coupons are paid every half-year."),
          t("RATE_ANNUAL_FOR_PERIODIC", bondPrice(c, C, i, m), "annual rate per half-year", `Used ${pct(i)} per half-year.`, "Convert the annual rate to a half-year rate."),
          t("CONC_IGNORED_REDEMPTION", mul(c, an(j, m)), "redemption left out", "Valued only the coupons.", "Add the discounted redemption value."),
          t("COMP_PERIODS_AS_YEARS", bondPrice(c, C, j, N - k), "years used as half-years", `Used ${N - k} coupons.`, `There are ${m} coupons.`),
          ...(C === F
            ? []
            : [
                t("CONC_BOND_REDEMPTION_AS_FACE", bondPrice(c, F, j, m), "redeemed at face", `Redeemed at ${amt(F)}.`, `The bond is redeemable at ${amt(C)}.`),
                t("CONC_BOND_COUPON_ON_REDEMPTION", bondPrice((C * r) / 2, C, j, m), "coupons on the redemption value", `Took coupons of ${amt((C * r) / 2)}.`, "Coupons are a percentage of the face amount."),
              ]),
        ],
        steps: [
          step("A.nominal-equivalence", "Half-year effective rate.", ["j", j.v, "half-year rate"], ["i"]),
          step(k ? "E.book-value" : "E.price", k ? "Value of the remaining coupons and redemption." : "Coupons plus discounted redemption.", [k ? "BV" : "P", ans.v, k ? "book value" : "price"], ["c", "C", "j"], k ? { valuationDate: `Year ${k}` } : {}),
        ],
        methods: ["substitution"],
        reasoning: "j = (1 + i)^{1/2} − 1; value = c a(m) + C v^m at j.",
        intuition: "Put the yield on the same clock as the coupons.",
        unknown: [k ? "$BV$" : "$P$", k ? "book value" : "price"],
        relationships: [`$${k ? "BV" : "P"} = ${c}\\,a_{\\overline{${m}|}\\,j} + ${C}\\,v_j^{${m}}$, $j = (1+i)^{1/2} - 1$`],
        valuationDate: k ? `Year ${k}` : "Time 0",
        principle: "A bond is valued at the yield per coupon period.",
        misread: "Halving an annual effective rate.",
        presentation: k ? ["frequency", "valuation-date"] : ["frequency", "direct"],
        params: { kase, F, C, r, N, i, k },
        route: k ? "half-year rate, remaining bond" : "half-year rate, price",
      });
    }
    const iTrue = gridRate(rng, 0.03, 0.1, 0.0025);
    const P = Math.round(bondPrice(c, C, Math.pow(1 + iTrue, 0.5) - 1, 2 * N).v * 100) / 100;
    const half = (() => {
      let lo = 0.00025;
      let hi = 0.25;
      for (let s = 0; s < 200; s += 1) {
        const mid = (lo + hi) / 2;
        if (bondPrice(c, C, mid, 2 * N).v - P > 0) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    })();
    return std({
      stem: `${An(N)} ${N}-year bond with face amount ${amt(F)}, ${redeem}, pays semiannual coupons at a nominal annual rate of ${pct(r)}. Its price is ${amt(P)}.\n\nCalculate the yield to maturity as an annual effective rate.`,
      fmt: PCT3,
      answer: { eq: (x: X) => sub(bondPrice(c, C, sub(pow(add(1, x), 0.5), 1), 2 * N), P), lo: 0.001, hi: 0.5 },
      model: { eq: (x: X) => sub(add(flows(2 * N, (q) => mul(c, pow(add(1, x), -(q + 1) / 2))), mul(C, pow(add(1, x), -N))), P), lo: 0.001, hi: 0.5 },
      modelDescription: "Each coupon and the redemption discounted at the unknown annual rate from its date in years.",
      traps: [
        t("RATE_NOMINAL_AS_EFFECTIVE", K(2 * half), "nominal yield convertible semiannually", "Gave twice the half-year yield.", "Compound it: $(1 + j)^2 - 1$."),
        t("RATE_ANNUAL_FOR_PERIODIC", K(half), "half-year yield", "Gave the yield per half-year.", "Convert to an annual effective rate."),
        t("FORMULA_CURRENT_YIELD", K((2 * c) / P), "current yield", "Divided the annual coupon by the price.", "Solve the equation of value."),
        t("CONC_BOND_YIELD_IS_COUPON_RATE", K(r), "coupon rate", "Gave the coupon rate.", "The yield depends on the price."),
        t("RATE_PAYMENT_FREQUENCY", { eq: (x: X) => sub(bondPrice(2 * c, C, x, N), P), lo: 0.001, hi: 0.5 }, "coupons treated as annual", "Treated the coupons as one annual coupon.", "Coupons are paid every half-year."),
      ],
      steps: [
        step("M.root-finding", "Half-year yield from the price.", ["j", half, "half-year yield"], ["P"], { rearranged: true }),
        step("A.nominal-equivalence", "Annual effective yield.", ["i", Math.pow(1 + half, 2) - 1, "annual effective yield"], ["j"]),
      ],
      methods: ["numerical_root"],
      reasoning: "Solve P = c a(2N) + C v^{2N} for the half-year rate j, then i = (1 + j)² − 1.",
      intuition: "The calculator works per coupon period; the answer must be annualised by compounding.",
      unknown: ["$i$", "annual effective yield"],
      relationships: [`$${P} = ${c}\\,a_{\\overline{${2 * N}|}\\,j} + ${C}\\,v_j^{${2 * N}}$`, "$i = (1+j)^2 - 1$"],
      valuationDate: "Time 0",
      principle: "Convert a per-period yield to the basis the question asks for.",
      misread: "Doubling the half-year yield.",
      presentation: ["unknown-rate", "frequency"],
      params: { kase, F, C, r, N, P },
      route: "solve half-year yield, compound",
    });
  },
};

// ===================================================================== BONDS 4: redemption at a premium (modified coupon rate)

const redemptionPremium: QuestionTemplate = {
  id: "ex-bond-redemption-premium",
  family: "ex-bond-redemption-premium",
  topic: "BONDS",
  levels: [1, 2],
  objective: "BONDS.terms",
  secondary: ["BONDS.price_redemption", "BONDS.coupons"],
  reasoning: ["translation", "formula_selection", "algebra"],
  soaConcept: "A bond redeemed above its face amount: coupons are on the face, redemption at C, so P = C + (Fr − Cj)aₙ; the price, the premium over redemption, or the coupon rate from a price.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const F = pick(rng, [1000, 1000, 5000]);
    const C = Math.round(F * pick(rng, [1.05, 1.08, 1.1, 1.15, 1.2]));
    const N = rng.int(8, 25);
    const j = gridRate(rng, 0.03, 0.09, 0.0025);
    const kase = caseOf(rng, level, ["price", "premium"] as const, ["coupon-rate"] as const);
    if (kase === "price" || kase === "premium") {
      const r = gridRate(rng, 0.04, 0.12, 0.005);
      const Pr = bondPrice(F * r, C, j, N);
      const prem = kase === "premium";
      const ans = prem ? sub(Pr, C) : Pr;
      if (prem && Math.abs(ans.v) < 0.02 * C) return redemptionPremium.generate(rng, level);
      const word = prem ? (ans.v > 0 ? "premium" : "discount") : "";
      return std({
        stem: `${An(N)} ${N}-year bond with face amount ${amt(F)} pays annual coupons at ${pc(r, 1)} of face and is redeemable at ${amt(C)}. ${name} buys it to yield an annual effective rate of ${pct(j)}.\n\n${prem ? `Calculate the amount of the ${word} relative to the redemption value, that is, $|P - C|$.` : "Calculate the price."}`,
        fmt: MONEY2,
        answer: prem ? (ans.v > 0 ? ans : mul(-1, ans)) : ans,
        model: prem
          ? mul(ans.v > 0 ? 1 : -1, mul(sub(F * r, C * j), an(j, N)))
          : add(flows(N, (q) => mul(F * r, vt(j, q + 1))), mul(C, vt(j, N))),
        modelDescription: prem ? "Premium–discount formula: P − C = (Fr − Cj)aₙ." : "Each coupon and the redemption discounted from its date.",
        traps: [
          t("CONC_BOND_COUPON_ON_REDEMPTION", (() => {
            const w = bondPrice(C * r, C, j, N);
            return prem ? K(Math.abs(w.v - C)) : w;
          })(), "coupons on the redemption value", `Paid coupons on ${amt(C)}.`, "Coupons are a percentage of the face amount."),
          t("CONC_BOND_REDEMPTION_AS_FACE", (() => {
            const w = bondPrice(F * r, F, j, N);
            return prem ? K(Math.abs(w.v - F)) : w;
          })(), "redeemed at face", `Redeemed at ${amt(F)}.`, `The bond is redeemable at ${amt(C)}.`),
          t("CONC_BOND_COUPON_RATE_AS_MODIFIED", (() => {
            const w = add(C, mul(C * (r - j), an(j, N)));
            return prem ? K(Math.abs(w.v - C)) : w;
          })(), "coupon rate used as modified rate", "Used $C(r - j)a_n$.", "The modified coupon rate is $g = Fr/C$."),
          t("TIMING_IMMEDIATE_AS_DUE", (() => {
            const w = add(mul(F * r, adue(j, N)), mul(C, vt(j, N)));
            return prem ? K(Math.abs(w.v - C)) : w;
          })(), "coupons in advance", "Valued the coupons as an annuity-due.", "Coupons are paid at the end of each year."),
          prem
            ? t("VAR_FACE_FOR_PRICE", K(Math.abs(Pr.v - F)), "measured against the face amount", `Took $P - ${F}$.`, `The premium is measured against the redemption value ${amt(C)}.`)
            : t("CONC_IGNORED_REDEMPTION", mul(F * r, an(j, N)), "redemption left out", "Valued only the coupons.", "Add the discounted redemption value."),
        ],
        steps: [
          step("E.premium-discount", "Modified coupon versus yield on the redemption value.", ["Fr - Cj", F * r - C * j, "coupon minus yield on redemption value"], ["F", "r", "C", "j"]),
          step("E.price", prem ? "Premium or discount." : "Price.", [prem ? "|P - C|" : "P", Math.abs(prem ? Pr.v - C : Pr.v), prem ? "premium or discount" : "price"], ["a_n"]),
        ],
        methods: ["substitution"],
        reasoning: "P = C + (Fr − Cj)aₙ.",
        intuition: "Compare the coupon actually paid, Fr, with the return the buyer wants on the redemption value, Cj.",
        unknown: [prem ? "$|P - C|$" : "$P$", prem ? "premium or discount" : "price"],
        relationships: [`$P = ${C} + (${F}r - ${C}j)\\,a_{\\overline{${N}|}}$`],
        valuationDate: "Time 0",
        principle: "With redemption at C ≠ F the premium–discount formula uses Fr − Cj.",
        misread: "Paying coupons on the redemption value.",
        presentation: ["direct"],
        params: { kase, F, C, N, j, r },
        route: prem ? "Fr − Cj, premium" : "coupons and redemption, price",
      });
    }
    const rTrue = gridRate(rng, 0.04, 0.12, 0.005);
    const P = Math.round(bondPrice(F * rTrue, C, j, N).v * 100) / 100;
    const ans = div(sub(P, mul(C, vt(j, N))), mul(F, an(j, N)));
    return std({
      stem: `${An(N)} ${N}-year bond with face amount ${amt(F)} pays annual coupons and is redeemable at ${amt(C)}. It sells for ${amt(P)} to yield an annual effective rate of ${pct(j)}.\n\nCalculate the annual coupon rate (as a percentage of face).`,
      fmt: PCT3,
      answer: ans,
      model: { eq: (x: X) => sub(add(flows(N, (q) => mul(F, x, vt(j, q + 1))), mul(C, vt(j, N))), P), lo: 0.0001, hi: 0.5 },
      modelDescription: "Coupons Fr and the redemption C, discounted one by one, equal the price.",
      traps: [
        t("CONC_BOND_COUPON_ON_REDEMPTION", div(sub(P, mul(C, vt(j, N))), mul(C, an(j, N))), "coupons on the redemption value", "Divided by $C\\,a_n$ instead of $F\\,a_n$.", "Coupons are a percentage of the face amount."),
        t("CONC_BOND_REDEMPTION_AS_FACE", div(sub(P, mul(F, vt(j, N))), mul(F, an(j, N))), "redeemed at face", `Discounted ${amt(F)} instead of ${amt(C)}.`, `The bond is redeemable at ${amt(C)}.`),
        t("CONC_IGNORED_REDEMPTION", div(P, mul(F, an(j, N))), "redemption left out", "Divided the whole price by the annuity.", "Subtract the discounted redemption value first."),
        t("FORMULA_CURRENT_YIELD", K(j * (P / F)), "yield times price over face", "Took the coupon as the yield on the price.", "Solve the price equation."),
        t("TIMING_IMMEDIATE_AS_DUE", div(sub(P, mul(C, vt(j, N))), mul(F, adue(j, N))), "coupons in advance", "Used an annuity-due.", "Coupons are at the end of each year."),
      ],
      steps: [
        step("A.discount-factor", "Present value of the redemption.", ["Cv^n", C * vt(j, N).v, "discounted redemption"], ["C", "j"]),
        step("E.price", "What the coupons must be worth.", ["Fr\\,a_n", P - C * vt(j, N).v, "value of the coupons"], ["P"], { derived: true }),
        step("E.premium-discount", "Coupon rate.", ["r", ans.v, "coupon rate"], ["F", "a_n"], { rearranged: true }),
      ],
      methods: ["rearrangement"],
      reasoning: "P = Fr aₙ + C vⁿ, so r = (P − C vⁿ)/(F aₙ).",
      intuition: "Take away the redemption's value; the rest of the price pays for the coupons.",
      unknown: ["$r$", "coupon rate"],
      relationships: [`$${P} = ${F}r\\,a_{\\overline{${N}|}} + ${C}\\,v^{${N}}$`],
      valuationDate: "Time 0",
      principle: "Coupons are on the face amount even when redemption is at a premium.",
      misread: "Putting the coupons on the redemption value.",
      presentation: ["inverse"],
      params: { kase, F, C, N, j, P },
      route: "redemption value, coupon value, rate",
    });
  },
};

export const EXAM_LOAN_BOND_TEMPLATES: QuestionTemplate[] = [interestOnly, geometricLoan, arithLoan, missed, quarterly, callSchedule, holding, effectiveYield, redemptionPremium];
