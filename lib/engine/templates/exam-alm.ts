/**
 * Exam-shaped multi-case templates — general cash flows, portfolios and ALM.
 *
 * Scenario types the real-exam blueprint draws on that the bank lacked as
 * numerical items: dollar- and time-weighted returns from a fund history
 * (and the missing transaction behind a stated return), the yield actually
 * earned when repayments are reinvested at another rate, second-order and
 * Macaulay price approximations, market-value-weighted portfolio duration
 * and rebalancing to a target, and the duration of a level annuity. Level 1
 * asks a direct question; level 2 an inverse or multi-stage one.
 */
import type { AnswerFormat, Difficulty, QuestionDraft, QuestionTemplate } from "../types";
import type { MisconceptionId } from "../misconceptions";
import type { Rng } from "../random";
import { MONEY2, amt, dec, gridAmount, gridRate, pc, step } from "./kit";
import { K, X, add, an, at, div, ia, mul, nameOf, pick, pow, sn, std, sub, sum, vt, type Eq, type Trap } from "./elite-kit";

const PCT2: AnswerFormat = { kind: "percent", decimals: 2 };
const PCT3: AnswerFormat = { kind: "percent", decimals: 3 };
const YEARS3: AnswerFormat = { kind: "number", decimals: 3 };
const pct = (x: number) => pc(x, 3);
const t = (id: MisconceptionId, value: X | Eq, label: string, method: string, feedback: string): Trap => ({ id, value, label, method, feedback });
const flows = (n: number, term: (k: number) => X): X => sum(Array.from({ length: n }, (_, k) => term(k)));
const caseOf = <T extends string>(rng: Rng, level: Difficulty, direct: readonly T[], harder: readonly T[]): T => pick(rng, level === 1 ? direct : harder);
const MONTHS = ["January 1", "February 1", "March 1", "April 1", "May 1", "June 1", "July 1", "August 1", "September 1", "October 1", "November 1", "December 1"];

// ===================================================================== ALM 1: dollar- and time-weighted returns

const fundReturns: QuestionTemplate = {
  id: "ex-alm-fund-returns",
  family: "ex-alm-fund-returns",
  topic: "ALM",
  levels: [1, 2],
  objective: "ALM.rates_of_return",
  secondary: ["ALM.portfolio"],
  reasoning: ["translation", "valuation_dates", "arithmetic"],
  soaConcept: "A fund's year with one deposit and one withdrawal: the dollar-weighted return (simple-interest approximation), the time-weighted return from the values just before each transaction, or the deposit implied by a stated dollar-weighted return.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const m1 = rng.int(2, 6);
    const m2 = rng.int(m1 + 3, 10);
    const A = gridAmount(rng, 50000, 200000, 1000);
    const D = gridAmount(rng, 10000, 80000, 1000);
    const W = gridAmount(rng, 5000, Math.min(60000, Math.round(A / 2000) * 1000), 1000);
    const [r1, r2, r3] = [gridRate(rng, -0.02, 0.1, 0.005), gridRate(rng, -0.02, 0.1, 0.005), gridRate(rng, -0.02, 0.1, 0.005)];
    const V1 = Math.round(A * (1 + r1));
    const V2 = Math.round((V1 + D) * (1 + r2));
    if (V2 - W <= 0) return fundReturns.generate(rng, level);
    const B = Math.round((V2 - W) * (1 + r3));
    const w1 = (12 - (m1 - 1)) / 12;
    const w2 = (12 - (m2 - 1)) / 12;
    const gain = B - A - D + W;
    if (gain < 0.01 * A) return fundReturns.generate(rng, level);
    const dwr = div(gain, A + D * w1 - W * w2);
    const twr = sub(mul(V1 / A, V2 / (V1 + D), B / (V2 - W)), 1);
    const table = `On January 1 ${name}'s fund held ${amt(A)}. On ${MONTHS[m1 - 1]}, when the fund held ${amt(V1)}, ${amt(D)} was deposited. On ${MONTHS[m2 - 1]}, when the fund held ${amt(V2)}, ${amt(W)} was withdrawn. On December 31 the fund held ${amt(B)}.`;
    const kase = caseOf(rng, level, ["dwr", "twr"] as const, ["deposit"] as const);
    if (kase === "dwr") {
      return std({
        stem: `${table}\n\nUsing the simple-interest approximation, calculate the dollar-weighted rate of return for the year.`,
        fmt: PCT2,
        answer: dwr,
        model: div(sub(B, add(A, D, -W)), add(A, mul(D, w1), mul(-W, w2))),
        modelDescription: "Interest earned over capital weighted by the fraction of the year it was invested.",
        traps: [
          t("CONC_ALM_DWR_TWR_SWAPPED", twr, "time-weighted return", "Chained the sub-period growth factors.", "The dollar-weighted return weights money by how long it was invested."),
          t("COMP_DEPOSIT_TIME_WEIGHT", div(gain, A + D * (1 - w1) - W * (1 - w2)), "weighted by time elapsed", "Weighted each transaction by the time already elapsed.", "Weight by the time remaining in the year."),
          t("CONC_RETURN_ON_WRONG_BASE", K(gain / A), "gain over the opening value", "Divided by the opening value only.", "Add the deposit and withdrawal, weighted by time invested."),
          t("CONC_ALM_CONTRIBUTION_AS_GAIN", div(B - A, A + D * w1 - W * w2), "deposits counted as gain", "Used the change in fund value as the gain.", "Subtract net deposits: the deposit is not interest."),
          t("ALG_SIGN_ERROR", div(gain, A + D * w1 + W * w2), "withdrawal added to the base", "Added the withdrawal in the weighted capital.", "A withdrawal reduces the capital invested."),
        ],
        steps: [
          step("A.simple", "Interest earned: closing value minus opening value minus net deposits.", ["I", gain, "interest earned"], ["A", "B", "D", "W"]),
          step("C.yield-rate", "Divide by the time-weighted capital.", ["i_{DW}", dwr.v, "dollar-weighted return"], ["I"]),
        ],
        methods: ["substitution"],
        reasoning: `i ≈ I / [A + D(${dec(w1, 4)}) − W(${dec(w2, 4)})].`,
        intuition: "Interest is earned by money in proportion to how long it stayed in the fund.",
        unknown: ["$i_{DW}$", "dollar-weighted return"],
        relationships: [`$i \\approx \\dfrac{B - A - D + W}{A + D\\cdot\\frac{${13 - m1}}{12} - W\\cdot\\frac{${13 - m2}}{12}}$`],
        valuationDate: "December 31",
        principle: "The dollar-weighted return measures the investor's money; the time-weighted return measures the manager.",
        misread: "Weighting transactions by the time already elapsed.",
        presentation: ["mixed-timing", "irrelevant-info"],
        params: { kase, A, D, W, V1, V2, B, m1, m2 },
        route: "interest earned, weighted capital",
      });
    }
    if (kase === "twr") {
      return std({
        stem: `${table}\n\nCalculate the time-weighted rate of return for the year.`,
        fmt: PCT2,
        answer: twr,
        model: sub(div(mul(V1, V2, B), mul(A, V1 + D, V2 - W)), 1),
        modelDescription: "Product of the growth factors between transactions, minus one.",
        traps: [
          t("CONC_ALM_DWR_TWR_SWAPPED", dwr, "dollar-weighted return", "Used the simple-interest dollar-weighted formula.", "The time-weighted return chains sub-period growth."),
          t("COMP_TWR_FLOW_IN_WRONG_SUBPERIOD", sub(mul((V1 - D) / A, (V2 + W) / V1, B / V2), 1), "values read as after the transactions", "Treated each stated value as the value just after the transaction.", "The values are just before each transaction: the next sub-period starts from value + deposit (or − withdrawal)."),
          t("CONC_ALM_RETURNS_AVERAGED", K(V1 / A - 1 + V2 / (V1 + D) - 1 + B / (V2 - W) - 1), "sub-period returns added", "Added the sub-period returns.", "Returns compound: multiply the growth factors."),
          t("CONC_ALM_TWR_SUBPERIOD", K(B / A - 1), "opening to closing value", "Compared the closing and opening values.", "Restart the sub-period at each transaction."),
          t("CONC_RETURN_ON_WRONG_BASE", K(gain / A), "net gain over the opening value", "Divided the year's gain by the opening value.", "Chain the growth factors between transactions."),
        ],
        steps: [
          step("A.accumulation", "Growth factor before the deposit.", ["g_1", V1 / A, "first sub-period growth"], ["A", "V_1"]),
          step("A.accumulation", "Growth factor between the deposit and the withdrawal.", ["g_2", V2 / (V1 + D), "second sub-period growth"], ["V_1 + D", "V_2"]),
          step("A.accumulation", "Chain with the last sub-period.", ["i_{TW}", twr.v, "time-weighted return"], ["g_1", "g_2"]),
        ],
        methods: ["substitution"],
        reasoning: "1 + i = (V₁/A)·(V₂/(V₁ + D))·(B/(V₂ − W)).",
        intuition: "Each transaction starts a new sub-period; the fund's performance is the product of the sub-period growth factors.",
        unknown: ["$i_{TW}$", "time-weighted return"],
        relationships: ["$1 + i = \\dfrac{V_1}{A}\\cdot\\dfrac{V_2}{V_1 + D}\\cdot\\dfrac{B}{V_2 - W}$"],
        valuationDate: "December 31",
        principle: "Time-weighted returns remove the effect of the timing of deposits and withdrawals.",
        misread: "Adding each deposit to the value before it in the same sub-period.",
        presentation: ["mixed-timing", "direct"],
        params: { kase, A, D, W, V1, V2, B, m1, m2 },
        route: "three growth factors, chained",
      });
    }
    // Inverse: the deposit implied by a stated dollar-weighted return.
    const y = Number(dwr.v.toFixed(4));
    if (!(y > -0.05 && y < 0.3)) return fundReturns.generate(rng, level);
    const Dans = div(add(B - A + W, mul(-y, A), mul(y, W * w2)), 1 + y * w1);
    return std({
      stem: `On January 1 ${name}'s fund held ${amt(A)}. On ${MONTHS[m1 - 1]} a deposit of $D$ was made, and on ${MONTHS[m2 - 1]} ${amt(W)} was withdrawn. On December 31 the fund held ${amt(B)}. The dollar-weighted rate of return for the year, using the simple-interest approximation, was ${pc(y, 2)}.\n\nCalculate $D$.`,
      fmt: MONEY2,
      answer: Dans,
      model: { eq: (x: X) => sub(mul(y, add(A, mul(x, w1), -W * w2)), add(B - A + W, mul(-1, x))), lo: 0, hi: 10 * A },
      modelDescription: "Dollar-weighted equation: return × weighted capital = interest earned, with D unknown on both sides.",
      traps: [
        t("COMP_DEPOSIT_TIME_WEIGHT", div(add(B - A + W, mul(-y, A), mul(y, W * (1 - w2))), 1 + y * (1 - w1)), "weighted by time elapsed", "Weighted the transactions by the time already elapsed.", "Weight by the time remaining in the year."),
        t("CONC_ALM_CONTRIBUTION_AS_GAIN", div(add(B - A + W, mul(-y, A), mul(y, W * w2)), 1), "deposit left out of the capital", "Left $D$ out of the weighted capital.", "The deposit is invested for part of the year: include it in the denominator."),
        t("CONC_RETURN_ON_WRONG_BASE", K(B - A + W - y * A), "return on the opening value only", "Measured the return on the opening value.", "The weighted capital includes both transactions."),
        t("ALG_SIGN_ERROR", div(add(B - A + W, mul(-y, A), mul(-y, W * w2)), 1 + y * w1), "withdrawal added to the base", "Added the withdrawal to the weighted capital.", "A withdrawal reduces the capital invested."),
        t("VAR_OTHER_UNKNOWN", K(B - A + W), "deposit as the whole change", "Ignored the interest earned.", "Part of the change in value is interest."),
      ],
      steps: [
        step("C.yield-rate", "Write the dollar-weighted equation.", ["I", gain, "interest earned (in terms of D)"], ["A", "B", "W"], { derived: true }),
        step("A.simple", "Weighted capital in terms of D.", ["C", A + D * w1 - W * w2, "weighted capital"], ["D"]),
        step("A.equation-of-value", "Solve the linear equation for D.", ["D", Dans.v, "deposit"], ["i", "I", "C"], { rearranged: true }),
      ],
      methods: ["equation_construction", "rearrangement"],
      reasoning: `i[A + D(${dec(w1, 4)}) − W(${dec(w2, 4)})] = B − A − D + W, linear in D.`,
      intuition: "D appears in both the interest earned and the capital: collect it on one side.",
      unknown: ["$D$", "deposit"],
      relationships: [`$i\\left(A + \\frac{${13 - m1}}{12}D - \\frac{${13 - m2}}{12}W\\right) = B - A - D + W$`],
      valuationDate: "December 31",
      principle: "The dollar-weighted equation can be solved for any one missing transaction.",
      misread: "Leaving the deposit out of the weighted capital.",
      presentation: ["inverse", "mixed-timing"],
      params: { kase, A, W, B, m1, m2, y },
      route: "dollar-weighted equation, linear solve",
    });
  },
};

// ===================================================================== ALM 2: yield with reinvestment at another rate

const reinvestYield: QuestionTemplate = {
  id: "ex-alm-reinvest-yield",
  family: "ex-alm-reinvest-yield",
  topic: "ALM",
  levels: [1, 2],
  objective: "ALM.rates_of_return",
  secondary: ["BONDS.reinvestment"],
  reasoning: ["cashflow_modelling", "valuation_dates", "financial_intuition"],
  soaConcept: "A lender whose receipts are reinvested at a different rate: the accumulated value at the end, or the annual yield actually earned over the term (what I have = what I demand).",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const L = gridAmount(rng, 10000, 100000, 1000);
    const i = gridRate(rng, 0.05, 0.1, 0.0025);
    let j = gridRate(rng, 0.02, 0.07, 0.0025);
    if (Math.abs(j - i) < 0.015) j = i - 0.02;
    const n = rng.int(5, 15);
    const plan = pick(rng, ["amortized", "interest-only"] as const);
    const P = div(L, an(i, n));
    const AV = plan === "amortized" ? mul(P, sn(j, n)) : add(L, mul(i * L, sn(j, n)));
    const terms =
      plan === "amortized"
        ? `${name} lends ${amt(L)}, to be repaid by level payments at the end of each year for ${n} years at an annual effective rate of ${pct(i)}. Each payment is reinvested at once at an annual effective rate of ${pct(j)}.`
        : `${name} lends ${amt(L)} for ${n} years at an annual effective rate of ${pct(i)}. Interest is paid at the end of each year and the principal is repaid at the end of year ${n}. Each interest payment is reinvested at once at an annual effective rate of ${pct(j)}.`;
    const kase = caseOf(rng, level, ["value"] as const, ["yield"] as const);
    if (kase === "value") {
      return std({
        stem: `${terms}\n\nCalculate the total amount ${name} has at the end of year ${n}.`,
        fmt: MONEY2,
        answer: AV,
        model: plan === "amortized" ? flows(n, (k) => mul(P, at(j, n - k - 1))) : add(L, flows(n, (k) => mul(i * L, at(j, n - k - 1)))),
        modelDescription: "Every receipt accumulated at the reinvestment rate to the end of the term.",
        traps: [
          t("MODEL_REINVEST_AT_YIELD", K(L * Math.pow(1 + i, n)), "reinvested at the loan rate", `Accumulated at ${pct(i)}.`, `Receipts are reinvested at ${pct(j)}.`),
          t("SEQ_UNDISCOUNTED_SUM", plan === "amortized" ? mul(n, P) : K(L + n * i * L), "receipts not reinvested", "Added the receipts without interest.", "Each receipt earns interest after it is received."),
          t("TIMING_IMMEDIATE_AS_DUE", plan === "amortized" ? mul(P, sn(j, n), 1 + j) : add(L, mul(i * L, sn(j, n), 1 + j)), "one extra year on each receipt", "Accumulated each receipt one year too long.", "Receipts come at the end of each year."),
          plan === "amortized"
            ? t("TIMING_MISSING_PERIOD", mul(P, sn(j, n - 1)), "last payment left out", `Accumulated ${n - 1} payments.`, `There are ${n} payments.`)
            : t("CONC_DOUBLE_COUNTED", mul(i * L, sn(j, n)), "principal left out", "Accumulated only the interest.", "The principal is repaid at the end too."),
          t("VAR_OTHER_UNKNOWN", K(L * Math.pow(1 + j, n)), "loan grown at the reinvestment rate", `Accumulated ${amt(L)} at ${pct(j)}.`, "The money is lent at one rate and the receipts reinvested at another."),
        ],
        steps: [
          step(plan === "amortized" ? "D.loan-payment" : "A.simple", plan === "amortized" ? "Annual payment." : "Annual interest.", [plan === "amortized" ? "P" : "iL", plan === "amortized" ? P.v : i * L, plan === "amortized" ? "annual payment" : "annual interest"], ["L", "i"]),
          step("C.reinvestment", "Accumulate the receipts at the reinvestment rate.", ["AV", AV.v, "amount at the end"], ["j"], { valuationDate: `Year ${n}` }),
        ],
        methods: ["valuation_dates"],
        reasoning: plan === "amortized" ? "AV = P s(n) at j." : "AV = L + iL s(n) at j.",
        intuition: "Once money is received, it earns whatever it is reinvested at.",
        unknown: ["$AV$", "amount at the end"],
        relationships: [plan === "amortized" ? `$AV = P\\,s_{\\overline{${n}|}\\,j}$` : `$AV = L + iL\\,s_{\\overline{${n}|}\\,j}$`],
        valuationDate: `Year ${n}`,
        principle: "Reinvested receipts accumulate at the reinvestment rate, not the loan rate.",
        misread: "Accumulating at the loan rate.",
        presentation: ["valuation-date", "direct"],
        params: { kase, plan, L, i, j, n },
        route: plan === "amortized" ? "payment, accumulate at j" : "interest, accumulate at j, add principal",
      });
    }
    const y = sub(pow(div(AV, L), 1 / n), 1);
    return std({
      stem: `${terms}\n\nCalculate the annual effective yield ${name} earns over the ${n} years.`,
      fmt: PCT3,
      answer: y,
      model: { eq: (x: X) => sub(mul(L, pow(add(1, x), n)), plan === "amortized" ? flows(n, (k) => mul(P, at(j, n - k - 1))) : add(L, flows(n, (k) => mul(i * L, at(j, n - k - 1))))), lo: 0.0001, hi: 0.5 },
      modelDescription: "The loan grown at the yield equals what the receipts actually accumulate to.",
      traps: [
        t("CONC_BOND_REALIZED_EQUALS_YIELD", K(i), "loan rate", "Gave the loan rate.", "Reinvestment at a different rate changes the yield."),
        t("VAR_OTHER_UNKNOWN", K(j), "reinvestment rate", "Gave the reinvestment rate.", "Part of the money earns the loan rate."),
        t("CONC_TVM_AVERAGE_RATE", K((i + j) / 2), "average of the two rates", "Averaged the two rates.", "Solve L(1 + y)ⁿ = AV."),
        t("MODEL_COMPOUND_AS_SIMPLE", div(sub(div(AV, L), 1), n), "simple average return", "Divided the total gain by n.", "The yield compounds."),
        t("SEQ_UNDISCOUNTED_SUM", sub(pow(div(plan === "amortized" ? mul(n, P) : K(L + n * i * L), L), 1 / n), 1), "receipts not reinvested", "Used the receipts without reinvestment interest.", "The receipts earn interest after they are received."),
      ],
      steps: [
        step(plan === "amortized" ? "D.loan-payment" : "A.simple", plan === "amortized" ? "Annual payment." : "Annual interest.", [plan === "amortized" ? "P" : "iL", plan === "amortized" ? P.v : i * L, plan === "amortized" ? "annual payment" : "annual interest"], ["L", "i"]),
        step("C.reinvestment", "Accumulate the receipts at the reinvestment rate.", ["AV", AV.v, "amount at the end"], ["j"], { valuationDate: `Year ${n}` }),
        step("C.yield-rate", "What I have = what I demand: L(1 + y)ⁿ = AV.", ["y", y.v, "annual yield"], ["AV", "L"], { rearranged: true }),
      ],
      methods: ["valuation_dates", "rearrangement"],
      reasoning: "y = (AV / L)^{1/n} − 1.",
      intuition: "The realised yield sits between the reinvestment rate and the loan rate.",
      unknown: ["$y$", "annual yield"],
      relationships: [`$L(1+y)^{${n}} = AV$`],
      valuationDate: `Year ${n}`,
      principle: "The yield actually earned equates the outlay grown at the yield with what the receipts accumulate to.",
      misread: "Quoting the loan rate.",
      presentation: ["unknown-rate", "valuation-date"],
      params: { kase, plan, L, i, j, n },
      route: "receipts, accumulate at j, nth root",
    });
  },
};

// ===================================================================== ALM 3: first-order price approximations

const approximations: QuestionTemplate = {
  id: "ex-alm-approximations",
  family: "ex-alm-approximations",
  topic: "ALM",
  levels: [1, 2],
  objective: "ALM.approx_pv_change",
  secondary: ["ALM.duration"],
  reasoning: ["formula_selection", "translation", "arithmetic"],
  soaConcept: "Estimating a new present value from a Macaulay duration: the first-order modified approximation (convert to modified duration first) or the first-order Macaulay approximation; or the duration computed first from two cash flows.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const kase = caseOf(rng, level, ["modified", "macaulay"] as const, ["from-flows"] as const);
    const i0 = gridRate(rng, 0.03, 0.08, 0.0025);
    const delta = pick(rng, [-0.02, -0.015, -0.01, 0.01, 0.015, 0.02]);
    const i1 = Number((i0 + delta).toFixed(6));
    const dir = delta > 0 ? "rises" : "falls";
    const macApprox = (P0: number, D: number | X) => mul(P0, pow((1 + i0) / (1 + i1), D));
    const modApprox = (P0: number, D: number | X) => mul(P0, sub(1, mul(div(D, 1 + i0), delta)));
    const s = delta > 0 ? -1 : 1; // report the size of the fall (rate up) or rise (rate down)
    const word = delta > 0 ? "decrease" : "increase";
    if (kase === "modified" || kase === "macaulay") {
      const P0 = gridAmount(rng, 5000, 100000, 500);
      const Dmac = gridRate(rng, 5, 15, 0.25);
      const mac = kase === "macaulay";
      const change = (est: X) => mul(sub(est, P0), s);
      const ans = change(mac ? macApprox(P0, Dmac) : modApprox(P0, Dmac));
      const d = Math.abs(delta);
      return std({
        stem: `At an annual effective rate of ${pct(i0)}, ${name}'s liabilities have present value ${amt(P0)} and Macaulay duration ${dec(Dmac, 2)}.\n\nThe rate ${dir} to ${pct(i1)}. Using the first-order ${mac ? "Macaulay" : "modified"} approximation, estimate the ${word} in the present value of the liabilities.`,
        fmt: MONEY2,
        answer: ans,
        model: mac ? mul(sub(mul(P0, pow(div(1 + i1, 1 + i0), -Dmac)), P0), s) : mul(P0, Dmac, d, div(1, 1 + i0)),
        modelDescription: mac ? "P(i₀)·[(1 + i₁)/(1 + i₀)]^{−D} − P(i₀), as a size." : "P(i₀)·D_mod·|Δi| with D_mod = D/(1 + i₀).",
        traps: [
          mac
            ? t("CHAL_WRONG_APPROXIMATION", change(modApprox(P0, Dmac)), "first-order modified approximation", "Used the modified approximation.", "The question asks for the Macaulay approximation.")
            : t("CHAL_WRONG_APPROXIMATION", change(macApprox(P0, Dmac)), "first-order Macaulay approximation", "Used the Macaulay approximation.", "The question asks for the modified approximation."),
          t("FORMULA_MODIFIED_FOR_MACAULAY", K(P0 * Dmac * d), "Macaulay duration used as modified", "Used $P\\,D_{mac}\\,|\\Delta i|$.", mac ? "The Macaulay approximation uses a power of $(1+i_0)/(1+i_1)$." : "Divide by $1 + i_0$ first: $D_{mod} = D_{mac}/(1+i_0)$."),
          t("ALG_DIVIDE_ERROR", K(P0 * Dmac * (1 + i0) * d), "multiplied by 1 + i", "Multiplied the duration by $1 + i_0$.", "Modified duration is Macaulay duration divided by $1 + i_0$."),
          t("VAR_TOTAL_FOR_COMPONENT", mac ? macApprox(P0, Dmac) : modApprox(P0, Dmac), "new present value given", "Gave the estimated new present value.", `The question asks for the ${word}.`),
          t("MODEL_CONSTANT_FORCE", K(Math.abs(P0 * (Math.exp(-Dmac * delta) - 1))), "exponential in the change of rate", "Used $e^{-D\\,\\Delta i}$.", "Use the approximation named in the question."),
          t("VAR_OTHER_UNKNOWN", mac ? change(mul(P0, pow((1 + i0) / (1 + i1), Dmac / (1 + i0)))) : K((P0 * Dmac * d) / (1 + i1)), mac ? "modified duration as the exponent" : "divided by 1 plus the new rate", mac ? "Used $D_{mod}$ as the exponent." : "Divided by $1 + i_1$.", mac ? "The exponent is the Macaulay duration." : "Modified duration uses the current rate $i_0$."),
        ],
        steps: mac
          ? [
              step("G.approx-macaulay", "Ratio of accumulation factors raised to the duration.", ["((1+i_0)/(1+i_1))^D", Math.pow((1 + i0) / (1 + i1), Dmac), "scaling factor"], ["i_0", "i_1", "D"]),
              step("G.approx-macaulay", "Scale the present value and take the difference.", ["\\Delta P", ans.v, `estimated ${word}`], ["P_0"]),
            ]
          : [
              step("G.modified", "Modified duration.", ["D_{mod}", Dmac / (1 + i0), "modified duration"], ["D_{mac}", "i_0"]),
              step("G.approx-modified", "Linear estimate of the change.", ["\\Delta P", ans.v, `estimated ${word}`], ["P_0", "\\Delta i"]),
            ],
        methods: ["substitution"],
        reasoning: mac ? "ΔP ≈ P₀[(1 + i₀)/(1 + i₁)]^{D} − P₀." : "ΔP ≈ −P₀·D_mod·Δi, D_mod = D/(1 + i₀).",
        intuition: mac ? "The Macaulay approximation treats the cash flows as one payment at time D." : "The modified approximation follows the tangent line of the price curve.",
        unknown: ["$\\Delta P$", `estimated ${word}`],
        relationships: [mac ? "$P(i_1) \\approx P(i_0)\\left(\\dfrac{1+i_0}{1+i_1}\\right)^{D}$" : "$P(i_1) - P(i_0) \\approx -P(i_0)\\,\\dfrac{D}{1+i_0}\\,\\Delta i$"],
        valuationDate: "Time 0",
        principle: "The two first-order approximations use the same Macaulay duration in different ways.",
        misread: mac ? "Using the modified approximation." : "Using the Macaulay duration as if it were modified.",
        presentation: ["direct"],
        params: { kase, P0, Dmac, i0, delta },
        route: mac ? "power of the ratio, scale" : "modified duration, linear estimate",
      });
    }
    // from-flows: two payments; compute the Macaulay duration, then estimate the change in value.
    const t1 = rng.int(1, 6);
    const t2 = t1 + rng.int(5, 14);
    const A1 = gridAmount(rng, 2000, 40000, 500);
    const A2 = gridAmount(rng, 2000, 40000, 500);
    const mac = pick(rng, [true, false]);
    const pv = (rate: number) => add(mul(A1, vt(rate, t1)), mul(A2, vt(rate, t2)));
    const P0x = pv(i0);
    const P0 = P0x.v;
    const D = div(add(mul(A1 * t1, vt(i0, t1)), mul(A2 * t2, vt(i0, t2))), P0x);
    const Dnaive = (A1 * t1 + A2 * t2) / (A1 + A2);
    const macEst = (Dur: number | X) => mul(P0x, pow((1 + i0) / (1 + i1), Dur));
    const modEst = (Dur: number | X) => mul(P0x, sub(1, mul(div(Dur, 1 + i0), delta)));
    const change = (est: X) => mul(sub(est, P0x), s);
    const ans = change(mac ? macEst(D) : modEst(D));
    return std({
      stem: `${name} must pay ${amt(A1)} at the end of year ${t1} and ${amt(A2)} at the end of year ${t2}. The annual effective rate of interest is ${pct(i0)}.\n\nThe rate ${dir} to ${pct(i1)}. Using the first-order ${mac ? "Macaulay" : "modified"} approximation, estimate the ${word} in the present value of the payments.`,
      fmt: MONEY2,
      answer: ans,
      model: mac
        ? mul(sub(mul(pv(i0), pow(div(1 + i1, 1 + i0), mul(-1, div(add(mul(A1, t1, pow(1 + i0, -t1)), mul(A2, t2, pow(1 + i0, -t2))), pv(i0))))), pv(i0)), s)
        : mul(add(mul(A1, t1, pow(1 + i0, -t1 - 1)), mul(A2, t2, pow(1 + i0, -t2 - 1))), delta, -s),
      modelDescription: mac ? "Duration written term by term, then the Macaulay approximation less the current value." : "Change ≈ P′(i₀)·Δi with P′ written term by term.",
      traps: [
        t("MODEL_UNDISCOUNTED_WEIGHTS", change(mac ? macEst(Dnaive) : modEst(Dnaive)), "duration weighted by amounts", "Weighted the payment times by the amounts, not their present values.", "Weight by present values."),
        t("CONC_ALM_APPROX_EXACT", change(pv(i1)), "exact change", "Recomputed the present value exactly.", "The question asks for the approximation."),
        mac
          ? t("CHAL_WRONG_APPROXIMATION", change(modEst(D)), "first-order modified approximation", "Used the modified approximation.", "The question asks for the Macaulay approximation.")
          : t("CHAL_WRONG_APPROXIMATION", change(macEst(D)), "first-order Macaulay approximation", "Used the Macaulay approximation.", "The question asks for the modified approximation."),
        t("FORMULA_MODIFIED_FOR_MACAULAY", mul(P0x, D, Math.abs(delta)), "Macaulay duration used as modified", "Used $P\\,D_{mac}\\,|\\Delta i|$.", mac ? "Use a power of $(1+i_0)/(1+i_1)$." : "Divide by $1 + i_0$ first."),
        t("ALG_DIVIDE_ERROR", mul(P0x, D, (1 + i0) * Math.abs(delta)), "multiplied by 1 + i", "Multiplied the duration by $1 + i_0$.", "Modified duration is Macaulay duration divided by $1 + i_0$."),
        t("TIMING_VALUATION_DATE", K(((A1 + A2) * Dnaive * Math.abs(delta)) / (1 + i0)), "payments not discounted", "Started from the undiscounted payments.", "Start from the present value at the current rate."),
      ],
      steps: [
        step("G.price-function", "Present value at the current rate.", ["P", P0, "present value"], ["CF", "i"]),
        step("G.macaulay", "Macaulay duration: present-value-weighted time.", ["D", D.v, "Macaulay duration"], ["P"]),
        step(mac ? "G.approx-macaulay" : "G.approx-modified", mac ? "Macaulay approximation, less the current value." : "Modified approximation: P·D/(1 + i)·|Δi|.", ["\\Delta P", ans.v, `estimated ${word}`], ["D", "\\Delta i"]),
      ],
      methods: ["substitution"],
      reasoning: mac ? "D = Σ t·PV_t / P; change ≈ P[(1 + i₀)/(1 + i₁)]^D − P." : "D = Σ t·PV_t / P; change ≈ −P·D/(1 + i₀)·Δi.",
      intuition: "First find where the payments balance on the timeline, then move the value as if it were one payment there.",
      unknown: ["$\\Delta P$", `estimated ${word}`],
      relationships: ["$D = \\dfrac{\\sum t\\,CF_t\\,v^t}{\\sum CF_t\\,v^t}$"],
      valuationDate: "Time 0",
      principle: "Duration summarises a set of cash flows' sensitivity to the rate.",
      misread: "Weighting the times by the amounts rather than their present values.",
      presentation: ["combined-topics", "valuation-date"],
      params: { kase, A1, A2, t1, t2, i0, delta, mac },
      route: mac ? "present value, Macaulay duration, Macaulay approximation" : "present value, Macaulay duration, modified approximation",
    });
  },
};

// ===================================================================== ALM 4: portfolio duration by market value; rebalancing

const portfolio: QuestionTemplate = {
  id: "ex-alm-portfolio-mv",
  family: "ex-alm-portfolio-mv",
  topic: "ALM",
  levels: [1, 2],
  objective: "ALM.portfolio",
  secondary: ["ALM.duration", "ALM.convexity"],
  reasoning: ["translation", "arithmetic", "financial_intuition"],
  soaConcept: "A portfolio's duration or convexity is the market-value-weighted average of its holdings'; moving money into a zero-coupon bond changes it to a target.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const kase = caseOf(rng, level, ["duration", "convexity"] as const, ["rebalance"] as const);
    if (kase === "duration" || kase === "convexity") {
      const faces = [gridAmount(rng, 10000, 80000, 1000), gridAmount(rng, 10000, 80000, 1000), gridAmount(rng, 10000, 80000, 1000)];
      const prices = [gridRate(rng, 85, 115, 0.25), gridRate(rng, 85, 115, 0.25), gridRate(rng, 85, 115, 0.25)];
      const conv = kase === "convexity";
      const meas = conv ? [gridRate(rng, 10, 60, 0.5), gridRate(rng, 30, 150, 0.5), gridRate(rng, 60, 250, 0.5)] : [gridRate(rng, 1.5, 5, 0.05), gridRate(rng, 4, 9, 0.05), gridRate(rng, 8, 16, 0.05)];
      const mv = faces.map((f, k) => (f * prices[k]) / 100);
      const total = mv.reduce((a, b) => a + b, 0);
      const ans = div(add(...mv.map((m, k) => mul(m, meas[k]))), total);
      const word = conv ? "convexity" : "Macaulay duration";
      const rows = ["A", "B", "C"].map((b, k) => `Bond ${b}: face amount ${amt(faces[k])}, price ${dec(prices[k], 2)} per 100 of face, ${word} ${dec(meas[k], conv ? 1 : 2)}`).join("\n");
      const faceTotal = faces.reduce((a, b) => a + b, 0);
      return std({
        stem: `${name} holds three bonds, all valued at the same annual effective yield:\n\n${rows}\n\nCalculate the ${word} of the portfolio.`,
        fmt: conv ? { kind: "number", decimals: 2 } : YEARS3,
        answer: ans,
        model: div(add(...faces.map((f, k) => mul(f, prices[k] / 100, meas[k]))), add(...faces.map((f, k) => mul(f, prices[k] / 100)))),
        modelDescription: "Each holding's measure weighted by its market value (face × price).",
        traps: [
          t("VAR_FACE_FOR_PRICE", K(faces.reduce((a, f, k) => a + f * meas[k], 0) / faceTotal), "weighted by face amount", "Weighted by face amounts.", "Weight by market values: face × price."),
          t("ALLOC_EVEN_SPLIT", K((meas[0] + meas[1] + meas[2]) / 3), "simple average", "Averaged the three measures.", "Larger holdings count for more."),
          t("CONC_ALM_DURATIONS_ADDED", K(meas[0] + meas[1] + meas[2]), "measures added", "Added the three measures.", `A portfolio's ${word} is a weighted average.`),
          t("TRANS_IGNORED_CONDITION", K(meas.reduce((a, d, k) => a + d * prices[k], 0) / (prices[0] + prices[1] + prices[2])), "weighted by price per 100 only", "Weighted by prices per 100, ignoring the face amounts.", "Weight by the market value of each holding."),
          t("CONC_ALM_DURATION_NOT_NORMALIZED", K(mv.reduce((a, m, k) => a + m * meas[k], 0) / faceTotal), "divided by total face", "Divided the value-weighted sum by the total face amount.", "Divide by the total market value."),
        ],
        steps: [
          step("E.price", "Market value of each holding.", ["MV", total, "total market value"], ["face", "price"]),
          step("G.portfolio-duration", "Market-value-weighted average.", [conv ? "C_P" : "D_P", ans.v, `portfolio ${word}`], ["MV", conv ? "C" : "D"]),
        ],
        methods: ["substitution"],
        reasoning: `${conv ? "C" : "D"}_P = Σ MV_k·${conv ? "C" : "D"}_k / Σ MV_k.`,
        intuition: "Each dollar invested carries its bond's sensitivity; the portfolio averages them dollar by dollar.",
        unknown: [conv ? "$C_P$" : "$D_P$", `portfolio ${word}`],
        relationships: [`$${conv ? "C" : "D"}_P = \\dfrac{\\sum MV_k\\,${conv ? "C" : "D"}_k}{\\sum MV_k}$`],
        valuationDate: "Time 0",
        principle: "Portfolio duration and convexity are market-value-weighted averages (at a common yield).",
        misread: "Weighting by face amounts.",
        presentation: ["direct", "irrelevant-info"],
        params: { kase, faces: faces.join("/"), prices: prices.join("/"), meas: meas.join("/") },
        route: "market values, weighted average",
      });
    }
    const MA = gridAmount(rng, 20000, 100000, 1000);
    const MB = gridAmount(rng, 20000, 100000, 1000);
    const DA = gridRate(rng, 2, 6, 0.05);
    const DB = gridRate(rng, 9, 16, 0.05);
    const tz = rng.int(1, 3);
    const total = MA + MB;
    const current = (MA * DA + MB * DB) / total;
    const target = Number((current - gridRate(rng, 0.6, Math.max(0.7, Math.min(3, current - tz - 0.5)), 0.1)).toFixed(2));
    if (!(target > tz + 0.2 && target < current - 0.3)) return portfolio.generate(rng, level);
    const x = div(K(MA * DA + MB * DB - target * total), DB - tz);
    if (x.v >= MB) return portfolio.generate(rng, level);
    return std({
      stem: `${name}'s portfolio holds Bond A, market value ${amt(MA)}, Macaulay duration ${dec(DA, 2)}, and Bond B, market value ${amt(MB)}, Macaulay duration ${dec(DB, 2)}, both at the same annual effective yield. To bring the portfolio's Macaulay duration down to ${dec(target, 2)}, ${name} sells part of Bond B and puts the proceeds in a ${tz}-year zero-coupon bond at that yield.\n\nCalculate the amount of Bond B sold.`,
      fmt: MONEY2,
      answer: x,
      model: { eq: (y: X) => sub(div(add(MA * DA, mul(sub(MB, y), DB), mul(y, tz)), total), target), lo: 0, hi: MB },
      modelDescription: "Market-value-weighted duration after the switch, set equal to the target (total value unchanged).",
      traps: [
        t("TRANS_IGNORED_CONDITION", div(K(MA * DA + MB * DB - target * total), DB), "zero-coupon bond's duration ignored", "Treated the proceeds as having no duration.", `The ${tz}-year zero has duration ${tz}.`),
        t("VAR_OTHER_UNKNOWN", sub(MB, x), "amount of Bond B kept", "Gave the amount of Bond B left after the sale.", "The question asks for the amount sold."),
        t("CONC_ALM_DURATION_NOT_NORMALIZED", div(K(MA * DA + MB * DB - target * total), DB - target), "proceeds left out of the portfolio", "Divided by the portfolio value without the proceeds.", "The proceeds stay in the portfolio: the total value is unchanged."),
        ...((MA * DA + MB * DB - target * total) / (DA - tz) < MA ? [t("ALLOC_SWAPPED", div(K(MA * DA + MB * DB - target * total), DA - tz), "sold from Bond A", "Solved as if Bond A were sold.", "Selling Bond B lowers the duration fastest.")] : []),
        t("ALG_DIVIDE_ERROR", div(K(MA * DA + MB * DB - target * total), tz), "divided by the zero's duration", `Divided by ${tz}.`, "Each dollar switched lowers the weighted sum by $D_B - t_z$."),
      ],
      steps: [
        step("G.portfolio-duration", "Current portfolio duration.", ["D_P", current, "current duration"], ["M_A", "M_B"]),
        step("G.portfolio-duration", "Each dollar switched lowers the weighted sum by D_B − t_z.", ["D_B - t_z", DB - tz, "reduction per dollar"], ["D_B", "t_z"], { derived: true }),
        step("A.equation-of-value", "Solve for the amount switched.", ["x", x.v, "amount of Bond B sold"], ["D_P", "target"], { rearranged: true }),
      ],
      methods: ["equation_construction", "rearrangement"],
      reasoning: "[M_A D_A + (M_B − x)D_B + x t_z] / (M_A + M_B) = target.",
      intuition: "The total value does not change; only the mix does.",
      unknown: ["$x$", "amount of Bond B sold"],
      relationships: [`$\\dfrac{M_A D_A + (M_B - x)D_B + x\\cdot ${tz}}{M_A + M_B} = ${dec(target, 2)}$`],
      valuationDate: "Time 0",
      principle: "Portfolio duration is linear in the market values, so a target duration gives a linear equation.",
      misread: "Ignoring the duration of what the proceeds are put into.",
      presentation: ["inverse", "work-backwards"],
      params: { kase, MA, MB, DA, DB, tz, target },
      route: "current duration, reduction per dollar, solve",
    });
  },
};

// ===================================================================== ALM 5: duration of a level annuity

const annuityDuration: QuestionTemplate = {
  id: "ex-alm-annuity-duration",
  family: "ex-alm-annuity-duration",
  topic: "ALM",
  levels: [1, 2],
  objective: "ALM.duration",
  secondary: ["ALM.approx_pv_change", "ANNUITIES.arithmetic"],
  reasoning: ["formula_selection", "formula_reconstruction", "arithmetic"],
  soaConcept: "Duration of a level annuity: Macaulay (Ia)ₙ/aₙ, modified, the annuity-due version, and a first-order Macaulay estimate of the change in its value.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const i = gridRate(rng, 0.03, 0.09, 0.0025);
    const n = rng.int(5, 25);
    const mac = div(ia(i, n), an(i, n));
    const kase = caseOf(rng, level, ["macaulay", "modified"] as const, ["estimate"] as const);
    if (kase === "macaulay" || kase === "modified") {
      const modified = kase === "modified";
      const ans = modified ? div(mac, 1 + i) : mac;
      const due = pick(rng, [false, true]);
      const value = due ? sub(ans, modified ? 1 / (1 + i) : 1) : ans;
      const what = modified ? "modified duration" : "Macaulay duration";
      return std({
        stem: `${name} will receive level payments at the ${due ? "beginning" : "end"} of each year for ${n} years${due ? ", the first one today" : ""}. The annual effective rate of interest is ${pct(i)}.\n\nCalculate the ${what} of these payments.`,
        fmt: YEARS3,
        answer: value,
        model: div(flows(n, (k) => mul(due ? k : k + 1, vt(i, due ? k : k + 1))), mul(modified ? 1 + i : 1, flows(n, (k) => vt(i, due ? k : k + 1)))),
        modelDescription: "Present-value-weighted average payment time (divided by 1 + i for the modified duration), term by term.",
        traps: [
          t("MODEL_UNDISCOUNTED_WEIGHTS", K(((due ? n - 1 : n + 1) / 2) / (modified ? 1 + i : 1)), "average payment date", "Averaged the payment dates without discounting.", "Weight each date by the present value of its payment."),
          modified
            ? t("FORMULA_MODIFIED_FOR_MACAULAY", sub(mac, due ? 1 : 0), "Macaulay duration given", "Gave the Macaulay duration.", "Divide by 1 + i.")
            : t("FORMULA_MODIFIED_FOR_MACAULAY", div(sub(mac, due ? 1 : 0), 1 + i), "modified duration given", "Gave the modified duration.", "The Macaulay duration is not divided by 1 + i."),
          t(due ? "TIMING_DUE_AS_IMMEDIATE" : "TIMING_IMMEDIATE_AS_DUE", due ? ans : sub(ans, modified ? 1 / (1 + i) : 1), due ? "payments taken at year ends" : "payments taken at year starts", due ? "Used the annuity-immediate duration." : "Used the annuity-due duration.", due ? "Payments start today, one year earlier." : "Payments are at the end of each year."),
          t("FORMULA_PERPETUITY_FOR_FINITE", K(((1 + i) / i - (due ? 1 : 0)) / (modified ? 1 + i : 1)), "perpetuity duration", "Used the perpetuity formula.", `The payments stop after ${n} years.`),
          t("VAR_OTHER_UNKNOWN", K((due ? n - 1 : n) / (modified ? 1 + i : 1)), "last payment date", "Used the date of the last payment.", "Only a zero-coupon payment has duration equal to its date."),
        ],
        steps: [
          step("B.increasing", "Time-weighted present values: (Ia)ₙ.", ["(Ia)_n", ia(i, n).v, "sum of t·vᵗ"], ["i"]),
          step("B.annuity-immediate", "Present value: aₙ.", ["a_n", an(i, n).v, "sum of vᵗ"], ["i"]),
          step(modified ? "G.modified" : "G.duration-special", modified ? "Ratio, divided by 1 + i." : "Ratio.", [modified ? "D_{mod}" : "D", value.v, what], ["(Ia)_n", "a_n"]),
        ],
        methods: ["substitution"],
        reasoning: `D = (Ia)ₙ/aₙ${due ? " − 1 for payments in advance" : ""}${modified ? ", then divide by 1 + i" : ""}.`,
        intuition: "Duration is the balance point of the payments on the timeline, weighted by present value.",
        unknown: [modified ? "$D_{mod}$" : "$D$", what],
        relationships: [`$D_{mac} = \\dfrac{(Ia)_{\\overline{${n}|}}}{a_{\\overline{${n}|}}}${due ? " - 1" : ""}$`],
        valuationDate: "Time 0",
        principle: "A level annuity's Macaulay duration is (Ia)ₙ/aₙ; shifting every payment one year earlier lowers it by exactly 1.",
        misread: "Averaging the payment dates without discounting.",
        presentation: ["direct"],
        params: { kase, i, n, due },
        route: modified ? "(Ia)/a, divide by 1 + i" : "(Ia)/a",
      });
    }
    const PV = gridAmount(rng, 1000, 20000, 100);
    const pay = div(PV, an(i, n));
    const delta = pick(rng, [-0.02, -0.015, -0.01, 0.01, 0.015, 0.02]);
    const i1 = Number((i + delta).toFixed(6));
    const s = delta > 0 ? -1 : 1;
    const word = delta > 0 ? "decrease" : "increase";
    const change = (est: X) => mul(sub(est, PV), s);
    const est = mul(PV, pow((1 + i) / (1 + i1), mac));
    const ans = change(est);
    return std({
      stem: `A level annuity-immediate of ${n} annual payments has present value ${amt(PV)} at an annual effective rate of ${pct(i)}.\n\nThe rate ${delta > 0 ? "rises" : "falls"} to ${pct(i1)}. Using the first-order Macaulay approximation, estimate the ${word} in the annuity's present value.`,
      fmt: MONEY2,
      answer: ans,
      model: mul(sub(mul(PV, pow(div(1 + i1, 1 + i), mul(-1, div(flows(n, (k) => mul(k + 1, vt(i, k + 1))), flows(n, (k) => vt(i, k + 1)))))), PV), s),
      modelDescription: "Duration written term by term, then the Macaulay approximation less the current value.",
      traps: [
        t("MODEL_UNDISCOUNTED_WEIGHTS", change(mul(PV, pow((1 + i) / (1 + i1), (n + 1) / 2))), "average payment date as duration", "Used (n + 1)/2 as the duration.", "Weight each date by the present value of its payment."),
        t("CHAL_WRONG_APPROXIMATION", change(mul(PV, sub(1, mul(div(mac, 1 + i), delta)))), "first-order modified approximation", "Used the modified approximation.", "The question asks for the Macaulay approximation."),
        t("CONC_ALM_APPROX_EXACT", change(mul(pay, an(i1, n))), "exact change", "Recomputed the value exactly.", "The question asks for the approximation."),
        t("VAR_TOTAL_FOR_COMPONENT", est, "new present value given", "Gave the estimated new present value.", `The question asks for the ${word}.`),
        t("VAR_OTHER_UNKNOWN", change(mul(PV, pow((1 + i) / (1 + i1), n))), "term used as duration", `Used ${n} as the duration.`, "An annuity's duration is well below its term."),
        t("FORMULA_MODIFIED_FOR_MACAULAY", mul(PV, mac, Math.abs(delta)), "Macaulay duration used as modified", "Used $PV\\,D_{mac}\\,|\\Delta i|$.", "Use a power of $(1+i_0)/(1+i_1)$."),
      ],
      steps: [
        step("B.increasing", "(Ia)ₙ and aₙ at the current rate.", ["(Ia)_n", ia(i, n).v, "sum of t·vᵗ"], ["i"]),
        step("G.duration-special", "Macaulay duration.", ["D", mac.v, "Macaulay duration"], ["(Ia)_n", "a_n"]),
        step("G.approx-macaulay", "Scale the value by the ratio raised to D and take the difference.", ["\\Delta PV", ans.v, `estimated ${word}`], ["D", "i_1"]),
      ],
      methods: ["substitution"],
      reasoning: "D = (Ia)ₙ/aₙ; ΔPV ≈ PV₀[(1 + i₀)/(1 + i₁)]^D − PV₀.",
      intuition: "Treat the annuity as one payment at its duration.",
      unknown: ["$\\Delta PV$", `estimated ${word}`],
      relationships: [`$PV_1 \\approx PV_0\\left(\\dfrac{1+i_0}{1+i_1}\\right)^{(Ia)_{\\overline{${n}|}}/a_{\\overline{${n}|}}}$`],
      valuationDate: "Time 0",
      principle: "The first-order Macaulay approximation uses the Macaulay duration as an exponent.",
      misread: "Using the average payment date as the duration.",
      presentation: ["combined-topics", "valuation-date"],
      params: { kase, i, n, PV, delta },
      route: "(Ia)/a, Macaulay approximation",
    });
  },
};

export const EXAM_ALM_TEMPLATES: QuestionTemplate[] = [fundReturns, reinvestYield, approximations, portfolio, annuityDuration];
