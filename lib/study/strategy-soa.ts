/**
 * Solution strategy, SOA sample-style set: multi-step problems written in the
 * shape of the SOA Exam FM sample questions — several schemes for one loan,
 * a loan rebuilt from two interest portions, growing payments, interest over
 * a block of monthly payments, a bond priced from two write-downs, coupon
 * steps, yield to worst, realised yield with reinvestment, increasing
 * perpetuities solved for i, two-fund reinvestment, monthly payments that
 * step up yearly, simple vs compound interest in one period, a varying force
 * against a nominal discount rate, time-weighted returns, Redington with two
 * zeros, three-bond dedication, the par yield, and duration from a price
 * derivative. The numbers are original; the problem shapes follow the SOA's
 * published samples.
 *
 * Same contract as `strategy.ts`: `result.value` follows the right plan in
 * closed form, `result.reference` computes the same quantity independently
 * (simulation, term-by-term sums, bisection), and every wrong plan's number
 * must differ (scripts/tests/study.test.ts).
 */
import { Is, adue, an, geometricPV, sdue, sn } from "../engine/finance";
import type { StrategyQuestion } from "./strategy";

// ---------------------------------------------------------------- independent helpers

const sum = (a: number, b: number, fn: (k: number) => number): number => {
  let total = 0;
  for (let k = a; k <= b; k += 1) total += fn(k);
  return total;
};

const bisect = (fn: (x: number) => number, lo: number, hi: number): number => {
  let flo = fn(lo);
  for (let step = 0; step < 200; step += 1) {
    const mid = (lo + hi) / 2;
    const fm = fn(mid);
    if (fm === 0) return mid;
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else hi = mid;
  }
  return (lo + hi) / 2;
};

const integrate = (fn: (t: number) => number, a: number, b: number, steps = 20000): number => {
  const h = (b - a) / steps;
  let total = 0;
  for (let k = 0; k < steps; k += 1) total += fn(a + (k + 0.5) * h);
  return total * h;
};

type Flow = { t: number; amount: number };
const pvAt = (flows: Flow[], i: number) => flows.reduce((acc, f) => acc + f.amount * Math.pow(1 + i, -f.t), 0);
/** Flows of a bond with `n` coupons of `coupon` and redemption `C` (one period apart). */
const bond = (coupon: number, C: number, n: number): Flow[] => Array.from({ length: n }, (_, k) => ({ t: k + 1, amount: coupon + (k + 1 === n ? C : 0) }));
/** Rate per period at which the flows are worth `price`. */
const yieldOf = (flows: Flow[], price: number) => bisect((j) => pvAt(flows, j) - price, 1e-6, 1);

/** A loan simulated payment by payment; `pay(k)` is payment k. Returns balances and interest parts. */
const amortize = (L: number, i: number, n: number, pay: (k: number) => number) => {
  const balance = [L];
  const interest = [0];
  for (let k = 1; k <= n; k += 1) {
    interest.push(balance[k - 1] * i);
    balance.push(balance[k - 1] * (1 + i) - pay(k));
  }
  return { balance, interest };
};
/** Level payment that clears L in n periods, by simulation (the final balance is linear in the payment). */
const levelPay = (L: number, i: number, n: number) => {
  const b0 = amortize(L, i, n, () => 0).balance[n];
  const b1 = amortize(L, i, n, () => 1).balance[n];
  return b0 / (b0 - b1);
};

const AN = (n: string, rate = "") => `a_{\\overline{${n}|}${rate ? `\\,${rate}` : ""}}`;
const ADN = (n: string) => `\\ddot a_{\\overline{${n}|}}`;
const SN = (n: string, rate = "") => `s_{\\overline{${n}|}${rate ? `\\,${rate}` : ""}}`;

// ---------------------------------------------------------------- closed forms shared by several options

const ANA = Math.pow(1.07, 5) - 1;
const CLEO = 5 / an(5, 0.07) - 1;

/** Loan from two interest portions: x = v^5 solves 1 + x + x² = 2.4. */
const X5 = (-1 + Math.sqrt(1 + 4 * 1.4)) / 2;
const I_TWO = Math.pow(X5, -1 / 5) - 1;
const P_TWO = 500 / (1 - X5);

/** Loan with payments growing 4% a year. */
const X_GROW = 25000 / geometricPV(10, 0.07, 0.04);

/** Monthly loan. */
const P_MONTH = 100000 / an(120, 0.005);

/** Two write-downs. */
const W3 = 9.377;
const W7 = 11.838;
const I_WD = Math.pow(W7 / W3, 1 / 4) - 1;

/** Callable bond: half-year yield to the earliest call. */
const J_CALL = yieldOf(bond(40, 1000, 10), 1100);

/** Realised yield with reinvestment. */
const HAVE = 1000 + 40 * sn(20, 0.03);

/** Monthly payments stepping up yearly. */
const J_M = Math.pow(1.06, 1 / 12) - 1;

/** Varying force to time 6. */
const GROWTH_A = 0.03 * 6 + 0.001 * 36;

/** Redington with two zeros. */
const PV_L = 10000 * Math.pow(1.05, -5) + 20000 * Math.pow(1.05, -8);
const T_L = 5 * 10000 * Math.pow(1.05, -5) + 8 * 20000 * Math.pow(1.05, -8);
const zeroSplit = (timeWeighted: number) => {
  // a + b = PV_L, 2a + 10b = timeWeighted  →  b = (timeWeighted − 2 PV_L)/8.
  const b = (timeWeighted - 2 * PV_L) / 8;
  return { a: PV_L - b, b };
};

/** Dedication: price per 1 of face of the 3-year 6% bond at 6.5%. */
const PRICE3 = 0.06 * an(3, 0.065) + Math.pow(1.065, -3);
const dedicationCost = (F3: number) => {
  const F2 = (3000 - 0.06 * F3) / 1.05;
  const Z = 2000 - 0.06 * F3 - 0.05 * F2;
  return F3 * PRICE3 + F2 + Z / 1.04;
};

/** Spot curve 3%, 4%, 5%. */
const SPOT = [0.03, 0.04, 0.05];
const VT = SPOT.map((s, k) => Math.pow(1 + s, -(k + 1)));

/** Duration from a price derivative. */
const D_MOD = 627 / 95;

export const SOA_STRATEGY_QUESTIONS: StrategyQuestion[] = [
  // ================================================================== LOANS
  {
    id: "soa-loan-three-schemes",
    topic: "LOANS",
    area: "D",
    kind: "plan",
    style: "soa",
    title: "One loan amount, three repayment schemes",
    problem:
      "Ana, Ben and Cleo each borrow $X$ for 5 years at an annual effective rate of 7%. Ana repays everything with one payment at the end of year 5. Ben pays the interest at the end of each year and repays $X$ at the end of year 5. Cleo repays with 5 level payments at the end of each year. Together they pay 2,500 of interest. Find $X$.",
    correct: {
      steps: ["Ana's interest: $X(1.07^5 - 1)$; Ben's: $5(0.07)X$.", `Cleo's interest: $5X/${AN("5")} - X$.`, "Add the three multiples of $X$, set the sum equal to 2,500 and solve."],
    },
    wrong: [
      {
        steps: ["Ana's interest: $X(1.07^5 - 1)$; Ben's: $5(0.07)X$.", "Cleo's interest: $5(0.07)X$, the same as Ben's.", "Add the three multiples of $X$, set the sum equal to 2,500 and solve."],
        why: "Cleo pays interest only on a balance that falls every year, so her interest, $5X/a_{\\overline{5|}} - X$, is well below Ben's $0.35X$.",
        value: () => 2500 / (ANA + 0.35 + 0.35),
      },
      {
        steps: ["Each borrower owes $0.07X$ of interest a year for 5 years.", "Total interest: $3 \\times 0.35X = 2{,}500$.", "Solve for $X$."],
        why: "Only Ben keeps the whole $X$ outstanding. Ana's unpaid interest compounds; Cleo's balance shrinks.",
        value: () => 2500 / 1.05,
      },
      {
        steps: ["Ana's interest: $X(1.07^5 - 1)$; Ben's: $5(0.07)X$.", `Cleo's interest: $5X/${ADN("5")} - X$.`, "Add the three multiples of $X$, set the sum equal to 2,500 and solve."],
        why: "Cleo pays at the *end* of each year, so her payment is $X/a_{\\overline{5|}}$, not $X/\\ddot a_{\\overline{5|}}$.",
        value: () => 2500 / (ANA + 0.35 + (5 / adue(5, 0.07) - 1)),
      },
    ],
    insight:
      "Several schemes for the same $X$: write each total interest as (total paid − $X$), a multiple of $X$; one linear equation finishes it. The later principal is repaid, the more interest is paid.",
    formulas: ["D.total-interest", "D.loan-payment", "A.compound"],
    result: {
      label: "Amount each borrowed",
      value: () => 2500 / (ANA + 0.35 + CLEO),
      reference: () => {
        const totalInterest = (x: number) => {
          const ana = amortize(x, 0.07, 5, (k) => (k === 5 ? x * Math.pow(1.07, 5) : 0)).interest;
          const ben = amortize(x, 0.07, 5, (k) => 0.07 * x + (k === 5 ? x : 0)).interest;
          const cleo = amortize(x, 0.07, 5, () => levelPay(x, 0.07, 5)).interest;
          return [ana, ben, cleo].reduce((acc, list) => acc + list.reduce((a, b) => a + b, 0), 0);
        };
        return bisect((x) => totalInterest(x) - 2500, 0, 1e6);
      },
      digits: 2,
    },
  },
  {
    id: "soa-loan-two-interest-parts",
    topic: "LOANS",
    area: "D",
    kind: "plan",
    style: "soa",
    title: "A loan rebuilt from two interest portions",
    problem: "A 20-year loan is repaid by level payments at the end of each year. The interest portion of the 6th payment is 1,200 and that of the 16th payment is 500. Find the amount of the loan.",
    correct: {
      steps: ["$I_6 = P(1 - v^{15})$ and $I_{16} = P(1 - v^{5})$.", "Divide: $1 + v^5 + v^{10} = 2.4$; solve the quadratic for $x = v^5$.", `$P = 500/(1 - x)$, then $L = P\\,${AN("20")}$.`],
    },
    wrong: [
      {
        steps: ["$I_6 = P(1 - v^{15})$ and $I_{16} = P(1 - v^{5})$.", "Divide: $v^{10} = 500/1200$; solve for $v$.", `$P = 500/(1 - v^5)$, then $L = P\\,${AN("20")}$.`],
        why: "$\\frac{1 - v^{15}}{1 - v^5}$ is not $v^{-10}$: it factors as $1 + v^5 + v^{10}$, a quadratic in $v^5$.",
        value: () => {
          const x = Math.sqrt(500 / 1200);
          return (500 / (1 - x)) * an(20, Math.pow(x, -1 / 5) - 1);
        },
      },
      {
        steps: ["$I_6 = P(1 - v^{14})$ and $I_{16} = P(1 - v^{4})$.", "Divide and solve for $v$.", `$P = 500/(1 - v^4)$, then $L = P\\,${AN("20")}$.`],
        why: "Off by one: payment $t$ of $n$ carries interest $P(1 - v^{n-t+1})$, so the exponents are 15 and 5.",
        value: () => {
          const vv = bisect((y) => (1 - y ** 14) / (1 - y ** 4) - 2.4, 0.3, 0.9999);
          return (500 / (1 - vv ** 4)) * an(20, 1 / vv - 1);
        },
      },
      {
        steps: ["$I_6 = P(1 - v^{15})$ and $I_{16} = P(1 - v^{5})$.", "Divide: $1 + v^5 + v^{10} = 2.4$; solve the quadratic for $x = v^5$.", "$P = 500/(1 - x)$, then $L = 20P$."],
        why: "$20P$ is the total of the payments; the loan is their present value, $P\\,a_{\\overline{20|}}$.",
        value: () => 20 * P_TWO,
      },
    ],
    insight:
      "Two interest (or principal) portions give two equations in $P$ and $v$: divide to remove $P$. Interest ratios lead to $1 + v^k + v^{2k}$, a quadratic; principal ratios are a plain power, $(1+i)^k$.",
    formulas: ["D.interest-component", "D.loan-payment", "M.root-finding"],
    result: {
      label: "Loan amount",
      value: () => P_TWO * an(20, I_TWO),
      reference: () => {
        // With payment 1, simulate the loan at rate i and read off the two interest parts.
        const parts = (i: number) => {
          const L1 = sum(1, 20, (t) => Math.pow(1 + i, -t));
          const { interest } = amortize(L1, i, 20, () => 1);
          return { L1, i6: interest[6], i16: interest[16] };
        };
        const i = bisect((r) => parts(r).i16 / parts(r).i6 - 500 / 1200, 0.001, 0.5);
        const { L1, i16 } = parts(i);
        return (500 / i16) * L1;
      },
      digits: 2,
    },
  },
  {
    id: "soa-loan-geometric-payments",
    topic: "LOANS",
    area: "D",
    kind: "plan",
    style: "soa",
    title: "Balance of a loan with growing payments",
    problem: "A loan of 25,000 at 7% annual effective is repaid by 10 payments at the end of each year. Each payment is 4% larger than the one before. Find the outstanding balance just after the 4th payment.",
    correct: {
      steps: ["First payment: $X = 25{,}000\\Big/\\frac{1 - (1.04/1.07)^{10}}{0.07 - 0.04}$.", "The next (5th) payment is $X(1.04)^4$, and six remain.", "$B_4 = X(1.04)^4\\,\\frac{1 - (1.04/1.07)^{6}}{0.07 - 0.04}$."],
    },
    wrong: [
      {
        steps: ["First payment $X$ from the loan equation, as a growing annuity.", "Six payments remain.", "$B_4 = X\\,\\frac{1 - (1.04/1.07)^{6}}{0.07 - 0.04}$."],
        why: "Values the remaining payments as if they restarted at $X$; by then they have grown to $X(1.04)^4$.",
        value: () => X_GROW * geometricPV(6, 0.07, 0.04),
      },
      {
        steps: ["First payment $X$ from the loan equation, as a growing annuity.", `Retrospective: $B_4 = 25{,}000(1.07)^4 - X\\,${SN("4", "7\\%")}$.`],
        why: "The retrospective idea is right, but the past payments grew by 4% a year; they are not a level $s_{\\overline{4|}}$.",
        value: () => 25000 * Math.pow(1.07, 4) - X_GROW * sn(4, 0.07),
      },
      {
        steps: ["First payment $X$ from the loan equation, as a growing annuity.", "Add up the four payments made: $X(1 + 1.04 + 1.04^2 + 1.04^3)$.", "$B_4 = 25{,}000 -$ that total."],
        why: "Early payments are mostly interest; the balance falls only by their principal parts.",
        value: () => 25000 - X_GROW * (1 + 1.04 + 1.04 ** 2 + 1.04 ** 3),
      },
    ],
    insight: "Whatever the payment pattern, the balance is the PV of what is still to come (prospective), starting from the size the next payment has reached.",
    formulas: ["B.geometric-annuity", "D.prospective"],
    result: {
      label: "Balance after payment 4",
      value: () => X_GROW * Math.pow(1.04, 4) * geometricPV(6, 0.07, 0.04),
      reference: () => {
        const end = (x: number) => amortize(25000, 0.07, 10, (k) => x * Math.pow(1.04, k - 1)).balance[10];
        const x = bisect(end, 0, 25000);
        return amortize(25000, 0.07, 10, (k) => x * Math.pow(1.04, k - 1)).balance[4];
      },
      digits: 2,
    },
  },
  {
    id: "soa-loan-monthly-year-interest",
    topic: "LOANS",
    area: "D",
    kind: "plan",
    style: "soa",
    title: "Interest paid in one year of a monthly loan",
    problem: "A 100,000 loan is repaid over 10 years by level payments at the end of each month, at a nominal rate of 6% convertible monthly. Find the total interest paid in the 3rd year (payments 25 to 36).",
    correct: {
      steps: [`Rate 0.5% a month: $P = 100{,}000/${AN("120")}$.`, `Principal repaid in year 3: $B_{24} - B_{36} = P(${AN("96")} - ${AN("84")})$.`, "Interest in year 3 $= 12P - (B_{24} - B_{36})$."],
    },
    wrong: [
      {
        steps: [`Rate 0.5% a month: $P = 100{,}000/${AN("120")}$.`, "Average balance in year 3: $\\tfrac12(B_{24} + B_{36})$.", "Interest in year 3 $= 0.06 \\times$ that average."],
        why: "Only an approximation: the balance does not fall in a straight line, and interest accrues each month on that month's balance. Payments minus the fall in the balance is exact.",
        value: () => 0.06 * 0.5 * (P_MONTH * an(96, 0.005) + P_MONTH * an(84, 0.005)),
      },
      {
        steps: [`Rate 0.5% a month: $P = 100{,}000/${AN("120")}$.`, "Interest in payment 25: $P(1 - v^{96})$.", "Interest in year 3 $= 12 \\times$ that."],
        why: "Interest falls with every payment, so twelve times the first month's interest overstates the year.",
        value: () => 12 * P_MONTH * (1 - Math.pow(1.005, -96)),
      },
      {
        steps: [`Rate 0.5% a month: $P = 100{,}000/${AN("120")}$.`, `Principal repaid in year 3: $B_{25} - B_{36} = P(${AN("95")} - ${AN("84")})$.`, "Interest in year 3 $= 12P - (B_{25} - B_{36})$."],
        why: "Off by one: year 3 starts right after payment 24, so its principal is $B_{24} - B_{36}$; $B_{25} - B_{36}$ covers only 11 payments.",
        value: () => 12 * P_MONTH - P_MONTH * (an(95, 0.005) - an(84, 0.005)),
      },
    ],
    insight: "Interest over a block of payments = (payments in the block) − (fall in the balance over the block). Two balances, no payment-by-payment table.",
    formulas: ["D.total-interest", "D.prospective", "A.nominal-conversion"],
    result: {
      label: "Interest paid in year 3",
      value: () => 12 * P_MONTH - P_MONTH * (an(96, 0.005) - an(84, 0.005)),
      reference: () => {
        const pay = levelPay(100000, 0.005, 120);
        const { interest } = amortize(100000, 0.005, 120, () => pay);
        return sum(25, 36, (k) => interest[k]);
      },
      digits: 2,
    },
  },
  {
    id: "soa-loan-level-principal",
    topic: "LOANS",
    area: "D",
    kind: "trap",
    style: "soa",
    title: "Level payments vs level principal",
    problem:
      "A 60,000 loan at 6% annual effective is repaid over 12 years. Plan A: 12 level payments at the end of each year. Plan B: 5,000 of principal at the end of each year plus the interest on the balance outstanding during that year. How much more interest does Plan A charge than Plan B?",
    correct: { steps: [`A: $12 \\times 60{,}000/${AN("12")} - 60{,}000$.`, "B: $0.06 \\times 5{,}000 \\times (12 + 11 + \\dots + 1)$.", "Subtract B from A."] },
    wrong: [
      {
        steps: ["Same loan, same rate, same term.", "So both plans charge the same total interest.", "The difference is 0."],
        why: "Plan B repays principal faster at the start, so less is outstanding on average and less interest is charged.",
        value: () => 0,
      },
      {
        steps: [`A: $12 \\times 60{,}000/${AN("12")} - 60{,}000$.`, "B: $0.06 \\times 60{,}000 \\times 12$.", "Subtract B from A."],
        why: "Plan B charges interest only on the outstanding balance, which falls by 5,000 each year.",
        value: () => (12 * 60000) / an(12, 0.06) - 60000 - 0.06 * 60000 * 12,
      },
      {
        steps: [`A: $12 \\times 60{,}000/${AN("12")} - 60{,}000$.`, "B: average balance 30,000, so $0.06 \\times 30{,}000 \\times 12$.", "Subtract B from A."],
        why: "During year $t$ the balance is $5{,}000(13 - t)$. Its average is 32,500, not 30,000: it never reaches 0 during a year.",
        value: () => (12 * 60000) / an(12, 0.06) - 60000 - 0.06 * 30000 * 12,
      },
    ],
    insight: "Level-principal loan: the interest in year $t$ is $i \\times$ (balance before payment $t$), an arithmetic sequence totalling $iL\\frac{n+1}{2}$. Level payments repay principal later, so they cost more interest.",
    formulas: ["D.total-interest", "M.arithmetic-series"],
    result: {
      label: "Extra interest under Plan A",
      value: () => (12 * 60000) / an(12, 0.06) - 60000 - 0.06 * 5000 * 78,
      reference: () => {
        const pay = levelPay(60000, 0.06, 12);
        const a = amortize(60000, 0.06, 12, () => pay).interest.reduce((x, y) => x + y, 0);
        let balance = 60000;
        let b = 0;
        for (let k = 1; k <= 12; k += 1) {
          b += 0.06 * balance;
          balance -= 5000;
        }
        return a - b;
      },
      digits: 2,
    },
  },

  // ================================================================== BONDS
  {
    id: "soa-bond-two-writedowns",
    topic: "BONDS",
    area: "E",
    kind: "plan",
    style: "soa",
    title: "Price of a bond from two write-downs",
    problem: "A 15-year bond with annual coupons is redeemable at 1,000. The premium amortized in the 3rd coupon is 9.377 and in the 7th coupon 11.838. Find the price of the bond.",
    correct: {
      steps: ["Write-downs grow by $(1+i)$ per coupon: $(1+i)^4 = 11.838/9.377$.", "Coupon 3 is 13 coupons from the end: $Fr - Ci = 9.377(1+i)^{13}$.", `$P = 1000 + (Fr - Ci)\\,${AN("15")}$.`],
    },
    wrong: [
      {
        steps: ["Write-downs grow by $(1+i)$ per coupon: $(1+i)^4 = 11.838/9.377$.", "Coupon 3 is 12 coupons from the end: $Fr - Ci = 9.377(1+i)^{12}$.", `$P = 1000 + (Fr - Ci)\\,${AN("15")}$.`],
        why: "Off by one: the write-down at coupon $t$ is $(Fr - Ci)v^{n-t+1}$, which for $t = 3$, $n = 15$ is $v^{13}$.",
        value: () => 1000 + W3 * Math.pow(1 + I_WD, 12) * an(15, I_WD),
      },
      {
        steps: ["Write-downs rise by a fixed step: $(11.838 - 9.377)/4$ per coupon.", "Extend that line back to coupon 1 and on to coupon 15.", "$P = 1000 +$ the sum of the 15 write-downs."],
        why: "Write-downs grow geometrically (by $1+i$ per coupon), not by a fixed amount.",
        value: () => {
          const step = (W7 - W3) / 4;
          return 1000 + sum(1, 15, (t) => W3 + (t - 3) * step);
        },
      },
      {
        steps: ["Write-downs grow by $(1+i)^4$ from coupon 3 to coupon 7: find $i$.", `Premium $= 9.377\\,${AN("15")}$.`, "$P = 1000 +$ premium."],
        why: "9.377 is a single write-down, not the level excess $Fr - Ci$. Scale it up first: $Fr - Ci = 9.377(1+i)^{13}$.",
        value: () => 1000 + W3 * an(15, I_WD),
      },
    ],
    insight: "Two write-downs (like two loan principal parts) give $(1+i)^{\\text{gap}}$ directly. One write-down then fixes $Fr - Ci$, and the premium is $(Fr - Ci)a_{\\overline{n|}}$.",
    formulas: ["E.bond-amortization", "E.premium-discount"],
    result: {
      label: "Price",
      value: () => 1000 + W3 * Math.pow(1 + I_WD, 13) * an(15, I_WD),
      reference: () => {
        // Simulated write-downs of a bond with coupon c at yield i.
        const writeDown = (c: number, i: number, t: number) => {
          let bv = pvAt(bond(c, 1000, 15), i);
          let w = 0;
          for (let k = 1; k <= t; k += 1) {
            const next = bv * (1 + i) - c;
            w = bv - next;
            bv = next;
          }
          return w;
        };
        // Any coupon above 1000·i will do for the ratio, which is (1+i)^4 whatever the coupon.
        const i = bisect((r) => writeDown(200, r, 7) / writeDown(200, r, 3) - W7 / W3, 0.001, 0.15);
        const c = bisect((x) => writeDown(x, i, 3) - W3, 1000 * i, 1000);
        return pvAt(bond(c, 1000, 15), i);
      },
      digits: 2,
    },
  },
  {
    id: "soa-bond-coupon-step",
    topic: "BONDS",
    area: "E",
    kind: "setup",
    style: "soa",
    title: "Coupon rate that changes mid-life",
    problem: "A 20-year bond with face 1,000 and redemption value 1,050 pays annual coupons at 6% for the first 10 years and 8% for the last 10. Which expression gives its price at a 7% annual effective yield?",
    correct: { steps: [`$60\\,${AN("10")} + 80\\,v^{10}\\,${AN("10")} + 1050\\,v^{20}$`] },
    wrong: [
      { steps: [`$70\\,${AN("20")} + 1050\\,v^{20}$`], why: "Averaging the coupons ignores timing: the larger coupons come later and are discounted more.", value: () => 70 * an(20, 0.07) + 1050 * Math.pow(1.07, -20) },
      {
        steps: [`$63\\,${AN("10")} + 84\\,v^{10}\\,${AN("10")} + 1050\\,v^{20}$`],
        why: "Coupons are paid on the face (1,000), not on the redemption value (1,050).",
        value: () => 63 * an(10, 0.07) + 84 * Math.pow(1.07, -10) * an(10, 0.07) + 1050 * Math.pow(1.07, -20),
      },
      {
        steps: [`$60\\,${AN("10")} + 80\\,v^{11}\\,${AN("10")} + 1050\\,v^{20}$`],
        why: "The 8% coupons fall at times 11–20: an annuity-immediate valued at time 10, so the deferral factor is $v^{10}$.",
        value: () => 60 * an(10, 0.07) + 80 * Math.pow(1.07, -11) * an(10, 0.07) + 1050 * Math.pow(1.07, -20),
      },
    ],
    insight: "Split the coupon stream at each change: a level block, a deferred level block, then the redemption. Coupons use $F$; the redemption uses $C$.",
    formulas: ["E.price", "B.deferred"],
    result: {
      label: "Price",
      value: () => 60 * an(10, 0.07) + 80 * Math.pow(1.07, -10) * an(10, 0.07) + 1050 * Math.pow(1.07, -20),
      reference: () => sum(1, 20, (t) => (t <= 10 ? 60 : 80) * Math.pow(1.07, -t)) + 1050 * Math.pow(1.07, -20),
      digits: 2,
    },
  },
  {
    id: "soa-bond-callable-yield",
    topic: "BONDS",
    area: "E",
    kind: "trap",
    style: "soa",
    title: "Yield to worst on a callable bond",
    problem:
      "A 10-year bond, face 1,000, with 8% coupons paid semiannually, is bought for 1,100. It may be called at 1,000 on any coupon date from the end of year 5 onward. Find the lowest annual nominal yield, convertible semiannually, that the buyer can earn.",
    correct: { steps: ["Bought above the redemption value: a premium bond.", "Earliest call, 10 half-years: solve $40\\,a_{\\overline{10|}j} + 1000\\,v_j^{10} = 1100$.", "Yield $= 2j$."] },
    wrong: [
      {
        steps: ["Bought above the redemption value: a premium bond.", "To maturity, 20 half-years: solve $40\\,a_{\\overline{20|}j} + 1000\\,v_j^{20} = 1100$.", "Yield $= 2j$."],
        why: "If the bond is called at year 5, the 100 premium is lost over a shorter time, so the yield is lower than the yield to maturity.",
        value: () => 2 * yieldOf(bond(40, 1000, 20), 1100),
      },
      {
        steps: ["Earliest call, 10 half-years: solve $40\\,a_{\\overline{10|}j} + 1000\\,v_j^{10} = 1100$.", "Annual yield $= (1 + j)^2 - 1$."],
        why: "That is the annual *effective* yield; the question asks for the nominal rate convertible semiannually, $2j$.",
        value: () => Math.pow(1 + J_CALL, 2) - 1,
      },
      {
        steps: ["Take the middle call date, year 7.5 (15 half-years).", "Solve $40\\,a_{\\overline{15|}j} + 1000\\,v_j^{15} = 1100$.", "Yield $= 2j$."],
        why: "A guaranteed yield must hold on every date the issuer might choose; the issuer will not pick an average date.",
        value: () => 2 * yieldOf(bond(40, 1000, 15), 1100),
      },
    ],
    insight: "Yield to worst with a level redemption value: premium bond → earliest call, discount bond → latest. Then quote $j$ the way the question asks: nominal $2j$ or effective $(1+j)^2 - 1$.",
    formulas: ["E.callable", "M.root-finding", "A.nominal-conversion"],
    result: {
      label: "Lowest nominal yield",
      value: () => 2 * J_CALL,
      reference: () => Math.min(...Array.from({ length: 11 }, (_, k) => 2 * yieldOf(bond(40, 1000, 10 + k), 1100))),
      digits: 5,
    },
  },
  {
    id: "soa-bond-reinvest-semiannual",
    topic: "BONDS",
    area: "C",
    kind: "plan",
    style: "soa",
    title: "Realised yield with reinvested coupons",
    problem:
      "An investor pays 920 for a 10-year bond, face 1,000, with 8% coupons paid semiannually, and holds it to maturity. The coupons are reinvested at a nominal 6% convertible semiannually. Find the investor's annual effective yield over the 10 years.",
    correct: { steps: [`At year 10 she has $1000 + 40\\,${SN("20", "3\\%")}$.`, "Solve $920(1+y)^{10} =$ that amount."] },
    wrong: [
      {
        steps: ["Find the yield to maturity: $40\\,a_{\\overline{20|}j} + 1000\\,v_j^{20} = 920$.", "$y = (1 + j)^2 - 1$."],
        why: "The yield to maturity assumes the coupons are reinvested at that same yield; here they earn only 3% a half-year.",
        value: () => Math.pow(1 + yieldOf(bond(40, 1000, 20), 920), 2) - 1,
      },
      {
        steps: ["At year 10 she has $1000 + 20 \\times 40$.", "Solve $920(1+y)^{10} =$ that amount."],
        why: "Leaves out the interest earned on the reinvested coupons.",
        value: () => Math.pow(1800 / 920, 0.1) - 1,
      },
      {
        steps: [`At year 10 she has $1000 + 40\\,${SN("20", "3\\%")}$.`, "Solve $920(1+j)^{20} =$ that amount; $y = 2j$."],
        why: "$2j$ is a nominal rate convertible semiannually; the annual *effective* yield is $(1+j)^2 - 1$.",
        value: () => 2 * (Math.pow(HAVE / 920, 1 / 20) - 1),
      },
    ],
    insight: "Realised yield: what I have at the horizon (bond proceeds plus coupons accumulated at the *reinvestment* rate) = what I paid, accumulated at $y$.",
    formulas: ["C.reinvestment", "C.yield-rate", "A.nominal-conversion"],
    result: {
      label: "Annual effective yield",
      value: () => Math.pow(HAVE / 920, 0.1) - 1,
      reference: () => {
        let fund = 0;
        for (let k = 1; k <= 20; k += 1) fund = fund * 1.03 + 40;
        return bisect((y) => 920 * Math.pow(1 + y, 10) - (1000 + fund), 0, 0.3);
      },
      digits: 5,
    },
  },

  // ================================================================== ANNUITIES
  {
    id: "soa-ann-increasing-perpetuity-rate",
    topic: "ANNUITIES",
    area: "B",
    kind: "setup",
    style: "soa",
    title: "Rate from an increasing perpetuity",
    problem: "A perpetuity-immediate pays 300 at the end of the first year, and each later payment is 40 more than the one before. Its present value is 25,000. Which equation gives $i$?",
    correct: { steps: ["$\\frac{300}{i} + \\frac{40}{i^2} = 25{,}000$"] },
    wrong: [
      {
        steps: ["$\\frac{300}{i} + \\frac{40}{i\\,d} = 25{,}000$"],
        why: "$\\frac{40}{id} = 40(Ia)_{\\overline{\\infty|}}$ adds 40 to the *first* payment too, valuing 340, 380, …. Split as $260\\,a_{\\overline{\\infty|}} + 40(Ia)_{\\overline{\\infty|}}$, which simplifies to $\\frac{300}{i} + \\frac{40}{i^2}$.",
        value: () => (340 + Math.sqrt(340 ** 2 + 4 * 25000 * 40)) / 50000,
      },
      { steps: ["$\\frac{300}{i} + \\frac{40}{i} = 25{,}000$"], why: "The increases form an increasing perpetuity, worth $\\frac{40}{i^2}$, not a level one.", value: () => 340 / 25000 },
      {
        steps: ["$\\frac{300}{d} + \\frac{40}{d^2} = 25{,}000$"],
        why: "Payments are at the end of each year (immediate), so the denominators use $i$, not $d$.",
        value: () => {
          const d = (300 + Math.sqrt(300 ** 2 + 4 * 25000 * 40)) / 50000;
          return d / (1 - d);
        },
      },
    ],
    insight: "Perpetuity-immediate starting at $P$ and growing by $Q$: $PV = \\frac{P}{i} + \\frac{Q}{i^2}$. Set it equal to the value and solve the quadratic in $i$.",
    formulas: ["B.increasing-perpetuity", "B.perpetuity", "M.root-finding"],
    result: {
      label: "Annual effective rate",
      value: () => (300 + Math.sqrt(300 ** 2 + 4 * 25000 * 40)) / 50000,
      reference: () => bisect((i) => sum(1, 4000, (t) => (300 + 40 * (t - 1)) * Math.pow(1 + i, -t)) - 25000, 0.02, 0.2),
      digits: 5,
    },
  },
  {
    id: "soa-ann-reinvested-deposits",
    topic: "ANNUITIES",
    area: "C",
    kind: "plan",
    style: "soa",
    title: "Deposits whose interest is reinvested",
    problem:
      "Deposits of $X$ are made at the beginning of each year for 15 years into Fund A, which pays 7% interest at the end of each year. The interest is paid out and immediately reinvested in Fund B at 5%. At the end of 15 years the two funds together hold 25,000. Find $X$.",
    correct: { steps: ["Fund A holds the deposits only: $15X$.", "Interest paid at the end of year $k$: $0.07kX$.", "Solve $15X + 0.07X\\,(Is)_{\\overline{15|}\\,5\\%} = 25{,}000$."] },
    wrong: [
      {
        steps: ["Everything grows at 7%.", `Solve $X\\,\\ddot s_{\\overline{15|}\\,7\\%} = 25{,}000$.`],
        why: "Once paid out, the interest earns only 5% in Fund B; accumulating everything at 7% overstates the total.",
        value: () => 25000 / sdue(15, 0.07),
      },
      {
        steps: ["Fund A holds the deposits only: $15X$.", "Interest paid at the end of each year: $0.07X$.", `Solve $15X + 0.07X\\,${SN("15", "5\\%")} = 25{,}000$.`],
        why: "The interest is 7% of *all* the deposits so far, so it grows: $0.07X, 0.14X, \\dots$ — an increasing annuity.",
        value: () => 25000 / (15 + 0.07 * sn(15, 0.05)),
      },
      {
        steps: ["Fund A holds the deposits only: $15X$.", "Interest paid at the end of year $k$: $0.07(k-1)X$.", "Solve $15X + 0.07X\\,(Is)_{\\overline{14|}\\,5\\%} = 25{,}000$."],
        why: "The deposits are at the *start* of each year, so the deposit at time 0 already earns interest at time 1: the interest is $0.07kX$ for $k = 1, \\dots, 15$.",
        value: () => 25000 / (15 + 0.07 * Is(14, 0.05)),
      },
    ],
    insight: "Reinvestment problems: the principal sits in one fund; the interest flows into another as an annuity (often increasing) that accumulates at the reinvestment rate.",
    formulas: ["C.reinvestment", "B.increasing"],
    result: {
      label: "Annual deposit X",
      value: () => 25000 / (15 + 0.07 * Is(15, 0.05)),
      reference: () => {
        const total = (x: number) => {
          let a = 0;
          let b = 0;
          for (let k = 1; k <= 15; k += 1) {
            a += x;
            b = b * 1.05 + 0.07 * a;
          }
          return a + b;
        };
        return bisect((x) => total(x) - 25000, 0, 25000);
      },
      digits: 2,
    },
  },
  {
    id: "soa-ann-monthly-annual-growth",
    topic: "ANNUITIES",
    area: "B",
    kind: "plan",
    style: "soa",
    title: "Monthly payments that step up each year",
    problem: "An annuity pays at the end of each month for 20 years. Each payment in year 1 is 100; at the start of each new year the monthly payment rises by 3%. At 6% annual effective, find the present value.",
    correct: {
      steps: ["$j = 1.06^{1/12} - 1$; year $k$'s payments are worth $100(1.03)^{k-1}s_{\\overline{12|}j}$ at the end of year $k$.", "Those year-end amounts grow 3% a year: $PV = 100\\,s_{\\overline{12|}j}\\,(Ga)_{\\overline{20|}\\,6\\%,\\,3\\%}$."],
    },
    wrong: [
      {
        steps: ["Year $k$'s payments total $1200(1.03)^{k-1}$; place that at the end of year $k$.", "$PV = 1200\\,(Ga)_{\\overline{20|}\\,6\\%,\\,3\\%}$."],
        why: "Ignores the interest the monthly payments earn within the year; their year-end value is $100\\,s_{\\overline{12|}j}$, more than 1,200.",
        value: () => 1200 * geometricPV(20, 0.06, 0.03),
      },
      {
        steps: ["Value year $k$'s payments at the *start* of year $k$: $100(1.03)^{k-1}a_{\\overline{12|}j}$.", "$PV = 100\\,a_{\\overline{12|}j}\\,(Ga)_{\\overline{20|}\\,6\\%,\\,3\\%}$."],
        why: "$(Ga)$ discounts each amount from the *end* of its year; start-of-year values then get one year too much discounting.",
        value: () => 100 * an(12, J_M) * geometricPV(20, 0.06, 0.03),
      },
      {
        steps: ["Treat it as 240 monthly payments, each $0.25\\%$ larger than the last.", "$PV = 100\\,(Ga)_{\\overline{240|}\\,j,\\,0.25\\%}$."],
        why: "The payments are level within each year and step up once a year; spreading the 3% across the months changes every payment.",
        value: () => 100 * geometricPV(240, J_M, 0.0025),
      },
    ],
    insight: "Payments level within a year but changing between years: collapse each year to one equivalent year-end amount, then use an annual annuity for the year-to-year pattern.",
    formulas: ["B.geometric-annuity", "B.annuity-immediate-av", "A.nominal-conversion"],
    result: {
      label: "Present value",
      value: () => 100 * sn(12, J_M) * geometricPV(20, 0.06, 0.03),
      reference: () => sum(1, 240, (m) => 100 * Math.pow(1.03, Math.floor((m - 1) / 12)) * Math.pow(1.06, -m / 12)),
      digits: 2,
    },
  },

  // ================================================================== TVM
  {
    id: "soa-tvm-interest-in-one-quarter",
    topic: "TVM",
    area: "A",
    kind: "plan",
    style: "soa",
    title: "Equal interest in one quarter",
    problem:
      "Ava deposits $X$ in an account paying a nominal rate $i$ convertible quarterly. Ben deposits $1.5X$ in an account paying simple interest at annual rate $i$. In the last quarter of year 6 they earn the same amount of interest. Find $i$.",
    correct: { steps: ["Ava's interest in that quarter: $X(1 + \\tfrac{i}{4})^{23}\\,\\tfrac{i}{4}$; Ben's: $1.5X\\,\\tfrac{i}{4}$.", "Equate: $(1 + \\tfrac{i}{4})^{23} = 1.5$."] },
    wrong: [
      {
        steps: ["Ava's interest in that quarter: $X(1 + \\tfrac{i}{4})^{24}\\,\\tfrac{i}{4}$; Ben's: $1.5X\\,\\tfrac{i}{4}$.", "Equate: $(1 + \\tfrac{i}{4})^{24} = 1.5$."],
        why: "Interest for the last quarter is earned on the balance at the *start* of that quarter, after 23 quarters.",
        value: () => 4 * (Math.pow(1.5, 1 / 24) - 1),
      },
      {
        steps: ["Ava's balance at time 6: $X(1 + \\tfrac{i}{4})^{24}$; Ben's: $1.5X(1 + 6i)$.", "Equate the two balances and solve for $i$."],
        why: "That compares the balances at time 6, not the interest earned in the last quarter.",
        value: () => bisect((i) => Math.pow(1 + i / 4, 24) - 1.5 * (1 + 6 * i), 0.05, 1),
      },
      {
        steps: ["Ava's interest in that quarter: $X(1 + \\tfrac{i}{4})^{23}\\,\\tfrac{i}{4}$; Ben's: $1.5X(1 + 5.75i)\\,\\tfrac{i}{4}$.", "Equate and solve for $i$."],
        why: "Simple interest is always earned on the original deposit: Ben earns $1.5X\\,\\tfrac{i}{4}$ every quarter, however long he waits.",
        value: () => bisect((i) => Math.pow(1 + i / 4, 23) - 1.5 * (1 + 5.75 * i), 0.05, 1),
      },
    ],
    insight: "Interest earned in a period = the rate for the period × the balance at the *start* of the period. Compound: that balance grows. Simple: the base never changes.",
    formulas: ["A.simple", "A.compound", "A.nominal-conversion"],
    result: {
      label: "Nominal rate i",
      value: () => 4 * (Math.pow(1.5, 1 / 23) - 1),
      reference: () => {
        const gap = (i: number) => {
          let ava = 1;
          for (let q = 1; q <= 23; q += 1) ava *= 1 + i / 4;
          const avaInterest = ava * (i / 4);
          const benInterest = 1.5 * (1 + i * 6) - 1.5 * (1 + i * 5.75);
          return avaInterest - benInterest;
        };
        return bisect(gap, 0.001, 1);
      },
      digits: 5,
    },
  },
  {
    id: "soa-tvm-force-vs-discount",
    topic: "TVM",
    area: "A",
    kind: "plan",
    style: "soa",
    title: "A varying force against a nominal discount rate",
    problem: "Fund A grows at force of interest $\\delta_t = 0.03 + 0.002t$. Fund B grows at a nominal rate of discount $d^{(4)}$ convertible quarterly. Equal deposits made at time 0 have equal values at time 6. Find $d^{(4)}$.",
    correct: { steps: ["Fund A's growth to time 6: $\\exp\\int_0^6 (0.03 + 0.002t)\\,dt = e^{0.216}$.", "Solve $(1 - d^{(4)}/4)^{-24} = e^{0.216}$."] },
    wrong: [
      { steps: ["Fund A's growth to time 6: $e^{6\\,\\delta_6} = e^{0.252}$.", "Solve $(1 - d^{(4)}/4)^{-24} = e^{0.252}$."], why: "$\\delta_t$ changes over time: integrate it rather than multiplying its final value by 6.", value: () => 4 * (1 - Math.exp(-0.252 / 24)) },
      { steps: ["Fund A's growth to time 6: $\\exp\\int_0^6 (0.03 + 0.002t)\\,dt = e^{0.216}$.", "Treat $d^{(4)}$ as a rate of interest: solve $(1 + d^{(4)}/4)^{24} = e^{0.216}$."], why: "That treats $d^{(4)}$ as an interest rate. A discount rate accumulates by $(1 - d^{(4)}/4)^{-1}$ per quarter.", value: () => 4 * (Math.exp(0.216 / 24) - 1) },
      { steps: ["Fund A's growth to time 6: $\\exp\\int_0^6 (0.03 + 0.002t)\\,dt = e^{0.216}$.", "Solve $(1 - d^{(4)}/4)^{-6} = e^{0.216}$."], why: "Six years contain 24 quarters; the quarterly factor applies 24 times.", value: () => 4 * (1 - Math.exp(-0.216 / 6)) },
    ],
    insight: "Force of interest → accumulation factor $\\exp\\int\\delta_t\\,dt$. Nominal rate → its per-period factor raised to the number of periods. Then equate the factors.",
    formulas: ["A.force-accumulation", "A.nominal-equivalence"],
    result: {
      label: "Nominal discount rate d⁽⁴⁾",
      value: () => 4 * (1 - Math.exp(-GROWTH_A / 24)),
      reference: () => {
        const growth = Math.exp(integrate((t) => 0.03 + 0.002 * t, 0, 6));
        return bisect((d) => Math.pow(1 - d / 4, -24) - growth, 0, 0.5);
      },
      digits: 5,
    },
  },

  // ================================================================== ALM
  {
    id: "soa-alm-time-weighted",
    topic: "ALM",
    area: "C",
    kind: "trap",
    style: "soa",
    title: "Time-weighted return with a deposit and a withdrawal",
    problem:
      "A fund is worth 10,000 on January 1. On May 1 it is worth 10,800 just before a deposit of 4,000. On September 1 it is worth 15,500 just before a withdrawal of 2,000. On December 31 it is worth 14,100. Find the time-weighted rate of return for the year.",
    correct: { steps: ["Growth between cash flows: $\\frac{10{,}800}{10{,}000}$, $\\frac{15{,}500}{14{,}800}$, $\\frac{14{,}100}{13{,}500}$.", "Multiply the three factors and subtract 1."] },
    wrong: [
      {
        steps: ["Interest earned: $14{,}100 - 10{,}000 - 4{,}000 + 2{,}000$.", "Divide by $10{,}000 + \\tfrac23(4{,}000) - \\tfrac13(2{,}000)$."],
        why: "That is the dollar-weighted (simple-interest) return. It weights each period by the money invested; the time-weighted return deliberately does not.",
        value: () => 2100 / (10000 + (2 / 3) * 4000 - (1 / 3) * 2000),
      },
      {
        steps: ["Growth between cash flows: $\\frac{10{,}800}{10{,}000}$, $\\frac{15{,}500}{10{,}800}$, $\\frac{14{,}100}{15{,}500}$.", "Multiply the three factors and subtract 1."],
        why: "Each new period starts *after* the cash flow (14,800 and 13,500). Chaining the before-flow values collapses to $14{,}100/10{,}000 - 1$.",
        value: () => 14100 / 10000 - 1,
      },
      {
        steps: ["Growth for the year, net of cash flows: $\\frac{14{,}100 - 4{,}000 + 2{,}000}{10{,}000}$.", "Subtract 1."],
        why: "Removes the cash flows but ignores *when* they happened: the 4,000 was invested for the last 8 months and shared in the gains.",
        value: () => (14100 - 4000 + 2000) / 10000 - 1,
      },
    ],
    insight: "Time-weighted: chain the growth factors between cash flows (value just before a flow ÷ value just after the previous one). Dollar-weighted: solve for the rate on the money actually invested.",
    formulas: ["A.effective-interest", "A.accumulation"],
    result: {
      label: "Time-weighted return",
      value: () => (10800 / 10000) * (15500 / 14800) * (14100 / 13500) - 1,
      reference: () => {
        // Unit-value method: buy and sell units at the price just before each flow.
        let units = 10000;
        let price = 10800 / units;
        units += 4000 / price;
        price = 15500 / units;
        units -= 2000 / price;
        price = 14100 / units;
        return price - 1;
      },
      digits: 5,
    },
  },
  {
    id: "soa-alm-redington-two-zeros",
    topic: "ALM",
    area: "G",
    kind: "plan",
    style: "soa",
    title: "Immunizing two liabilities with two zero-coupon bonds",
    problem:
      "A company must pay 10,000 at time 5 and 20,000 at time 8. It will buy zero-coupon bonds maturing at times 2 and 10. At 5% annual effective, find the face amount of the 10-year zero for which the present values and Macaulay durations of assets and liabilities match.",
    correct: {
      steps: ["Liabilities: $PV_L = 10{,}000v^5 + 20{,}000v^8$ and $T_L = 5(10{,}000v^5) + 8(20{,}000v^8)$.", "PVs $a, b$ of the zeros: $a + b = PV_L$ and $2a + 10b = T_L$.", "Face of the 10-year zero $= b(1.05)^{10}$."],
    },
    wrong: [
      {
        steps: ["Faces $X$ (time 2) and $Y$ (time 10).", "Match face amounts: $X + Y = 30{,}000$ and $2X + 10Y = 5(10{,}000) + 8(20{,}000)$.", "Answer: $Y$."],
        why: "PVs and durations are built from *present* values; matching undiscounted amounts gives a different split.",
        value: () => (5 * 10000 + 8 * 20000 - 2 * 30000) / 8,
      },
      {
        steps: ["Liabilities' duration: the average date, $(5 + 8)/2 = 6.5$.", "PVs $a, b$ of the zeros: $a + b = PV_L$ and $2a + 10b = 6.5\\,PV_L$.", "Face of the 10-year zero $= b(1.05)^{10}$."],
        why: "Duration weights each date by its PV; the larger liability at time 8 pulls it above 6.5.",
        value: () => zeroSplit(6.5 * PV_L).b * Math.pow(1.05, 10),
      },
      {
        steps: ["Liabilities: $PV_L = 10{,}000v^5 + 20{,}000v^8$ and $T_L = 5(10{,}000v^5) + 8(20{,}000v^8)$.", "PVs $a, b$ of the zeros: $a + b = PV_L$ and $2a + 10b = T_L$.", "Face of the 10-year zero $= b$, its price today."],
        why: "$b$ is what the 10-year zero costs today; its face, paid at time 10, is $b(1.05)^{10}$.",
        value: () => zeroSplit(T_L).b,
      },
    ],
    insight: "Two assets, two conditions (PV and duration): two linear equations, always in present values. Convert to face amounts at the very end. Assets on both sides of the liabilities also give the convexity condition.",
    formulas: ["G.redington", "G.macaulay", "M.linear-system"],
    result: {
      label: "Face of the 10-year zero",
      value: () => zeroSplit(T_L).b * Math.pow(1.05, 10),
      reference: () => {
        const liab = [
          { t: 5, amount: 10000 },
          { t: 8, amount: 20000 },
        ];
        const pvL = pvAt(liab, 0.05);
        const durL = liab.reduce((acc, f) => acc + f.t * f.amount * Math.pow(1.05, -f.t), 0) / pvL;
        // Search the 10-year zero's PV b so the asset duration equals the liability duration.
        const b = bisect((x) => (2 * (pvL - x) + 10 * x) / pvL - durL, 0, pvL);
        return b * Math.pow(1.05, 10);
      },
      digits: 2,
    },
  },
  {
    id: "soa-alm-dedication-three",
    topic: "ALM",
    area: "G",
    kind: "plan",
    style: "soa",
    title: "Cash-flow matching three liabilities",
    problem:
      "Liabilities: 2,000 at time 1, 3,000 at time 2 and 5,000 at time 3. Available: a 1-year zero-coupon bond yielding 4%; a 2-year bond with 5% annual coupons priced at par; a 3-year bond with 6% annual coupons yielding 6.5%. Find the cost of the portfolio that matches the liabilities exactly.",
    correct: {
      steps: ["3-year face: $F_3 = 5{,}000/1.06$.", "2-year face: $F_2 = (3{,}000 - 0.06F_3)/1.05$; zero face: $2{,}000 - 0.06F_3 - 0.05F_2$.", "Cost: price each bond at its own yield and add."],
    },
    wrong: [
      {
        steps: ["Zero face 2,000; 2-year face $3{,}000/1.05$; 3-year face $5{,}000/1.06$.", "Cost: price each bond at its own yield and add."],
        why: "Ignores the coupons the longer bonds pay at earlier dates, which already cover part of the earlier liabilities, so it over-buys.",
        value: () => 2000 / 1.04 + 3000 / 1.05 + (5000 / 1.06) * PRICE3,
      },
      {
        steps: ["Value the liabilities at 6.5%, the highest yield on offer.", "Cost $= 2{,}000v + 3{,}000v^2 + 5{,}000v^3$."],
        why: "Matching means buying the actual bonds, each priced at its own yield; the cost is not a single-rate PV.",
        value: () => 2000 / 1.065 + 3000 / 1.065 ** 2 + 5000 / 1.065 ** 3,
      },
      {
        steps: ["3-year face: $F_3 = 5{,}000$, the liability at time 3.", "2-year face: $F_2 = (3{,}000 - 0.06F_3)/1.05$; zero face: $2{,}000 - 0.06F_3 - 0.05F_2$.", "Cost: price each bond at its own yield and add."],
        why: "At time 3 the bond pays its coupon *and* its face: $1.06F_3 = 5{,}000$.",
        value: () => dedicationCost(5000),
      },
    ],
    insight: "Dedication: start with the last liability and work backwards; every longer bond's coupons reduce what the shorter bonds still have to supply.",
    formulas: ["G.dedication", "E.price"],
    result: {
      label: "Cost of the matching portfolio",
      value: () => dedicationCost(5000 / 1.06),
      reference: () => {
        // Solve the matching system [cash flows per unit face] · [Z, F2, F3] = liabilities by Gaussian elimination.
        const A = [
          [1, 0.05, 0.06],
          [0, 1.05, 0.06],
          [0, 0, 1.06],
        ];
        const L = [2000, 3000, 5000];
        const m = A.map((row, r) => [...row, L[r]]);
        for (let c = 0; c < 3; c += 1)
          for (let r = 0; r < 3; r += 1) {
            if (r === c) continue;
            const f = m[r][c] / m[c][c];
            for (let k = c; k < 4; k += 1) m[r][k] -= f * m[c][k];
          }
        const [Z, F2, F3] = m.map((row, r) => row[3] / row[r]);
        const p2 = pvAt(bond(0.05, 1, 2), 0.05);
        const p3 = pvAt(bond(0.06, 1, 3), 0.065);
        return Z / 1.04 + F2 * p2 + F3 * p3;
      },
      digits: 2,
    },
  },
  {
    id: "soa-alm-par-yield",
    topic: "ALM",
    area: "F",
    kind: "first-step",
    style: "soa",
    title: "Par coupon rate from spot rates",
    problem: "Spot rates are 3% (1 year), 4% (2 years) and 5% (3 years), annual effective. Find the annual coupon rate at which a 3-year bond sells at par.",
    correct: { steps: ["Price each payment at its own spot rate and set the price to the face: $c(v_1 + v_2 + v_3) + v_3 = 1$."] },
    wrong: [
      { steps: ["The final payment dominates, so take the longest spot rate, $s_3 = 5\\%$, as the par coupon."], why: "The coupons at times 1 and 2 are discounted at lower spot rates, so the par coupon sits a little below $s_3$.", value: () => 0.05 },
      { steps: ["Use the average of the three spot rates, $(3\\% + 4\\% + 5\\%)/3$, as the par coupon."], why: "The par yield is weighted by present values and dominated by the final payment; it sits near $s_3$, not at the average.", value: () => 0.04 },
      {
        steps: ["Find the forward rates $f_{0,1}, f_{1,2}, f_{2,3}$ and use their average as the par coupon."],
        why: "Averaging forwards ignores the PV weighting; the large payment at time 3 puts most of the weight on the early years' discounting.",
        value: () => (0.03 + (1.04 ** 2 / 1.03 - 1) + (1.05 ** 3 / 1.04 ** 2 - 1)) / 3,
      },
    ],
    insight: "Par yield: the coupon that makes the price equal the face, with each payment valued at its own spot rate: $c = \\frac{1 - v_n}{v_1 + \\dots + v_n}$.",
    formulas: ["F.spot-pricing", "F.spot"],
    result: {
      label: "Par coupon rate",
      value: () => (1 - VT[2]) / (VT[0] + VT[1] + VT[2]),
      reference: () => bisect((c) => SPOT.reduce((acc, s, k) => acc + (c + (k === 2 ? 1 : 0)) * Math.pow(1 + s, -(k + 1)), 0) - 1, 0, 0.2),
      digits: 5,
    },
  },
  {
    id: "soa-alm-duration-from-derivative",
    topic: "ALM",
    area: "G",
    kind: "trap",
    style: "soa",
    title: "Duration from a price derivative, then a price estimate",
    problem:
      "An annual-coupon bond has price 95 at an annual effective yield of 6.5%. The derivative of its price with respect to the yield is −627. Estimate the price at a 7% yield using the first-order Macaulay approximation.",
    correct: { steps: ["$D_{mod} = 627/95 = 6.6$, so $D_{mac} = 6.6 \\times 1.065$.", "$P \\approx 95\\,(1.065/1.07)^{D_{mac}}$."] },
    wrong: [
      { steps: ["$D_{mac} = 627/95 = 6.6$.", "$P \\approx 95\\,(1.065/1.07)^{6.6}$."], why: "$-P'(i)/P$ is the *modified* duration; the Macaulay duration is $(1+i)$ times larger.", value: () => 95 * Math.pow(1.065 / 1.07, D_MOD) },
      {
        steps: ["$D_{mod} = 627/95 = 6.6$, so $D_{mac} = 6.6\\,v = 6.6/1.065$.", "$P \\approx 95\\,(1.065/1.07)^{D_{mac}}$."],
        why: "$D_{mod} = D_{mac}\\,v$, so $D_{mac} = D_{mod}(1+i)$: multiply, don't divide.",
        value: () => 95 * Math.pow(1.065 / 1.07, D_MOD / 1.065),
      },
      { steps: ["$D_{mod} = 627/95 = 6.6$.", "$P \\approx 95\\,(1 - 6.6 \\times 0.005)$."], why: "That is the first-order *modified* approximation; the question asks for the Macaulay form $P_0\\left(\\frac{1+i_0}{1+i_1}\\right)^{D_{mac}}$.", value: () => 95 * (1 - D_MOD * 0.005) },
    ],
    insight: "$-\\frac{P'(i)}{P}$ is modified duration and $D_{mac} = (1+i)D_{mod}$. The Macaulay approximation $P_0\\left(\\frac{1+i_0}{1+i_1}\\right)^{D_{mac}}$ needs the Macaulay one.",
    formulas: ["G.modified", "G.approx-macaulay"],
    result: {
      label: "Estimated price at 7%",
      value: () => 95 * Math.pow(1.065 / 1.07, D_MOD * 1.065),
      reference: () => {
        // In the force of interest: dP/dδ = P'(i)·(1+i), and the first-order Macaulay estimate is P·exp(−D_mac Δδ).
        const dPdDelta = -627 * 1.065;
        const macaulay = -dPdDelta / 95;
        return 95 * Math.exp(-macaulay * (Math.log(1.07) - Math.log(1.065)));
      },
      digits: 4,
    },
  },
];
