/**
 * Exam-shaped multi-case templates — time value of money and annuities.
 *
 * Added for the real-exam ("mixed") blueprint: scenario types that SOA-style
 * papers use and the bank lacked — accumulation functions that are not
 * exponential, payments that change level in blocks, increasing-then-level
 * and "pyramid" streams, payments every k years, rate regimes inside one
 * annuity, arithmetic perpetuities and equivalent streams. Every template
 * serves level 1 (a direct question) and level 2 (an inverse or multi-date
 * question about the same situation), and each level has several cases, so a
 * template that returns in a later mock asks for different steps.
 */
import type { AnswerFormat, Difficulty, QuestionDraft, QuestionTemplate } from "../types";
import type { MisconceptionId } from "../misconceptions";
import type { Rng } from "../random";
import { MONEY2, amt, dec, gridAmount, gridRate, pc, step } from "./kit";
import { K, X, add, adue, an, at, da, div, ia, mul, nameOf, pick, pow, sn, std, sub, sum, vt, type Eq, type Trap } from "./elite-kit";

const PCT3: AnswerFormat = { kind: "percent", decimals: 3 };
const pct = (x: number) => pc(x, 3);
const t = (id: MisconceptionId, value: X | Eq, label: string, method: string, feedback: string): Trap => ({ id, value, label, method, feedback });
/** Sum of term(k) for k = 0 … n − 1. */
const flows = (n: number, term: (k: number) => X): X => sum(Array.from({ length: n }, (_, k) => term(k)));
/** Level-1 slots draw a direct case; level-2 slots an inverse or multi-date case about the same situation. */
const caseOf = <T extends string>(rng: Rng, level: Difficulty, direct: readonly T[], harder: readonly T[]): T => pick(rng, level === 1 ? direct : harder);
/** "a" or "an" before a number written in digits. */
const article = (n: number) => (n === 11 || n === 18 || String(n).startsWith("8") ? "an" : "a");

// ===================================================================== TVM: a non-exponential accumulation function

const accumFunction: QuestionTemplate = {
  id: "ex-tvm-accum-function",
  family: "ex-tvm-accum-function",
  topic: "TVM",
  levels: [1, 2],
  objective: "TVM.accumulation_discount",
  secondary: ["TVM.discount_rates", "TVM.present_future_value"],
  reasoning: ["formula_selection", "translation", "valuation_dates"],
  soaConcept: "A quadratic accumulation function: the effective rate of interest or discount in one year, and an amount moved between two dates with a(t₂)/a(t₁).",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const kase = caseOf(rng, level, ["rate", "discount"] as const, ["move", "solve-k"] as const);
    if (kase === "rate" || kase === "discount") {
      const k = gridRate(rng, 0.002, 0.012, 0.0005);
      const A = (s: number) => add(1, mul(k, s * s));
      const n = rng.int(3, 12);
      const interest = div(sub(A(n), A(n - 1)), A(n - 1));
      const discount = div(sub(A(n), A(n - 1)), A(n));
      const rate = kase === "rate";
      const ans = rate ? interest : discount;
      const what = rate ? "effective rate of interest" : "effective rate of discount";
      const yearRate = (m: number) => (rate ? div(sub(A(m), A(m - 1)), A(m - 1)) : div(sub(A(m), A(m - 1)), A(m)));
      return std({
        stem: `The accumulation function for ${name}'s account is $a(t) = 1 + ${dec(k, 4)}t^2$, where $t$ is measured in years.\n\nCalculate the ${what} for year ${n}, that is, from time ${n - 1} to time ${n}.`,
        fmt: PCT3,
        answer: ans,
        model: rate ? sub(div(A(n), A(n - 1)), 1) : sub(1, div(A(n - 1), A(n))),
        modelDescription: rate ? "Growth factor over the year, minus one." : "One minus the discount factor over the year.",
        traps: [
          rate
            ? t("RATE_DISCOUNT_AS_INTEREST", discount, "discount rate given", "Divided the year's interest by the value at the end of the year.", "The rate of interest divides by the value at the start of the year.")
            : t("TRANS_INVERTED_RELATION", interest, "interest rate given", "Divided the year's interest by the value at the start of the year.", "The rate of discount divides by the value at the end of the year."),
          t("TIMING_EXTRA_PERIOD", yearRate(n + 1), "rate for the following year", `Used the year from ${n} to ${n + 1}.`, `Year ${n} runs from time ${n - 1} to time ${n}.`),
          t("TIMING_MISSING_PERIOD", yearRate(n - 1), "rate for the previous year", `Used the year from ${n - 2} to ${n - 1}.`, `Year ${n} runs from time ${n - 1} to time ${n}.`),
          t("CONC_TVM_AVERAGE_RATE", rate ? sub(pow(A(n), 1 / n), 1) : sub(1, pow(A(n), -1 / n)), "average annual rate since time 0", `Took the ${n}th root of $a(${n})$.`, "The rate in one year uses only that year's growth."),
          t("CONC_TVM_DERIVATIVE_AS_FORCE", div(mul(2 * k, n), A(n)), "force of interest at the end of the year", `Computed $a'(${n})/a(${n})$.`, "That is the force of interest at one instant, not an effective rate over a year."),
          t("VAR_OTHER_UNKNOWN", sub(A(n), A(n - 1)), "interest per unit invested at time 0", "Used the change in $a(t)$ without dividing.", "Divide the year's interest by the value it was earned on."),
        ],
        steps: [
          step("A.accumulation", "Values of the accumulation function at the ends of the year.", [`a(${n})`, A(n).v, `accumulation factor at time ${n}`], ["a(t)"]),
          step(rate ? "A.effective-interest" : "A.effective-discount", `Interest in the year over the value at its ${rate ? "start" : "end"}.`, [rate ? "i_n" : "d_n", ans.v, what], [`a(${n - 1})`, `a(${n})`]),
        ],
        methods: ["substitution"],
        reasoning: rate ? "i_n = [a(n) − a(n − 1)] / a(n − 1)." : "d_n = [a(n) − a(n − 1)] / a(n).",
        intuition: "With a non-exponential a(t) the yearly rate changes from year to year, so it must be read off the two ends of the year asked about.",
        unknown: [rate ? "$i_n$" : "$d_n$", what],
        relationships: [rate ? "$i_n = \\dfrac{a(n) - a(n-1)}{a(n-1)}$" : "$d_n = \\dfrac{a(n) - a(n-1)}{a(n)}$"],
        valuationDate: `Times ${n - 1} and ${n}`,
        principle: "An effective rate is interest over a period divided by the value at the start (interest) or the end (discount) of that period.",
        misread: "Using a different year, or the average rate since time 0.",
        presentation: ["direct"],
        params: { kase, k, n },
        route: rate ? "a(n), a(n−1), ratio" : "a(n), a(n−1), discount ratio",
      });
    }
    if (kase === "move") {
      const k = gridRate(rng, 0.002, 0.012, 0.0005);
      const A = (s: number) => add(1, mul(k, s * s));
      const P = gridAmount(rng, 1000, 9000, 100);
      const Q = gridAmount(rng, 1000, 9000, 100);
      const s1 = rng.int(1, 4);
      const s2 = s1 + rng.int(2, 5);
      const T = s2 + rng.int(2, 6);
      const ans = add(mul(P, div(A(T), A(s1))), mul(Q, div(A(T), A(s2))));
      const avgRate = sub(pow(A(T), 1 / T), 1);
      return std({
        stem: `Money accumulates according to $a(t) = 1 + ${dec(k, 4)}t^2$, where $t$ is in years. ${name} deposits ${amt(P)} at time ${s1} and ${amt(Q)} at time ${s2}.\n\nCalculate the value of ${name}'s account at time ${T}.`,
        fmt: MONEY2,
        answer: ans,
        model: mul(add(div(P, A(s1)), div(Q, A(s2))), A(T)),
        modelDescription: "Both deposits taken back to time 0 with 1/a(s), then carried to time T with a(T).",
        traps: [
          t("CONC_TVM_CLOCK_RESTART", add(mul(P, A(T - s1)), mul(Q, A(T - s2))), "clock restarted at each deposit", `Used $a(${T - s1})$ and $a(${T - s2})$.`, "The accumulation function is tied to calendar time: a deposit at time s grows by a(T)/a(s)."),
          t("TIMING_VALUATION_DATE", mul(P + Q, A(T)), "both deposits grown from time 0", `Multiplied both deposits by $a(${T})$.`, "Each deposit only earns from its own date."),
          t("SEQ_UNDISCOUNTED_SUM", K(P + Q), "deposits added", "Added the deposits.", "Each deposit earns interest to the valuation date."),
          t("CONC_TVM_ONLY_EXPONENTIAL", add(mul(P, pow(add(1, avgRate), T - s1)), mul(Q, pow(add(1, avgRate), T - s2))), "average rate compounded", "Turned $a(t)$ into one compound rate.", "Growth here is not exponential; use the function itself."),
          t("FORMULA_AV_FOR_PV", add(div(P, A(s1)), div(Q, A(s2))), "value at time 0", "Gave the value at time 0.", `The question asks for the value at time ${T}.`),
        ],
        steps: [
          step("A.accumulation", "Accumulation factors at the deposit dates and the valuation date.", [`a(${T})`, A(T).v, `accumulation factor at time ${T}`], ["a(t)"]),
          step("A.equation-of-value", "First deposit carried forward by a(T)/a(s₁).", ["V_1", P * (A(T).v / A(s1).v), "first deposit at the valuation date"], [`a(${s1})`], { valuationDate: `Time ${T}` }),
          step("A.equation-of-value", "Add the second deposit carried forward by a(T)/a(s₂).", ["V", ans.v, "account value"], ["V_1", `a(${s2})`]),
        ],
        methods: ["valuation_dates"],
        reasoning: "A deposit at time s is worth deposit × a(T)/a(s) at time T.",
        intuition: "a(t) is a calendar: it says how much 1 invested at time 0 has grown to, so a deposit made later grows by the ratio of two values.",
        unknown: ["$V$", `value at time ${T}`],
        relationships: [`$V = P\\,\\dfrac{a(${T})}{a(${s1})} + Q\\,\\dfrac{a(${T})}{a(${s2})}$`],
        valuationDate: `Time ${T}`,
        principle: "Under any accumulation function, value moves from time s to time T by the factor a(T)/a(s).",
        misread: "Restarting the clock at each deposit.",
        presentation: ["valuation-date", "mixed-timing"],
        params: { kase, k, P, Q, s1, s2, T },
        route: "ratio of accumulation factors, two deposits",
      });
    }
    // solve-k: the coefficient from one stated growth, then a later deposit moved between two dates.
    const kTrue = gridRate(rng, 0.002, 0.012, 0.0005);
    const P = gridAmount(rng, 1000, 5000, 100);
    const T1 = rng.int(4, 10);
    const Q = Math.round(P * (1 + kTrue * T1 * T1) * 100) / 100;
    const R = gridAmount(rng, 1000, 9000, 100);
    const s = rng.int(2, 6);
    const T2 = s + rng.int(3, 8);
    const kx = div(sub(div(Q, P), 1), T1 * T1);
    const A = (u: number) => add(1, mul(kx, u * u));
    const ans = mul(R, div(A(T2), A(s)));
    const kWrong = div(sub(div(Q, P), 1), T1);
    const Aw = (u: number) => add(1, mul(kWrong, u * u));
    const r = sub(pow(div(Q, P), 1 / T1), 1);
    return std({
      stem: `A fund's accumulation function has the form $a(t) = 1 + kt^2$, with $t$ in years. A deposit of ${amt(P)} made at time 0 is worth ${amt(Q)} at time ${T1}.\n\n${name} deposits ${amt(R)} in the same fund at time ${s}. Calculate the value of ${name}'s deposit at time ${T2}.`,
      fmt: MONEY2,
      answer: ans,
      model: mul(R, div(add(P, mul(Q - P, (T2 / T1) ** 2)), add(P, mul(Q - P, (s / T1) ** 2)))),
      modelDescription: "P·a(t) = P + (Q − P)(t/T₁)², so the ratio of values at T₂ and s needs no separate k.",
      traps: [
        t("CONC_TVM_CLOCK_RESTART", mul(R, A(T2 - s)), "clock restarted at the deposit", `Used $a(${T2 - s})$.`, `Grow from time ${s} to time ${T2}: multiply by a(${T2})/a(${s}).`),
        t("TIMING_VALUATION_DATE", mul(R, A(T2)), "grown from time 0", `Multiplied by $a(${T2})$ only.`, `The deposit is made at time ${s}, so divide by a(${s}).`),
        t("CONC_TVM_ONLY_EXPONENTIAL", mul(R, pow(add(1, r), T2 - s)), "compound rate from the first fact", "Turned the stated growth into a constant annual rate.", "The fund grows like 1 + kt², not exponentially."),
        t("ALG_ROOT_ERROR", mul(R, div(Aw(T2), Aw(s))), "k found without squaring the time", `Divided by ${T1} instead of ${T1 * T1} to find $k$.`, `$a(${T1}) = 1 + k\\cdot ${T1}^2$.`),
        t("SEQ_UNDISCOUNTED_SUM", mul(R, div(Q, P)), "the first fund's growth reused", `Multiplied by ${amt(Q)}/${amt(P)}.`, "That growth belongs to a different interval of time."),
      ],
      steps: [
        step("A.accumulation", "The stated growth fixes k.", ["k", kx.v, "coefficient of the accumulation function"], ["P", "Q"], { derived: true }),
        step("A.accumulation", "Accumulation factors at the deposit date and the valuation date.", [`a(${T2})`, A(T2).v, `accumulation factor at time ${T2}`], ["k"]),
        step("A.equation-of-value", "Move the deposit by a(T₂)/a(s).", ["V", ans.v, "value of the deposit"], [`a(${s})`, `a(${T2})`], { valuationDate: `Time ${T2}` }),
      ],
      methods: ["work_backwards", "valuation_dates"],
      reasoning: "Find k from 1 + kT₁² = Q/P, then multiply the deposit by a(T₂)/a(s).",
      intuition: "First calibrate the function, then use it as a calendar between two dates.",
      unknown: ["$V$", `value at time ${T2}`],
      relationships: [`$1 + k\\cdot ${T1}^2 = ${dec(Q / P, 6)}$`, `$V = R\\,\\dfrac{a(${T2})}{a(${s})}$`],
      valuationDate: `Time ${T2}`,
      principle: "A deposit at time s grows to deposit × a(T)/a(s) at time T.",
      misread: "Treating the later deposit as if it started the clock.",
      presentation: ["work-backwards", "valuation-date"],
      params: { kase, P, Q, T1, R, s, T2 },
      route: "solve k, ratio of accumulation factors",
    });
  },
};

// ===================================================================== ANNUITIES 1: payments that change level in blocks

const blocks: QuestionTemplate = {
  id: "ex-ann-blocks",
  family: "ex-ann-blocks",
  topic: "ANNUITIES",
  levels: [1, 2],
  objective: "ANNUITIES.non_level",
  secondary: ["ANNUITIES.level_payment", "ANNUITIES.streams"],
  reasoning: ["cashflow_modelling", "valuation_dates", "formula_selection"],
  soaConcept: "A stream that pays one level amount for some years and another for the following years: valued as an annuity plus a deferred annuity, accumulated, or solved for the payment.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const i = gridRate(rng, 0.03, 0.08, 0.0025);
    const n1 = rng.int(4, 10);
    const n2 = rng.int(4, 10);
    const n = n1 + n2;
    const kase = caseOf(rng, level, ["pv", "av"] as const, ["solve"] as const);
    if (kase === "pv" || kase === "av") {
      const Xp = gridAmount(rng, 500, 3000, 50);
      const Y = gridAmount(rng, 500, 5000, 50);
      if (Y === Xp) return blocks.generate(rng, level);
      const pv = add(mul(Xp, an(i, n1)), mul(Y, vt(i, n1), an(i, n2)));
      const avg = (n1 * Xp + n2 * Y) / n;
      if (kase === "pv") {
        return std({
          stem: `${name} will receive ${amt(Xp)} at the end of each year for ${n1} years, followed by ${amt(Y)} at the end of each year for the next ${n2} years. The annual effective rate of interest is ${pct(i)}.\n\nCalculate the present value of these payments.`,
          fmt: MONEY2,
          answer: pv,
          model: add(flows(n1, (k) => mul(Xp, vt(i, k + 1))), flows(n2, (k) => mul(Y, vt(i, n1 + k + 1)))),
          modelDescription: "Every payment discounted from its own date.",
          traps: [
            t("TIMING_IGNORED_DEFERRAL", add(mul(Xp, an(i, n1)), mul(Y, an(i, n2))), "second block not deferred", "Valued the second block as if it started now.", `The second block starts after year ${n1}: multiply by $v^{${n1}}$.`),
            t("TIMING_DEFERRAL_OFF_BY_ONE", add(mul(Xp, an(i, n1)), mul(Y, vt(i, n1 - 1), an(i, n2))), "deferred one year too few", `Discounted the second block by $v^{${n1 - 1}}$.`, `Its first payment is at time ${n1 + 1}, so its annuity value sits at time ${n1}.`),
            t("SEQ_UNDISCOUNTED_SUM", K(n1 * Xp + n2 * Y), "payments added", "Added the payments.", "Discount each payment."),
            t("TIMING_IMMEDIATE_AS_DUE", mul(pv, 1 + i), "annuity-due", "Valued the payments at the start of each year.", "Payments are at the end of each year."),
            t("MODEL_LEVEL_FOR_VARYING", mul(avg, an(i, n)), "average payment for all years", "Used the average payment as a level annuity.", "Averaging ignores that the larger payments come at a different time."),
          ],
          steps: [
            step("B.annuity-immediate", "First block.", ["V_1", Xp * an(i, n1).v, "value of the first block"], ["X", "i"]),
            step("B.deferred", "Second block, deferred.", ["V_2", Y * vt(i, n1).v * an(i, n2).v, "value of the second block"], ["Y", "i"]),
            step("B.grouping", "Add the blocks.", ["PV", pv.v, "present value"], ["V_1", "V_2"]),
          ],
          methods: ["decomposition"],
          reasoning: "PV = X a(n₁) + Y v^{n₁} a(n₂).",
          intuition: "Each block is a level annuity; the second one just starts later.",
          unknown: ["$PV$", "present value"],
          relationships: [`$PV = X\\,a_{\\overline{${n1}|}} + Y\\,v^{${n1}}a_{\\overline{${n2}|}}$`],
          valuationDate: "Time 0",
          principle: "Split a stream into level blocks and discount each block from where its annuity value sits.",
          misread: "Forgetting to defer the second block.",
          presentation: ["deferred", "direct"],
          params: { kase, i, n1, n2, X: Xp, Y },
          route: "two blocks, deferral, add",
        });
      }
      const av = add(mul(Xp, sn(i, n1), at(i, n2)), mul(Y, sn(i, n2)));
      return std({
        stem: `${name} deposits ${amt(Xp)} at the end of each year for ${n1} years and then ${amt(Y)} at the end of each year for the next ${n2} years into a fund earning an annual effective rate of ${pct(i)}.\n\nCalculate the amount in the fund immediately after the last deposit.`,
        fmt: MONEY2,
        answer: av,
        model: add(flows(n1, (k) => mul(Xp, at(i, n - k - 1))), flows(n2, (k) => mul(Y, at(i, n2 - k - 1)))),
        modelDescription: "Every deposit accumulated from its own date to the last deposit date.",
        traps: [
          t("TIMING_IGNORED_DEFERRAL", add(mul(Xp, sn(i, n1)), mul(Y, sn(i, n2))), "first block not carried forward", `Left the first block's value at time ${n1}.`, `Accumulate it ${n2} more years.`),
          t("TIMING_EXTRA_PERIOD", add(mul(Xp, sn(i, n1), at(i, n2 + 1)), mul(Y, sn(i, n2))), "first block carried one year too far", `Accumulated the first block ${n2 + 1} years.`, `It travels from time ${n1} to time ${n}.`),
          t("SEQ_UNDISCOUNTED_SUM", K(n1 * Xp + n2 * Y), "deposits added", "Added the deposits.", "Deposits earn interest."),
          t("TIMING_IMMEDIATE_AS_DUE", mul(av, 1 + i), "annuity-due", "Accumulated as deposits at the start of each year.", "Deposits are at the end of each year."),
          t("FORMULA_AV_FOR_PV", pv, "present value", "Gave the value at time 0.", "The question asks for the value after the last deposit."),
          t("MODEL_LEVEL_FOR_VARYING", mul(avg, sn(i, n)), "average deposit for all years", "Used the average deposit as a level annuity.", "The larger deposits are made at a different time."),
        ],
        steps: [
          step("B.annuity-immediate-av", "First block at its last deposit.", ["S_1", Xp * sn(i, n1).v, `first block at time ${n1}`], ["X", "i"]),
          step("A.accumulation", "Carry it to the end.", ["S_1'", Xp * sn(i, n1).v * at(i, n2).v, `first block at time ${n}`], ["S_1"], { valuationDate: `Time ${n}` }),
          step("B.grouping", "Add the second block's accumulated value.", ["AV", av.v, "fund value"], ["S_1'", "Y"]),
        ],
        methods: ["decomposition", "valuation_dates"],
        reasoning: "AV = X s(n₁)(1 + i)^{n₂} + Y s(n₂).",
        intuition: "The first block's money keeps earning while the second block is paid in.",
        unknown: ["$AV$", "fund value after the last deposit"],
        relationships: [`$AV = X\\,s_{\\overline{${n1}|}}(1+i)^{${n2}} + Y\\,s_{\\overline{${n2}|}}$`],
        valuationDate: `Time ${n}`,
        principle: "An accumulated annuity value sits at the last payment; move it from there.",
        misread: "Leaving the first block at its own last deposit date.",
        presentation: ["valuation-date", "direct"],
        params: { kase, i, n1, n2, X: Xp, Y },
        route: "block accumulation, carry forward, add",
      });
    }
    const m = pick(rng, [0.5, 1.5, 2, 3]);
    const V = gridAmount(rng, 20000, 150000, 1000);
    const factor = add(an(i, n1), mul(m, vt(i, n1), an(i, n2)));
    const Xs = div(V, factor);
    const later = m === 0.5 ? "half" : m === 1.5 ? "one and a half times" : m === 2 ? "twice" : "three times";
    return std({
      stem: `${article(n) === "an" ? "An" : "A"} ${n}-year annuity-immediate pays $X$ at the end of each year for the first ${n1} years and ${later} that amount at the end of each year for the remaining ${n2} years. Its present value at an annual effective rate of ${pct(i)} is ${amt(V)}.\n\nCalculate $X$.`,
      fmt: MONEY2,
      answer: Xs,
      model: { eq: (x: X) => sub(add(flows(n1, (k) => mul(x, vt(i, k + 1))), flows(n2, (k) => mul(m, x, vt(i, n1 + k + 1)))), V), lo: 1, hi: V },
      modelDescription: "Every payment, written in terms of X, discounted from its own date; total equals the price.",
      traps: [
        t("TIMING_IGNORED_DEFERRAL", div(V, add(an(i, n1), mul(m, an(i, n2)))), "second block not deferred", "Valued the second block from time 0.", `Defer it by ${n1} years.`),
        t("TIMING_DEFERRAL_OFF_BY_ONE", div(V, add(an(i, n1), mul(m, vt(i, n1 - 1), an(i, n2)))), "deferred one year too few", `Used $v^{${n1 - 1}}$.`, `The second block's annuity value sits at time ${n1}.`),
        t("SEQ_UNDISCOUNTED_SUM", K(V / (n1 + m * n2)), "price divided by total units", "Divided the price by the undiscounted number of units.", "Discount each payment."),
        t("MODEL_LEVEL_FOR_VARYING", div(V, mul(an(i, n), (n1 + m * n2) / n)), "average multiple as a level annuity", "Used the average multiple of $X$ over all years.", "Timing matters: value each block separately."),
        t("TIMING_IMMEDIATE_AS_DUE", div(V, mul(factor, 1 + i)), "annuity-due", "Valued payments at the start of each year.", "Payments are at the end of each year."),
      ],
      steps: [
        step("B.annuity-immediate", "First block per unit of X.", ["a_1", an(i, n1).v, "first-block factor"], ["i"]),
        step("B.deferred", "Second block per unit of X, deferred.", ["a_2", m * vt(i, n1).v * an(i, n2).v, "second-block factor"], ["i"]),
        step("B.grouping", "Total value per unit of X.", ["F", factor.v, "value per unit of X"], ["a_1", "a_2"]),
        step("A.equation-of-value", "Divide the price by it.", ["X", Xs.v, "first-block payment"], ["F", "V"], { rearranged: true }),
      ],
      methods: ["decomposition", "rearrangement"],
      reasoning: "V = X[a(n₁) + m v^{n₁} a(n₂)], so X = V / [a(n₁) + m v^{n₁} a(n₂)].",
      intuition: "Value one unit of X across both blocks, then scale to the price.",
      unknown: ["$X$", "payment in the first block"],
      relationships: [`$V = X\\left(a_{\\overline{${n1}|}} + ${m}\\,v^{${n1}}a_{\\overline{${n2}|}}\\right)$`],
      valuationDate: "Time 0",
      principle: "An unknown payment factors out of an equation of value.",
      misread: "Valuing the later block from time 0.",
      presentation: ["inverse", "deferred"],
      params: { kase, i, n1, n2, m, V },
      route: "unit factor per block, add, divide",
    });
  },
};

// ===================================================================== ANNUITIES 2: increasing, then level

const increasingLevel: QuestionTemplate = {
  id: "ex-ann-increasing-level",
  family: "ex-ann-increasing-level",
  topic: "ANNUITIES",
  levels: [1, 2],
  objective: "ANNUITIES.arithmetic",
  secondary: ["ANNUITIES.perpetuities", "ANNUITIES.streams"],
  reasoning: ["cashflow_modelling", "formula_selection", "valuation_dates"],
  soaConcept: "Payments that increase by a fixed amount for n years and then stay level (for a further term or forever): an increasing annuity plus a deferred level annuity or perpetuity.",
  generate(rng, level): QuestionDraft {
    const i = gridRate(rng, 0.03, 0.08, 0.0025);
    const n = rng.int(5, 12);
    const kase = caseOf(rng, level, ["perpetual", "finite"] as const, ["solve"] as const);
    if (kase === "perpetual" || kase === "finite") {
      const P = gridAmount(rng, 100, 1000, 25);
      const m = rng.int(5, 15);
      const perpetual = kase === "perpetual";
      const tail = (d: number, h = n) => mul(h * P, vt(i, d), perpetual ? div(1, i) : an(i, m));
      const pv = add(mul(P, ia(i, n)), tail(n));
      const tailWords = perpetual ? "and continue at that level forever" : `and continue at that level for a further ${m} years`;
      return std({
        stem: `A contract pays ${amt(P)} at the end of year 1, ${amt(2 * P)} at the end of year 2, increasing by ${amt(P)} each year until the payment at the end of year ${n} is ${amt(n * P)}. Payments then stay at ${amt(n * P)} per year ${tailWords}.\n\nAt an annual effective rate of ${pct(i)}, calculate the present value of the contract.`,
        fmt: MONEY2,
        answer: pv,
        model: perpetual ? div(mul(P, adue(i, n)), i) : add(flows(n, (k) => mul(P * (k + 1), vt(i, k + 1))), flows(m, (k) => mul(n * P, vt(i, n + k + 1)))),
        modelDescription: perpetual ? "Identity: P(Ia)ₙ + nP vⁿ/i = P äₙ / i." : "Every payment discounted from its own date.",
        traps: [
          t("TIMING_IGNORED_DEFERRAL", add(mul(P, ia(i, n)), mul(n * P, perpetual ? div(1, i) : an(i, m))), "level part not deferred", "Valued the level part from time 0.", `The level payments start at time ${n + 1}.`),
          t("TIMING_DEFERRAL_OFF_BY_ONE", add(mul(P, ia(i, n)), tail(n + 1)), "level part deferred one year too many", `Discounted the level part by $v^{${n + 1}}$.`, `Its annuity value sits at time ${n}.`),
          t("SEQ_TERM_COUNT", add(mul(P, ia(i, n)), tail(n, n + 1)), "level payment one step too high", `Took the level payment as ${amt((n + 1) * P)}.`, `Payments stop increasing at ${amt(n * P)}.`),
          t("CONC_DOUBLE_COUNTED", mul(P, ia(i, n)), "level part left out", "Valued only the increasing part.", "The level payments are part of the contract."),
          perpetual
            ? t("FORMULA_PERPETUITY_FOR_FINITE", mul(P, add(div(1, i), div(1, mul(i, i)))), "increasing for ever", "Used an increasing perpetuity.", `The increases stop after year ${n}.`)
            : t("TIMING_IMMEDIATE_AS_DUE", mul(pv, 1 + i), "annuity-due", "Valued payments at the start of each year.", "Payments are at the end of each year."),
          t("FORMULA_DECREASING_FOR_INCREASING", add(mul(P, da(i, n)), tail(n)), "decreasing annuity used", "Used $(Da)$ for the first part.", "The payments increase: use $(Ia)$."),
        ],
        steps: [
          step("B.increasing", "Increasing part.", ["V_1", P * ia(i, n).v, "increasing part"], ["P", "i"]),
          step(perpetual ? "B.perpetuity" : "B.annuity-immediate", "Level part at time n.", ["L_n", n * P * (perpetual ? 1 / i : an(i, m).v), `level part at time ${n}`], ["nP", "i"]),
          step("B.deferred", "Discount the level part and add.", ["PV", pv.v, "present value"], ["V_1", "L_n"], { valuationDate: "Time 0" }),
        ],
        methods: ["decomposition", "valuation_dates"],
        reasoning: perpetual ? "PV = P(Ia)ₙ + nP vⁿ / i (which equals P äₙ / i)." : "PV = P(Ia)ₙ + nP vⁿ aₘ.",
        intuition: "Split the stream where its shape changes.",
        unknown: ["$PV$", "present value"],
        relationships: [perpetual ? `$PV = P(Ia)_{\\overline{${n}|}} + ${n}P\\,\\dfrac{v^{${n}}}{i}$` : `$PV = P(Ia)_{\\overline{${n}|}} + ${n}P\\,v^{${n}}a_{\\overline{${m}|}}$`],
        valuationDate: "Time 0",
        principle: "Value a non-level stream in pieces, each from the date its factor leaves it.",
        misread: "Starting the level payments one step too high, or not deferring them.",
        presentation: ["deferred", "direct"],
        params: { kase, i, n, P, m: perpetual ? 0 : m },
        route: perpetual ? "increasing annuity, deferred perpetuity" : "increasing annuity, deferred level annuity",
      });
    }
    const V = gridAmount(rng, 20000, 200000, 1000);
    const Pans = div(mul(V, i), adue(i, n));
    return std({
      stem: `A perpetuity pays $P$ at the end of year 1, $2P$ at the end of year 2, and so on, increasing by $P$ each year until year ${n}; from then on every payment is $${n}P$. At an annual effective rate of ${pct(i)} the perpetuity costs ${amt(V)}.\n\nCalculate $P$.`,
      fmt: MONEY2,
      answer: Pans,
      model: { eq: (x: X) => sub(add(mul(x, ia(i, n)), mul(n, x, vt(i, n), div(1, i))), V), lo: 1, hi: V },
      modelDescription: "Increasing annuity plus deferred level perpetuity, in terms of P, equal to the price.",
      traps: [
        t("CONC_DOUBLE_COUNTED", div(V, ia(i, n)), "level part left out", "Divided by $(Ia)$ only.", "The level perpetuity is part of the price."),
        t("TIMING_IGNORED_DEFERRAL", div(V, add(ia(i, n), n / i)), "perpetuity not deferred", "Valued the level perpetuity from time 0.", `It starts after year ${n}.`),
        t("FORMULA_PERPETUITY_FOR_FINITE", div(V, add(div(1, i), div(1, mul(i, i)))), "increasing for ever", "Used an increasing perpetuity.", `Increases stop after year ${n}.`),
        t("SEQ_TERM_COUNT", div(V, add(ia(i, n), mul(n + 1, vt(i, n), div(1, i)))), "level payment one step too high", `Used $${n + 1}P$ for the level payments.`, `They stay at $${n}P$.`),
        t("TIMING_DEFERRAL_OFF_BY_ONE", div(V, add(ia(i, n), mul(n, vt(i, n + 1), div(1, i)))), "deferred one year too many", `Discounted the perpetuity by $v^{${n + 1}}$.`, `Its value sits at time ${n}.`),
      ],
      steps: [
        step("B.increasing", "Increasing part per unit of P.", ["(Ia)_n", ia(i, n).v, "increasing factor"], ["i"]),
        step("B.perpetuity", "Level perpetuity per unit of P, deferred.", ["L", n * vt(i, n).v / i, "deferred perpetuity factor"], ["i"]),
        step("A.equation-of-value", "Divide the price by the total factor.", ["P", Pans.v, "first payment"], ["V"], { rearranged: true }),
      ],
      methods: ["decomposition", "rearrangement"],
      reasoning: "V = P[(Ia)ₙ + n vⁿ / i] = P äₙ / i.",
      intuition: "Every payment is a multiple of P, so P factors out of the price.",
      unknown: ["$P$", "first payment"],
      relationships: [`$V = P\\left[(Ia)_{\\overline{${n}|}} + ${n}\\,\\dfrac{v^{${n}}}{i}\\right]$`],
      valuationDate: "Time 0",
      principle: "P(Ia)ₙ + nP vⁿ/i simplifies to P äₙ / i.",
      misread: "Leaving out the level perpetuity.",
      presentation: ["inverse", "deferred"],
      params: { kase, i, n, V },
      route: "unit factors, identity, divide",
    });
  },
};

// ===================================================================== ANNUITIES 3: pyramid (up, then down)

const pyramid: QuestionTemplate = {
  id: "ex-ann-pyramid",
  family: "ex-ann-pyramid",
  topic: "ANNUITIES",
  levels: [2],
  objective: "ANNUITIES.arithmetic",
  secondary: ["ANNUITIES.non_level", "ANNUITIES.streams"],
  reasoning: ["cashflow_modelling", "formula_selection", "algebra"],
  soaConcept: "Payments that rise by a fixed amount to a peak and fall back by the same amount: an increasing annuity plus a deferred decreasing annuity, or aₙ·äₙ.",
  generate(rng): QuestionDraft {
    const name = nameOf(rng);
    const i = gridRate(rng, 0.03, 0.08, 0.0025);
    const n = rng.int(4, 9);
    const len = 2 * n - 1;
    const explicit = (x: X | number) => flows(len, (k) => mul(x, k + 1 <= n ? k + 1 : len - k, vt(i, k + 1)));
    const kase = pick(rng, ["pv", "solve", "peak"] as const);
    const shape = (first: string, second: string, big: string) =>
      `${first} at the end of year 1, ${second} at the end of year 2, and so on, rising by the same amount each year to ${big} at the end of year ${n}, then falling by the same amount each year to a last payment of ${first} at the end of year ${len}`;
    if (kase === "pv" || kase === "peak") {
      const P = gridAmount(rng, 100, 1000, 25);
      const pv = mul(P, an(i, n), adue(i, n));
      const peak = kase === "peak";
      const ans = peak ? mul(pv, at(i, n)) : pv;
      return std({
        stem: `${name} will receive ${shape(amt(P), amt(2 * P), amt(n * P))}.\n\nAt an annual effective rate of ${pct(i)}, calculate the value of all ${len} payments ${peak ? `at time ${n}, the date of the largest payment` : "at time 0"}.`,
        fmt: MONEY2,
        answer: ans,
        model: peak ? mul(explicit(P), at(i, n)) : explicit(P),
        modelDescription: "Every payment discounted from its own date (then moved to the valuation date).",
        traps: [
          t("SEQ_TERM_COUNT", peak ? mul(add(mul(P, ia(i, n)), mul(P, vt(i, n), da(i, n))), at(i, n)) : add(mul(P, ia(i, n)), mul(P, vt(i, n), da(i, n))), "peak paid twice", `Used $(Da)_{\\overline{${n}|}}$ for the falling part.`, `The falling part has ${n - 1} payments, starting below the peak.`),
          t("TIMING_IGNORED_DEFERRAL", peak ? mul(add(mul(P, ia(i, n)), mul(P, da(i, n - 1))), at(i, n)) : add(mul(P, ia(i, n)), mul(P, da(i, n - 1))), "falling part not deferred", "Valued the falling part from time 0.", `It starts at time ${n + 1}.`),
          t("SEQ_UNDISCOUNTED_SUM", K(P * n * n), "payments added", "Added the payments.", "Discount each payment."),
          t("MODEL_LEVEL_FOR_VARYING", peak ? mul((P * n * n) / len, an(i, len), at(i, n)) : mul((P * n * n) / len, an(i, len)), "average payment as a level annuity", "Used the average payment.", "The large payments sit in the middle of the term."),
          peak
            ? t("TIMING_VALUATION_DATE", pv, "value at time 0", "Gave the value at time 0.", `Move it to time ${n}.`)
            : t("TIMING_IMMEDIATE_AS_DUE", mul(pv, 1 + i), "annuity-due", "Valued payments at the start of each year.", "Payments are at the end of each year."),
        ],
        steps: [
          step("B.increasing", "Rising part.", ["V_1", P * ia(i, n).v, "rising part"], ["P", "i"]),
          step("B.decreasing", "Falling part at time n.", ["D", P * da(i, n - 1).v, `falling part at time ${n}`], ["P", "i"]),
          step("B.deferred", peak ? "Combine at time 0, then move to the peak." : "Discount the falling part and add.", [peak ? "V_n" : "PV", ans.v, peak ? `value at time ${n}` : "present value"], ["V_1", "D"]),
        ],
        methods: ["decomposition", "factorisation"],
        reasoning: "P[(Ia)ₙ + vⁿ(Da)ₙ₋₁] = P aₙ äₙ.",
        intuition: "The pyramid is n level annuities stacked: their total value factors into aₙ äₙ.",
        unknown: [peak ? "$V_n$" : "$PV$", peak ? `value at time ${n}` : "present value"],
        relationships: [`$P\\left[(Ia)_{\\overline{${n}|}} + v^{${n}}(Da)_{\\overline{${n - 1}|}}\\right] = P\\,a_{\\overline{${n}|}}\\,\\ddot a_{\\overline{${n}|}}$`],
        valuationDate: peak ? `Time ${n}` : "Time 0",
        principle: "A pyramid stream of 1, 2, …, n, …, 2, 1 is worth aₙ äₙ.",
        misread: "Paying the peak twice.",
        presentation: peak ? ["valuation-date", "deferred"] : ["deferred", "direct"],
        params: { kase, i, n, P },
        route: peak ? "rising + falling, factor, move to peak" : "rising + deferred falling",
      });
    }
    const V = gridAmount(rng, 10000, 120000, 1000);
    const Pans = div(V, mul(an(i, n), adue(i, n)));
    return std({
      stem: `${name} buys, for ${amt(V)}, a contract paying ${shape("$P$", "$2P$", `$${n}P$`)}.\n\nThe price is based on an annual effective rate of ${pct(i)}. Calculate $P$.`,
      fmt: MONEY2,
      answer: Pans,
      model: { eq: (x: X) => sub(explicit(x), V), lo: 1, hi: V },
      modelDescription: "Every payment, in terms of P, discounted from its own date; total equals the price.",
      traps: [
        t("SEQ_TERM_COUNT", div(V, add(ia(i, n), mul(vt(i, n), da(i, n)))), "peak paid twice", `Used $(Da)_{\\overline{${n}|}}$ for the falling part.`, `It has ${n - 1} payments.`),
        t("TIMING_IGNORED_DEFERRAL", div(V, add(ia(i, n), da(i, n - 1))), "falling part not deferred", "Valued the falling part from time 0.", `It starts at time ${n + 1}.`),
        t("SEQ_UNDISCOUNTED_SUM", K(V / (n * n)), "price over the undiscounted total", `Divided by ${n * n}.`, "Discount each payment."),
        t("MODEL_LEVEL_FOR_VARYING", div(V, mul((n * n) / len, an(i, len))), "average payment as a level annuity", "Used the average multiple of P.", "The large payments come in the middle of the term."),
        t("TIMING_IMMEDIATE_AS_DUE", div(V, mul(an(i, n), adue(i, n), 1 + i)), "annuity-due", "Valued payments at the start of each year.", "Payments are at the end of each year."),
      ],
      steps: [
        step("B.increasing", "Rising part per unit of P.", ["(Ia)_n", ia(i, n).v, "rising factor"], ["i"]),
        step("B.decreasing", "Falling part per unit of P, deferred.", ["F", vt(i, n).v * da(i, n - 1).v, "falling factor"], ["i"]),
        step("A.equation-of-value", "Divide the price by the total factor.", ["P", Pans.v, "first payment"], ["V"], { rearranged: true }),
      ],
      methods: ["decomposition", "rearrangement"],
      reasoning: "V = P aₙ äₙ, so P = V / (aₙ äₙ).",
      intuition: "P factors out; the pyramid's factor is aₙ äₙ.",
      unknown: ["$P$", "first payment"],
      relationships: [`$V = P\\,a_{\\overline{${n}|}}\\,\\ddot a_{\\overline{${n}|}}$`],
      valuationDate: "Time 0",
      principle: "A pyramid stream of 1, 2, …, n, …, 2, 1 is worth aₙ äₙ.",
      misread: "Paying the peak twice.",
      presentation: ["inverse", "deferred"],
      params: { kase, i, n, V },
      route: "rising + deferred falling factors, divide",
    });
  },
};

// ===================================================================== ANNUITIES 4: payments every k years

const everyK: QuestionTemplate = {
  id: "ex-ann-every-k",
  family: "ex-ann-every-k",
  topic: "ANNUITIES",
  levels: [1, 2],
  objective: "ANNUITIES.frequency_timing",
  secondary: ["ANNUITIES.level_payment", "TVM.effective_nominal"],
  reasoning: ["formula_selection", "translation", "cashflow_modelling"],
  soaConcept: "Payments made every k years for a finite term, valued with an annual rate: change the period to k years (or use aₙ/sₖ), for a present value, an accumulated value or the payment needed.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const i = gridRate(rng, 0.03, 0.08, 0.0025);
    const k = pick(rng, [2, 3, 4, 5]);
    const r = rng.int(4, 8);
    const n = k * r;
    const j = sub(pow(1 + i, k), 1);
    const kase = caseOf(rng, level, ["pv", "av"] as const, ["target"] as const);
    if (kase === "pv" || kase === "av") {
      const P = gridAmount(rng, 1000, 10000, 100);
      const pv = kase === "pv";
      const ans = pv ? mul(P, an(j, r)) : mul(P, sn(j, r));
      return std({
        stem: pv
          ? `${name} will receive ${amt(P)} at the end of every ${k} years for ${n} years, the first payment ${k} years from now. The annual effective rate of interest is ${pct(i)}.\n\nCalculate the present value of these payments.`
          : `${name} deposits ${amt(P)} at the end of every ${k} years for ${n} years into a fund earning an annual effective rate of ${pct(i)}.\n\nCalculate the amount in the fund immediately after the last deposit.`,
        fmt: MONEY2,
        answer: ans,
        model: pv ? flows(r, (q) => mul(P, vt(i, k * (q + 1)))) : flows(r, (q) => mul(P, at(i, n - k * (q + 1)))),
        modelDescription: "Each payment moved individually with the annual rate.",
        traps: [
          t("RATE_ANNUAL_FOR_PERIODIC", mul(P, pv ? an(i, r) : sn(i, r)), "annual rate used per period", `Used ${pct(i)} for each ${k}-year period.`, `The rate per ${k}-year period is $(1+i)^{${k}} - 1$.`),
          t("CONC_ANN_KYEAR_DIVISOR", div(mul(P, pv ? an(i, n) : sn(i, n)), k), "annual annuity divided by k", `Divided an annual annuity by ${k}.`, `Divide by $s_{\\overline{${k}|}}$, not by ${k}.`),
          t("MODEL_COMPOUND_AS_SIMPLE", mul(P, pv ? an(k * i, r) : sn(k * i, r)), "period rate as k times i", `Took the ${k}-year rate as ${k}i.`, "Rates compound across the years of a period."),
          t("TIMING_IMMEDIATE_AS_DUE", mul(ans, pow(1 + i, k)), "payments at the start of each period", `Valued payments at the start of each ${k}-year period.`, "Payments are at the end of each period."),
          t("SEQ_UNDISCOUNTED_SUM", K(P * r), "payments added", "Added the payments.", pv ? "Discount each payment." : "Deposits earn interest."),
          t("FORMULA_AV_FOR_PV", mul(P, pv ? sn(j, r) : an(j, r)), pv ? "accumulated value" : "present value", pv ? "Gave the value at the last payment." : "Gave the value at time 0.", pv ? "The question asks for the value now." : "The question asks for the value after the last deposit."),
        ],
        steps: [
          step("A.compound", `Effective rate per ${k}-year period.`, ["j", j.v, `${k}-year effective rate`], ["i"]),
          step(pv ? "B.annuity-immediate" : "B.annuity-immediate-av", `Level annuity of ${r} payments at j.`, [pv ? "PV" : "AV", ans.v, pv ? "present value" : "accumulated value"], ["P", "j"]),
        ],
        methods: ["substitution"],
        reasoning: pv ? `PV = P a(${r}) at j = (1 + i)^${k} − 1 (equivalently P aₙ / sₖ).` : `AV = P s(${r}) at j (equivalently P sₙ / sₖ).`,
        intuition: "Change the clock so that one period is the gap between payments.",
        unknown: [pv ? "$PV$" : "$AV$", pv ? "present value" : "accumulated value"],
        relationships: [pv ? `$PV = P\\,\\dfrac{a_{\\overline{${n}|}}}{s_{\\overline{${k}|}}}$` : `$AV = P\\,\\dfrac{s_{\\overline{${n}|}}}{s_{\\overline{${k}|}}}$`],
        valuationDate: pv ? "Time 0" : `Time ${n}`,
        principle: "Payments every k years: use the k-year effective rate, or divide the annual annuity by sₖ.",
        misread: "Using the annual rate per period.",
        presentation: ["frequency", "direct"],
        params: { kase, i, k, r, P },
        route: pv ? "k-year rate, annuity" : "k-year rate, accumulated annuity",
      });
    }
    const F = gridAmount(rng, 20000, 200000, 1000);
    const ans = div(F, mul(sn(j, r), add(1, j)));
    return std({
      stem: `${name} wants ${amt(F)} in ${n} years. Equal deposits are made now and then every ${k} years, the last one ${k} years before the end, into a fund earning an annual effective rate of ${pct(i)}.\n\nCalculate the deposit.`,
      fmt: MONEY2,
      answer: ans,
      model: { eq: (x: X) => sub(flows(r, (q) => mul(x, at(i, n - k * q))), F), lo: 1, hi: F },
      modelDescription: "Every deposit accumulated to the target date individually.",
      traps: [
        t("TIMING_DUE_AS_IMMEDIATE", div(F, sn(j, r)), "deposits at period ends", `Treated the deposits as made at the end of each ${k}-year period.`, `The first deposit is now and the last ${k} years before the end.`),
        t("RATE_ANNUAL_FOR_PERIODIC", div(F, mul(sn(i, r), 1 + i)), "annual rate used per period", `Used ${pct(i)} for each ${k}-year period.`, `The ${k}-year rate is $(1+i)^{${k}} - 1$.`),
        t("MODEL_COMPOUND_AS_SIMPLE", div(F, mul(sn(k * i, r), 1 + k * i)), "period rate as k times i", `Took the ${k}-year rate as ${k}i.`, "Rates compound across the years of a period."),
        t("SEQ_UNDISCOUNTED_SUM", K(F / r), "target divided by number of deposits", `Divided by ${r}.`, "Deposits earn interest."),
        t("CONC_ANN_KYEAR_DIVISOR", div(mul(F, k), mul(sn(i, n), 1 + i)), "annual annuity scaled by k", `Divided by an annual annuity-due over ${k}.`, `Use the ${k}-year rate.`),
      ],
      steps: [
        step("A.compound", `Effective rate per ${k}-year period.`, ["j", j.v, `${k}-year effective rate`], ["i"]),
        step("B.annuity-due-av", `Accumulated annuity-due of ${r} deposits at j.`, ["\\ddot s", sn(j, r).v * (1 + j.v), "accumulation factor"], ["j"]),
        step("A.equation-of-value", "Divide the target by it.", ["D", ans.v, "deposit"], ["F"], { rearranged: true }),
      ],
      methods: ["rearrangement"],
      reasoning: `D = F / s̈(${r}) at j = (1 + i)^${k} − 1.`,
      intuition: "With a k-year clock the deposits form an annuity-due.",
      unknown: ["$D$", "deposit"],
      relationships: [`$F = D\\,\\ddot s_{\\overline{${r}|}\\,j} = D\\,\\dfrac{s_{\\overline{${n}|}}}{a_{\\overline{${k}|}}}$`],
      valuationDate: `Time ${n}`,
      principle: "Deposits at the start of each k-year period accumulate as a k-year annuity-due.",
      misread: "Treating the deposits as made at the end of each period.",
      presentation: ["inverse", "frequency"],
      params: { kase, i, k, r, F },
      route: "k-year rate, annuity-due, divide",
    });
  },
};

// ===================================================================== ANNUITIES 5: two rate regimes in one annuity

const twoRate: QuestionTemplate = {
  id: "ex-ann-two-rate",
  family: "ex-ann-two-rate",
  topic: "ANNUITIES",
  levels: [1, 2],
  objective: "ANNUITIES.level_payment",
  secondary: ["ANNUITIES.streams", "TVM.equation_of_value"],
  reasoning: ["valuation_dates", "cashflow_modelling", "formula_selection"],
  soaConcept: "A level annuity valued when the interest rate changes part-way through the term: each payment is discounted at the rates in force over the years it travels through.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const i1 = gridRate(rng, 0.03, 0.08, 0.0025);
    let i2 = gridRate(rng, 0.03, 0.08, 0.0025);
    if (Math.abs(i2 - i1) < 0.01) i2 = i1 >= 0.055 ? i1 - 0.015 : i1 + 0.015;
    const n1 = rng.int(4, 10);
    const n2 = rng.int(4, 10);
    const n = n1 + n2;
    const factor = add(an(i1, n1), mul(vt(i1, n1), an(i2, n2)));
    const disc = (q: number) => (q <= n1 ? vt(i1, q) : mul(vt(i1, n1), vt(i2, q - n1)));
    const kase = caseOf(rng, level, ["pv", "av"] as const, ["solve"] as const);
    const regime = `The annual effective rate of interest is ${pct(i1)} for the first ${n1} years and ${pct(i2)} thereafter.`;
    if (kase === "pv") {
      const P = gridAmount(rng, 500, 5000, 50);
      const pv = mul(P, factor);
      return std({
        stem: `${name} will receive ${amt(P)} at the end of each year for ${n} years. ${regime}\n\nCalculate the present value of these payments.`,
        fmt: MONEY2,
        answer: pv,
        model: flows(n, (q) => mul(P, disc(q + 1))),
        modelDescription: "Each payment discounted year by year at the rate in force in each year.",
        traps: [
          t("CONC_TVM_RATE_CHANGE_RETRO", add(mul(P, an(i1, n1)), mul(P, vt(i2, n1), an(i2, n2))), "later payments discounted at the new rate all the way", `Discounted the later block to time 0 at ${pct(i2)}.`, `Over the first ${n1} years the rate is ${pct(i1)}, whatever the payment date.`),
          t("CONC_TVM_RATE_LOCKED_AT_DEPOSIT", mul(P, an(i1, n)), "first rate for every year", `Used ${pct(i1)} throughout.`, `The rate changes after year ${n1}.`),
          t("CONC_TVM_AVERAGE_RATE", mul(P, an((n1 * i1 + n2 * i2) / n, n)), "time-averaged rate", "Used the average of the two rates.", "Discount year by year instead."),
          t("TIMING_IGNORED_DEFERRAL", add(mul(P, an(i1, n1)), mul(P, an(i2, n2))), "later block not discounted to time 0", `Left the later block's value at time ${n1}.`, `Discount it ${n1} years at ${pct(i1)}.`),
          t("TIMING_DEFERRAL_OFF_BY_ONE", mul(P, add(an(i1, n1), mul(vt(i1, n1 - 1), an(i2, n2)))), "deferred one year too few", `Discounted the later block by $v_1^{${n1 - 1}}$.`, `Its annuity value sits at time ${n1}.`),
        ],
        steps: [
          step("B.annuity-immediate", "First block at the first rate.", ["V_1", P * an(i1, n1).v, "first block"], ["P", "i_1"]),
          step("B.annuity-immediate", "Second block at the second rate, valued at the change date.", ["V_2", P * an(i2, n2).v, `second block at time ${n1}`], ["P", "i_2"], { valuationDate: `Time ${n1}` }),
          step("B.deferred", "Discount the second block at the first rate and add.", ["PV", pv.v, "present value"], ["V_1", "V_2"]),
        ],
        methods: ["decomposition", "valuation_dates"],
        reasoning: "PV = P a(n₁) at i₁ + v₁^{n₁} · P a(n₂) at i₂.",
        intuition: "Money crossing the first years is discounted at the first rate, whoever it belongs to.",
        unknown: ["$PV$", "present value"],
        relationships: [`$PV = P\\,a_{\\overline{${n1}|}\\,i_1} + P\\,v_1^{${n1}}\\,a_{\\overline{${n2}|}\\,i_2}$`],
        valuationDate: "Time 0",
        principle: "Under a change of rate, discount each year at the rate in force in that year.",
        misread: "Discounting the later payments at the new rate all the way back.",
        presentation: ["valuation-date", "deferred"],
        params: { kase, i1, i2, n1, n2, P },
        route: "block at each rate, discount at the first rate",
      });
    }
    if (kase === "av") {
      const P = gridAmount(rng, 500, 5000, 50);
      const av = add(mul(P, sn(i1, n1), at(i2, n2)), mul(P, sn(i2, n2)));
      return std({
        stem: `${name} deposits ${amt(P)} at the end of each year for ${n} years. ${regime}\n\nCalculate the amount in the account immediately after the last deposit.`,
        fmt: MONEY2,
        answer: av,
        model: flows(n, (q) => mul(P, q + 1 <= n1 ? mul(at(i1, n1 - q - 1), at(i2, n2)) : at(i2, n - q - 1))),
        modelDescription: "Each deposit accumulated year by year at the rate in force in each year.",
        traps: [
          t("CONC_TVM_RATE_CHANGE_RETRO", mul(P, sn(i2, n)), "new rate for every year", `Used ${pct(i2)} throughout.`, `The first ${n1} years earn ${pct(i1)}.`),
          t("CONC_TVM_RATE_LOCKED_AT_DEPOSIT", add(mul(P, sn(i1, n1), at(i1, n2)), mul(P, sn(i2, n2))), "early deposits keep the first rate", `Accumulated the early deposits at ${pct(i1)} after year ${n1}.`, `From year ${n1} on, all money earns ${pct(i2)}.`),
          t("TIMING_IGNORED_DEFERRAL", add(mul(P, sn(i1, n1)), mul(P, sn(i2, n2))), "first block not carried forward", `Left the first block's value at time ${n1}.`, `Accumulate it ${n2} years at ${pct(i2)}.`),
          t("CONC_TVM_AVERAGE_RATE", mul(P, sn((n1 * i1 + n2 * i2) / n, n)), "time-averaged rate", "Used the average of the two rates.", "Accumulate year by year."),
          t("SEQ_UNDISCOUNTED_SUM", K(P * n), "deposits added", "Added the deposits.", "Deposits earn interest."),
        ],
        steps: [
          step("B.annuity-immediate-av", "First block at the first rate.", ["S_1", P * sn(i1, n1).v, `first block at time ${n1}`], ["P", "i_1"], { valuationDate: `Time ${n1}` }),
          step("A.accumulation", "Carry it forward at the second rate.", ["S_1'", P * sn(i1, n1).v * at(i2, n2).v, `first block at time ${n}`], ["S_1", "i_2"]),
          step("B.grouping", "Add the second block.", ["AV", av.v, "account value"], ["S_1'", "P"]),
        ],
        methods: ["decomposition", "valuation_dates"],
        reasoning: "AV = P s(n₁) at i₁ · (1 + i₂)^{n₂} + P s(n₂) at i₂.",
        intuition: "After the change, every dollar in the account earns the new rate.",
        unknown: ["$AV$", "account value"],
        relationships: [`$AV = P\\,s_{\\overline{${n1}|}\\,i_1}(1+i_2)^{${n2}} + P\\,s_{\\overline{${n2}|}\\,i_2}$`],
        valuationDate: `Time ${n}`,
        principle: "Accumulate each year at the rate in force in that year.",
        misread: "Letting the early deposits keep the first rate.",
        presentation: ["valuation-date", "deferred"],
        params: { kase, i1, i2, n1, n2, P },
        route: "accumulate block, carry at new rate, add",
      });
    }
    const V = gridAmount(rng, 20000, 150000, 1000);
    const Pans = div(V, factor);
    return std({
      stem: `A loan of ${amt(V)} is repaid by level payments at the end of each year for ${n} years. ${regime}\n\nCalculate the level payment.`,
      fmt: MONEY2,
      answer: Pans,
      model: { eq: (x: X) => sub(flows(n, (q) => mul(x, disc(q + 1))), V), lo: 1, hi: V },
      modelDescription: "Each payment discounted year by year at the rate in force; total equals the loan.",
      traps: [
        t("CONC_TVM_RATE_CHANGE_RETRO", div(V, add(an(i1, n1), mul(vt(i2, n1), an(i2, n2)))), "later payments discounted at the new rate all the way", `Discounted the later payments to time 0 at ${pct(i2)}.`, `The first ${n1} years are discounted at ${pct(i1)}.`),
        t("CONC_TVM_RATE_LOCKED_AT_DEPOSIT", div(V, an(i1, n)), "first rate for every year", `Used ${pct(i1)} throughout.`, `The rate changes after year ${n1}.`),
        t("TIMING_IGNORED_DEFERRAL", div(V, add(an(i1, n1), an(i2, n2))), "later block not discounted", `Left the later block at time ${n1}.`, `Discount it ${n1} years.`),
        t("CONC_TVM_AVERAGE_RATE", div(V, an((n1 * i1 + n2 * i2) / n, n)), "time-averaged rate", "Used the average rate.", "Discount year by year."),
        t("SEQ_UNDISCOUNTED_SUM", K(V / n), "loan divided by the term", `Divided by ${n}.`, "Payments include interest."),
      ],
      steps: [
        step("B.annuity-immediate", "Factor for the first block.", ["a_1", an(i1, n1).v, "first-block factor"], ["i_1"]),
        step("B.deferred", "Factor for the second block, discounted at the first rate.", ["a_2", vt(i1, n1).v * an(i2, n2).v, "second-block factor"], ["i_1", "i_2"], { valuationDate: "Time 0" }),
        step("D.loan-payment", "Divide the loan by the total factor.", ["P", Pans.v, "level payment"], ["V"], { rearranged: true }),
      ],
      methods: ["decomposition", "rearrangement"],
      reasoning: "V = P[a(n₁) at i₁ + v₁^{n₁} a(n₂) at i₂].",
      intuition: "Value one unit of payment through both regimes, then scale to the loan.",
      unknown: ["$P$", "level payment"],
      relationships: [`$V = P\\left(a_{\\overline{${n1}|}\\,i_1} + v_1^{${n1}}\\,a_{\\overline{${n2}|}\\,i_2}\\right)$`],
      valuationDate: "Time 0",
      principle: "Under a change of rate, discount each year at the rate in force in that year.",
      misread: "Discounting the later payments at the new rate all the way back.",
      presentation: ["inverse", "valuation-date"],
      params: { kase, i1, i2, n1, n2, V },
      route: "two-regime factor, divide",
    });
  },
};

// ===================================================================== ANNUITIES 6: arithmetic perpetuity

const arithPerp: QuestionTemplate = {
  id: "ex-ann-arith-perp",
  family: "ex-ann-arith-perp",
  topic: "ANNUITIES",
  levels: [1, 2],
  objective: "ANNUITIES.perpetuities",
  secondary: ["ANNUITIES.arithmetic", "ANNUITIES.streams"],
  reasoning: ["formula_selection", "cashflow_modelling", "algebra"],
  soaConcept: "A perpetuity whose payments start at P and increase by Q each year: PV = P/i + Q/i², possibly deferred, or solved for the increase.",
  generate(rng, level): QuestionDraft {
    const name = nameOf(rng);
    const i = gridRate(rng, 0.04, 0.09, 0.0025);
    const P = gridAmount(rng, 500, 5000, 50);
    const kase = caseOf(rng, level, ["pv", "deferred"] as const, ["solve-q"] as const);
    if (kase === "pv" || kase === "deferred") {
      const Q = gridAmount(rng, 25, 500, 25);
      const d = kase === "deferred" ? rng.int(2, 8) : 0;
      const base = add(div(P, i), div(Q, mul(i, i)));
      const ans = d ? mul(base, vt(i, d)) : base;
      const first = d ? `at the end of year ${d + 1}` : "one year from now";
      return std({
        stem: `A perpetuity makes its first payment of ${amt(P)} ${first}. Each later annual payment is ${amt(Q)} more than the one before.\n\nAt an annual effective rate of ${pct(i)}, calculate the present value of the perpetuity.`,
        fmt: MONEY2,
        answer: ans,
        model: mul(add(div(P - Q, i), mul(Q, add(div(1, i), div(1, mul(i, i))))), vt(i, d)),
        modelDescription: "A level perpetuity of P − Q plus an increasing perpetuity Q, 2Q, 3Q, …",
        traps: [
          t("ALG_DIVIDE_ERROR", mul(add(div(P, i), div(Q, i)), vt(i, d)), "increase divided by i only", "Valued the increases as $Q/i$.", "The increases form an increasing perpetuity: $Q/i^2$ from a year later."),
          t("SEQ_TERM_COUNT", mul(add(div(P, i), mul(Q, add(div(1, i), div(1, mul(i, i))))), vt(i, d)), "increase starting with the first payment", "Added an increasing perpetuity starting at the first payment.", "The first payment has no increase yet."),
          t("TIMING_IMMEDIATE_AS_DUE", mul(ans, 1 + i), "perpetuity-due", "Valued the first payment as made one year earlier.", d ? `The first payment is at time ${d + 1}.` : "The first payment is one year from now."),
          d
            ? t("TIMING_DEFERRAL_OFF_BY_ONE", mul(base, vt(i, d + 1)), "deferred one year too many", `Discounted by $v^{${d + 1}}$.`, `The perpetuity-immediate value sits one year before the first payment, at time ${d}.`)
            : t("VAR_OTHER_UNKNOWN", mul(P, add(div(1, i), div(1, mul(i, i)))), "P used as the increase", `Increased by ${amt(P)} each year.`, `The increase is ${amt(Q)}.`),
          t("SEQ_ARITHMETIC_AS_GEOMETRIC", mul(div(P, i - Q / P), vt(i, d)), "growth as a percentage", "Treated the increase as geometric growth of Q/P.", "The payments grow by a fixed amount, not a fixed percentage."),
          ...(d ? [t("TIMING_IGNORED_DEFERRAL", base, "not deferred", "Ignored the deferral.", `Discount ${d} years.`)] : []),
        ],
        steps: [
          step("B.perpetuity", "Level part.", ["P/i", P / i, "level perpetuity"], ["P", "i"]),
          step("B.increasing-perpetuity", d ? "Increases, then discount the total." : "Increases, added.", [d ? "PV" : "PV", ans.v, "present value"], ["Q", "i"], d ? { valuationDate: "Time 0" } : {}),
        ],
        methods: ["decomposition"],
        reasoning: d ? `PV = v^${d}(P/i + Q/i²).` : "PV = P/i + Q/i².",
        intuition: "The stream is a level perpetuity of P plus a stack of level perpetuities of Q starting one year apart.",
        unknown: ["$PV$", "present value"],
        relationships: [d ? `$PV = v^{${d}}\\left(\\dfrac{P}{i} + \\dfrac{Q}{i^2}\\right)$` : "$PV = \\dfrac{P}{i} + \\dfrac{Q}{i^2}$"],
        valuationDate: "Time 0",
        principle: "An arithmetic perpetuity-immediate starting at P and increasing by Q is worth P/i + Q/i².",
        misread: "Valuing the increases as Q/i.",
        presentation: d ? ["deferred", "direct"] : ["direct"],
        params: { kase, i, P, Q, d },
        route: d ? "arithmetic perpetuity, deferred" : "arithmetic perpetuity",
      });
    }
    const Qtrue = gridAmount(rng, 25, 500, 25);
    const V = Math.round((P / i + Qtrue / (i * i)) / 100) * 100;
    if (V <= P / i) return arithPerp.generate(rng, level);
    const Qans = mul(sub(V, div(P, i)), i * i);
    const g = i - P / V;
    return std({
      stem: `${name} pays ${amt(V)} for a perpetuity whose first payment, one year from now, is ${amt(P)}. Each later annual payment exceeds the one before by the same amount $Q$. The price is based on an annual effective rate of ${pct(i)}.\n\nCalculate $Q$.`,
      fmt: MONEY2,
      answer: Qans,
      model: { eq: (x: X) => sub(add(div(sub(P, x), i), mul(x, add(div(1, i), div(1, mul(i, i))))), V), lo: 0.01, hi: V },
      modelDescription: "Level perpetuity of P − Q plus increasing perpetuity of Q equals the price.",
      traps: [
        t("ALG_DIVIDE_ERROR", mul(sub(V, div(P, i)), i), "multiplied by i only", "Solved $V = P/i + Q/i$.", "The increases are worth $Q/i^2$."),
        t("SEQ_TERM_COUNT", div(sub(V, div(P, i)), add(div(1, i), div(1, mul(i, i)))), "increase starting with the first payment", "Solved $V = P/i + Q(1/i + 1/i^2)$.", "The first payment has no increase yet."),
        t("TIMING_IMMEDIATE_AS_DUE", mul(sub(div(V, 1 + i), div(P, i)), i * i), "perpetuity-due", "Valued the payments one year earlier.", "The first payment is one year from now."),
        t("SEQ_ARITHMETIC_AS_GEOMETRIC", K(P * g), "first increase of a geometric perpetuity", "Solved $V = P/(i - g)$ and took $Pg$.", "The payments grow by a fixed amount."),
        t("ARITH_ORDER_OF_OPERATIONS", K((V - P) * i * i), "P subtracted before dividing by i", "Used $(V - P)i^2$.", "Subtract $P/i$, the level part's value."),
      ],
      steps: [
        step("B.perpetuity", "Value of the level part.", ["P/i", P / i, "level part"], ["P", "i"]),
        step("B.increasing-perpetuity", "What is left must be Q/i².", ["Q/i^2", V - P / i, "value of the increases"], ["V"], { derived: true }),
        step("A.equation-of-value", "Multiply by i².", ["Q", Qans.v, "annual increase"], ["i"], { rearranged: true }),
      ],
      methods: ["rearrangement"],
      reasoning: "V = P/i + Q/i², so Q = (V − P/i) i².",
      intuition: "Price minus the level part is what the increases are worth.",
      unknown: ["$Q$", "annual increase"],
      relationships: ["$V = \\dfrac{P}{i} + \\dfrac{Q}{i^2}$"],
      valuationDate: "Time 0",
      principle: "An arithmetic perpetuity-immediate is worth P/i + Q/i².",
      misread: "Valuing the increases as Q/i.",
      presentation: ["inverse"],
      params: { kase, i, P, V },
      route: "subtract level part, scale by i²",
    });
  },
};

// ===================================================================== ANNUITIES 7: equivalent streams

const equivalent: QuestionTemplate = {
  id: "ex-ann-equivalent",
  family: "ex-ann-equivalent",
  topic: "ANNUITIES",
  levels: [1, 2],
  objective: "ANNUITIES.immediate_due",
  secondary: ["ANNUITIES.level_payment", "TVM.equation_of_value"],
  reasoning: ["translation", "formula_selection", "algebra"],
  soaConcept: "Two annuities with equal present value: the payment of one from the other, or the rate from a stated ratio of annuity values (a₂ₙ = aₙ(1 + vⁿ)).",
  generate(rng, level): QuestionDraft {
    const A = nameOf(rng);
    const i = gridRate(rng, 0.03, 0.09, 0.0025);
    const kase = caseOf(rng, level, ["term", "start"] as const, ["ratio"] as const);
    if (kase === "term") {
      const Xp = gridAmount(rng, 1000, 8000, 100);
      const n1 = rng.int(8, 25);
      let n2 = rng.int(5, 30);
      if (n2 === n1) n2 = n1 + 5;
      const ans = div(mul(Xp, an(i, n1)), an(i, n2));
      return std({
        stem: `${A} is offered ${amt(Xp)} at the end of each year for ${n1} years, and asks instead for level payments at the end of each year for ${n2} years with the same present value at an annual effective rate of ${pct(i)}.\n\nCalculate the annual payment of the ${n2}-year stream.`,
        fmt: MONEY2,
        answer: ans,
        model: { eq: (x: X) => sub(flows(n2, (k) => mul(x, vt(i, k + 1))), flows(n1, (k) => mul(Xp, vt(i, k + 1)))), lo: 1, hi: Xp * 50 },
        modelDescription: "Present values of the two streams, payment by payment, set equal.",
        traps: [
          t("SEQ_UNDISCOUNTED_SUM", K((Xp * n1) / n2), "totals made equal", "Equated undiscounted totals.", "Equate present values."),
          t("FORMULA_AV_FOR_PV", div(mul(Xp, sn(i, n1)), sn(i, n2)), "accumulated values equated", "Equated accumulated values at different dates.", "Accumulated values sit at different dates; equate present values."),
          t("TIMING_IMMEDIATE_AS_DUE", div(mul(Xp, an(i, n1)), adue(i, n2)), "new stream as an annuity-due", "Valued the new stream with payments in advance.", "Both streams pay at year ends."),
          t("ALG_INVERTED_RATIO", div(mul(Xp, an(i, n2)), an(i, n1)), "ratio inverted", "Multiplied by $a_{n_2}/a_{n_1}$.", "Payment × annuity factor is the present value."),
          t("FORMULA_PERPETUITY_FOR_FINITE", mul(Xp, an(i, n1), i), "perpetuity instead of the new stream", "Used a perpetuity for the new stream.", `It lasts ${n2} years.`),
        ],
        steps: [
          step("B.annuity-immediate", "Present value of the offer.", ["PV", Xp * an(i, n1).v, "present value"], ["X", "i"]),
          step("D.loan-payment", "Spread it over the new term.", ["Y", ans.v, "new payment"], ["PV"], { rearranged: true }),
        ],
        methods: ["rearrangement"],
        reasoning: "Y a(n₂) = X a(n₁).",
        intuition: "Equivalent means equal value at one date.",
        unknown: ["$Y$", "payment of the new stream"],
        relationships: [`$Y\\,a_{\\overline{${n2}|}} = X\\,a_{\\overline{${n1}|}}$`],
        valuationDate: "Time 0",
        principle: "Streams are equivalent when their values at one date are equal.",
        misread: "Equating undiscounted totals.",
        presentation: ["compare-streams", "direct"],
        params: { kase, i, X: Xp, n1, n2 },
        route: "PV of one stream, spread over another term",
      });
    }
    if (kase === "start") {
      const Xp = gridAmount(rng, 1000, 8000, 100);
      const n = rng.int(8, 25);
      const d = rng.int(2, 8);
      const ans = mul(Xp, at(i, d));
      return std({
        stem: `An annuity pays ${amt(Xp)} at the end of each year for ${n} years, starting one year from now. ${A} would rather start receiving payments later: ${n} level annual payments, the first at the end of year ${d + 1}, with the same present value at an annual effective rate of ${pct(i)}.\n\nCalculate the payment of the deferred annuity.`,
        fmt: MONEY2,
        answer: ans,
        model: { eq: (x: X) => sub(flows(n, (k) => mul(x, vt(i, d + k + 1))), flows(n, (k) => mul(Xp, vt(i, k + 1)))), lo: 1, hi: Xp * 10 },
        modelDescription: "Present values of the two streams, payment by payment, set equal.",
        traps: [
          t("TIMING_DEFERRAL_OFF_BY_ONE", mul(Xp, at(i, d + 1)), "deferred one year too many", `Accumulated ${d + 1} years.`, `The deferred stream starts ${d} years later than the original.`),
          t("TIMING_MISSING_PERIOD", mul(Xp, at(i, d - 1)), "deferred one year too few", `Accumulated ${d - 1} years.`, `Count the shift: first payment at time ${d + 1} instead of time 1.`),
          t("MODEL_COMPOUND_AS_SIMPLE", K(Xp * (1 + i * d)), "simple interest for the delay", "Used simple interest for the delay.", "Use compound interest."),
          t("FORMULA_AV_FOR_PV", mul(Xp, vt(i, d)), "discounted instead", "Discounted for the delay.", "Later payments must be larger."),
          t("SEQ_TERM_COUNT", div(mul(Xp, an(i, n)), an(i, n + d)), "spread over a longer term", `Spread the value over ${n + d} payments.`, `There are still ${n} payments, just later.`),
          t("SEQ_UNDISCOUNTED_SUM", K(Xp), "same payment", "Kept the same payment.", "Later payments are worth less today, so they must be larger."),
        ],
        steps: [
          step("B.deferred", "The deferred stream's value is $v^d$ times the same stream undeferred.", ["v^d", vt(i, d).v, "deferral factor"], ["i"]),
          step("A.equation-of-value", "Equal present values give the larger payment.", ["Y", ans.v, "deferred payment"], ["X", "v^d"], { rearranged: true }),
        ],
        methods: ["rearrangement"],
        reasoning: "Y vᵈ aₙ = X aₙ, so Y = X(1 + i)ᵈ.",
        intuition: "Delaying every payment by d years must be compensated by d years of interest.",
        unknown: ["$Y$", "deferred payment"],
        relationships: [`$Y\\,v^{${d}}a_{\\overline{${n}|}} = X\\,a_{\\overline{${n}|}}$`],
        valuationDate: "Time 0",
        principle: "Shifting a whole stream by d periods multiplies its value by vᵈ.",
        misread: "Miscounting the deferral.",
        presentation: ["compare-streams", "deferred"],
        params: { kase, i, X: Xp, n, d },
        route: "deferral factor cancels the annuity",
      });
    }
    const n = rng.int(5, 15);
    const R = Number((1 + Math.pow(1 + i, -n)).toFixed(5));
    const ans = sub(pow(R - 1, -1 / n), 1);
    return std({
      stem: `The present value of ${article(2 * n)} ${2 * n}-year annuity-immediate of 1 per year is ${dec(R, 5)} times the present value of ${article(n)} ${n}-year annuity-immediate of 1 per year, both at the same annual effective rate $i$.\n\nCalculate $i$.`,
      fmt: PCT3,
      answer: ans,
      model: { eq: (x: X) => sub(div(an(x, 2 * n), an(x, n)), R), lo: 0.001, hi: 0.5 },
      modelDescription: "Ratio of the two annuity values, solved for the rate.",
      traps: [
        t("SEQ_TERM_COUNT", sub(pow(R - 1, -1 / (2 * n)), 1), "wrong exponent", `Took $v^{${2 * n}} = ${dec(R - 1, 5)}$.`, `$a_{\\overline{${2 * n}|}} = a_{\\overline{${n}|}}(1 + v^{${n}})$.`),
        t("RATE_ANNUAL_FOR_PERIODIC", sub(div(1, R - 1), 1), `${n}-year rate given`, "Gave the effective rate per $n$ years.", "Take the nth root for the annual rate."),
        t("MODEL_COMPOUND_AS_SIMPLE", div(sub(div(1, R - 1), 1), n), "simple interest", "Divided the n-year rate by n.", "Interest compounds."),
        t("ALG_ROOT_ERROR", sub(pow(R, 1 / n), 1), "root of the ratio itself", "Set $(1+i)^n$ equal to the ratio.", "The ratio is $1 + v^n$."),
        t("TIMING_EXTRA_PERIOD", sub(pow(div(1, R - 1), 1 / (n + 1)), 1), "one period too many", `Used ${n + 1} years.`, `$v^{${n}} = ${dec(R - 1, 5)}$.`),
      ],
      steps: [
        step("B.annuity-tricks", "Split the longer annuity.", ["v^n", R - 1, "discount factor for n years"], ["ratio"], { derived: true }),
        step("M.logarithm", "Annual rate.", ["i", ans.v, "annual effective rate"], ["v^n"], { rearranged: true }),
      ],
      methods: ["factorisation", "rearrangement"],
      reasoning: "a(2n) = a(n)(1 + vⁿ), so vⁿ = ratio − 1.",
      intuition: "The second n years are worth vⁿ times the first n years.",
      unknown: ["$i$", "annual effective rate"],
      relationships: [`$a_{\\overline{${2 * n}|}} = a_{\\overline{${n}|}}\\,(1 + v^{${n}})$`],
      valuationDate: "Time 0",
      principle: "A 2n-year annuity is an n-year annuity plus a deferred copy of it.",
      misread: "Taking the ratio itself as an accumulation factor.",
      presentation: ["unknown-rate", "hidden-structure"],
      params: { kase, n, R },
      route: "split annuity, discount factor, root",
    });
  },
};

export const EXAM_TVM_ANNUITY_TEMPLATES: QuestionTemplate[] = [accumFunction, blocks, increasingLevel, pyramid, everyK, twoRate, arithPerp, equivalent];
