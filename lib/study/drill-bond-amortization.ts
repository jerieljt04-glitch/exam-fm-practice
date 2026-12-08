/**
 * Formula drill, third bank: the amortization method applied to bonds — the
 * "Bond amortization" box of the TIA sheet (E.1, p. 11) and ACTEX's "Premium
 * amortized". A bond is a loan: book value ↔ outstanding balance, coupon ↔
 * payment, write-down / write-up ↔ principal repaid. These items drill the
 * recalls that analogy needs: the book-value recursion, interest earned,
 * write-downs and write-ups in closed form, how write-downs grow, block sums,
 * and the totals over the bond's life.
 *
 * Same contract as `drill.ts`: each item's `reference` is computed
 * independently — book values as the present value of the flows still to
 * come, summed term by term — and the correct form must match it while every
 * near-miss differs (scripts/tests/study.test.ts).
 */
import { an, sdue, sn, v } from "../engine/finance";
import type { DrillItem } from "./drill";

type S = Record<string, number>;

// ---------------------------------------------------------------- independent helpers

const sum = (a: number, b: number, fn: (k: number) => number): number => {
  let total = 0;
  for (let k = a; k <= b; k += 1) total += fn(k);
  return total;
};

/**
 * Book value just after coupon t of an annual-coupon bond: the PV, at the
 * purchase yield, of every flow still to come, added one by one.
 */
const pvLeft = (s: S, t: number) => sum(t + 1, s.n, (k) => (s.F * s.r + (k === s.n ? s.C : 0)) * Math.pow(1 + s.i, -(k - t)));
/** Write-down (positive) or write-up (negative) at coupon t: the fall in book value. */
const change = (s: S, t: number) => pvLeft(s, t - 1) - pvLeft(s, t);

/** Book value after t coupons by the amortization recursion BV ← BV(1+i) − Fr (used inside correct forms that start from BV). */
const bvRecursion = (s: S, t: number) => {
  let bv = pvLeft(s, 0);
  for (let k = 1; k <= t; k += 1) bv = bv * (1 + s.i) - s.F * s.r;
  return bv;
};

/** Semiannual bond, N half-year coupons, nominal coupon rate r2 and nominal yield i2: book value after coupon t, term by term. */
const pvLeftHalf = (s: S, t: number) => {
  const j = s.i2 / 2;
  return sum(t + 1, s.N, (k) => ((s.F * s.r2) / 2 + (k === s.N ? s.C : 0)) * Math.pow(1 + j, -(k - t)));
};

const AN = (n: string) => `a_{\\overline{${n}|}}`;
const SN = (n: string) => `s_{\\overline{${n}|}}`;
const SDN = (n: string) => `\\ddot s_{\\overline{${n}|}}`;

/** Premium bond (Fr = 80 > Ci = 63), redeemable above face. */
const PREMIUM: S = { F: 1000, r: 0.08, C: 1050, n: 12, i: 0.06, t: 5 };
/** Discount bond (Fr = 50 < Ci = 77), redeemable above face. */
const DISCOUNT: S = { F: 1000, r: 0.05, C: 1100, n: 10, i: 0.07, t: 4 };

const FOCUS = ["bond-amortization"] as DrillItem["focus"];

export const BOND_AMORTIZATION_DRILL_ITEMS: DrillItem[] = [
  {
    id: "bond-bv-recursion",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "A bond bought to yield $i$ per period. Its book value just after coupon $t$, from the book value $BV_{t-1}$ one period earlier.",
    correct: { latex: "BV_t = BV_{t-1}(1+i) - Fr", f: (s) => bvRecursion(s, s.t - 1) * (1 + s.i) - s.F * s.r },
    wrong: [
      { latex: "BV_t = BV_{t-1} - Fr", why: "Takes the whole coupon off. Part of the coupon is the interest earned, $i\\,BV_{t-1}$; only the rest, $Fr - i\\,BV_{t-1}$, reduces book value.", f: (s) => bvRecursion(s, s.t - 1) - s.F * s.r },
      { latex: "BV_t = (BV_{t-1} - Fr)(1+i)", why: "Takes the coupon off before interest accrues. Coupons are paid at the *end* of the period, after a full period of interest.", f: (s) => (bvRecursion(s, s.t - 1) - s.F * s.r) * (1 + s.i) },
      { latex: "BV_t = BV_{t-1}(1+i) - Ci", why: "$Ci$ is the interest the yield asks for on $C$. The bond actually pays $Fr$, and that is what comes off.", f: (s) => bvRecursion(s, s.t - 1) * (1 + s.i) - s.C * s.i },
    ],
    hook: "The loan recursion $OB_t = OB_{t-1}(1+i) - R$ with the coupon $Fr$ as the payment. Equivalently $BV_t = BV_{t-1} - (\\text{write-down}_t)$.",
    sample: PREMIUM,
    reference: (s) => pvLeft(s, s.t),
  },
  {
    id: "bond-writedown-from-bv",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "A bond bought at a premium. The premium written down at coupon $t$, from the book value $BV_{t-1}$ at the start of that period.",
    correct: { latex: "Fr - i\\,BV_{t-1}", f: (s) => s.F * s.r - s.i * bvRecursion(s, s.t - 1) },
    wrong: [
      { latex: "Fr - i\\,BV_{t}", why: "Interest is earned on the book value at the *start* of the period, $BV_{t-1}$.", f: (s) => s.F * s.r - s.i * bvRecursion(s, s.t) },
      { latex: "Fr - i\\,P", why: "Uses the price, which is right only for the first coupon. Book value falls, so interest earned falls and later write-downs are larger.", f: (s) => s.F * s.r - s.i * pvLeft(s, 0) },
      { latex: "Fr - Ci", why: "That treats book value as if it were $C$ all along; it never changes. The actual write-down is $(Fr - Ci)v^{n-t+1}$, smaller than $Fr - Ci$.", f: (s) => s.F * s.r - s.C * s.i },
    ],
    hook: "TIA: $P_t = Fr - I_t$ with $I_t = BV_{t-1}\\,i$. It is the loan's “principal = payment − interest”.",
    sample: PREMIUM,
    reference: (s) => change(s, s.t),
  },
  {
    id: "bond-writedown-growth",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "The premium written down at coupon $t$ is $W_t$ (yield $i$ per period). The amount written down at coupon $t + k$.",
    correct: { latex: "W_{t+k} = W_t(1+i)^k", f: (s) => change(s, s.t) * Math.pow(1 + s.i, s.k) },
    wrong: [
      { latex: "W_{t+k} = W_t\\,v^k", why: "Write-downs *grow* toward maturity, as book value approaches $C$ and the interest earned falls.", f: (s) => change(s, s.t) * v(s.i, s.k) },
      { latex: "W_{t+k} = W_t(1+ki)", why: "Simple growth. Write-downs grow geometrically, exactly like the principal parts of a loan.", f: (s) => change(s, s.t) * (1 + s.k * s.i) },
      { latex: "W_{t+k} = W_t(1+g)^k", why: "They grow at the *yield* $i$, the rate at which book value earns interest, not at the coupon rate $g = Fr/C$.", f: (s) => change(s, s.t) * Math.pow(1 + (s.F * s.r) / s.C, s.k) },
    ],
    hook: "TIA: $P_{t+k} = P_t(1+i)^k$. Given two write-downs, their ratio is $(1+i)^{\\text{gap}}$, which finds $i$.",
    sample: { ...PREMIUM, k: 4 },
    reference: (s) => change(s, s.t + s.k),
  },
  {
    id: "bond-interest-earned-premium",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "A premium bond ($Fr > Ci$) with $n$ coupons. The interest earned in coupon $t$, in closed form.",
    correct: { latex: "I_t = Fr - (Fr - Ci)\\,v^{n-t+1}", f: (s) => s.F * s.r - (s.F * s.r - s.C * s.i) * v(s.i, s.n - s.t + 1) },
    wrong: [
      { latex: "I_t = Fr\\left(1 - v^{n-t+1}\\right)", why: "The loan formula $R(1 - v^{n-t+1})$ copied over. A bond also pays $C$ at the end, so only the *excess* $Fr - Ci$ is discounted.", f: (s) => s.F * s.r * (1 - v(s.i, s.n - s.t + 1)) },
      { latex: "I_t = Fr - (Fr - Ci)\\,v^{n-t}", why: "Off by one: that is the interest in coupon $t + 1$.", f: (s) => s.F * s.r - (s.F * s.r - s.C * s.i) * v(s.i, s.n - s.t) },
      { latex: "I_t = Ci + (Fr - Ci)\\,v^{n-t+1}", why: "Interest earned is $Ci$ plus the part of the excess that is *not* written down: $Ci + (Fr - Ci)(1 - v^{n-t+1})$.", f: (s) => s.C * s.i + (s.F * s.r - s.C * s.i) * v(s.i, s.n - s.t + 1) },
    ],
    hook: "Interest earned = coupon − write-down. Check $t = n$: $Fr - (Fr - Ci)v$.",
    sample: PREMIUM,
    reference: (s) => s.i * pvLeft(s, s.t - 1),
  },
  {
    id: "bond-interest-earned-discount",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "A discount bond ($Fr < Ci$) with $n$ coupons. The interest earned in coupon $t$.",
    correct: { latex: "I_t = Fr + (Ci - Fr)\\,v^{n-t+1}", f: (s) => s.F * s.r + (s.C * s.i - s.F * s.r) * v(s.i, s.n - s.t + 1) },
    wrong: [
      { latex: "I_t = Fr - (Ci - Fr)\\,v^{n-t+1}", why: "For a discount bond the write-up is *added*: interest earned is more than the coupon, because book value climbs to $C$.", f: (s) => s.F * s.r - (s.C * s.i - s.F * s.r) * v(s.i, s.n - s.t + 1) },
      { latex: "I_t = Ci", why: "Interest earned is $i$ times the book value, which stays below $C$ until maturity, so it is less than $Ci$.", f: (s) => s.C * s.i },
      { latex: "I_t = Fr + (Ci - Fr)\\,v^{t}", why: "Counts from the start. Write-ups grow toward maturity, so the exponent counts coupons from the *end*: $n - t + 1$.", f: (s) => s.F * s.r + (s.C * s.i - s.F * s.r) * v(s.i, s.t) },
    ],
    hook: "Discount bond: interest earned = coupon + write-up, and the write-up is $(Ci - Fr)v^{n-t+1}$.",
    sample: DISCOUNT,
    reference: (s) => s.i * pvLeft(s, s.t - 1),
  },
  {
    id: "bond-bv-premium-form",
    formula: "E.book-value",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "The book value just after coupon $t$, written in premium/discount form.",
    correct: { latex: `BV_t = C + (Fr - Ci)\\,${AN("n-t")}`, f: (s) => s.C + (s.F * s.r - s.C * s.i) * an(s.n - s.t, s.i) },
    wrong: [
      { latex: `BV_t = C + (Fr - Ci)\\,${AN("n-t+1")}`, why: "Counts the coupon just paid; that is $BV_{t-1}$.", f: (s) => s.C + (s.F * s.r - s.C * s.i) * an(s.n - s.t + 1, s.i) },
      { latex: `BV_t = F + (Fr - Ci)\\,${AN("n-t")}`, why: "The book value heads for the redemption value $C$, not the face $F$.", f: (s) => s.F + (s.F * s.r - s.C * s.i) * an(s.n - s.t, s.i) },
      { latex: "BV_t = P - t\\,(Fr - Ci)", why: "Writes off equal amounts each period (straight-line). The amortization method writes off $(Fr - Ci)v^{n-k+1}$ at coupon $k$.", f: (s) => pvLeft(s, 0) - s.t * (s.F * s.r - s.C * s.i) },
    ],
    hook: "The premium still unamortized at time $t$ is $(Fr - Ci)a_{\\overline{n-t|}}$: the premium of a bond with $n - t$ coupons left.",
    sample: PREMIUM,
    reference: (s) => pvLeft(s, s.t),
  },
  {
    id: "bond-premium-from-first-writedown",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "The first coupon of a premium bond writes down $W_1$. The premium $P - C$ at purchase ($n$ coupons, yield $i$).",
    correct: { latex: `P - C = W_1\\,${SN("n")}`, f: (s) => change(s, 1) * sn(s.n, s.i) },
    wrong: [
      { latex: `P - C = W_1\\,${AN("n")}`, why: "The write-downs *grow* from $W_1$ by $(1+i)$ each coupon. They add up to $W_1(1 + (1+i) + \\dots + (1+i)^{n-1}) = W_1\\,s_{\\overline{n|}}$.", f: (s) => change(s, 1) * an(s.n, s.i) },
      { latex: "P - C = n\\,W_1", why: "Treats every write-down as equal to the first, but each is $(1+i)$ times the one before.", f: (s) => s.n * change(s, 1) },
      { latex: `P - C = W_1\\,${SDN("n")}`, why: "One factor of $(1+i)$ too many: the last write-down is $W_1(1+i)^{n-1}$.", f: (s) => change(s, 1) * sdue(s.n, s.i) },
    ],
    hook: "All the write-downs together remove the whole premium: $\\sum W_t = P - C$. They form a geometric series that starts at $W_1 = (Fr - Ci)v^n$.",
    sample: PREMIUM,
    reference: (s) => pvLeft(s, 0) - s.C,
  },
  {
    id: "bond-bv-from-first-writedown",
    formula: "E.book-value",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "A premium bond bought for $P$ whose first write-down is $W_1$. Its book value just after coupon $t$.",
    correct: { latex: `BV_t = P - W_1\\,${SN("t")}`, f: (s) => pvLeft(s, 0) - change(s, 1) * sn(s.t, s.i) },
    wrong: [
      { latex: "BV_t = P - t\\,W_1", why: "Write-downs are not equal; they grow by $(1+i)$ each coupon.", f: (s) => pvLeft(s, 0) - s.t * change(s, 1) },
      { latex: `BV_t = P - W_1\\,${AN("t")}`, why: "Discounts the write-downs, but they *grow*: $W_1, W_1(1+i), \\dots$ sum to $W_1\\,s_{\\overline{t|}}$.", f: (s) => pvLeft(s, 0) - change(s, 1) * an(s.t, s.i) },
      { latex: `BV_t = P - W_1\\,${SDN("t")}`, why: "One period too much growth: the $t$-th write-down is $W_1(1+i)^{t-1}$.", f: (s) => pvLeft(s, 0) - change(s, 1) * sdue(s.t, s.i) },
    ],
    hook: "Book value = price − premium written down so far, and the write-downs so far form a geometric series: $W_1\\,s_{\\overline{t|}}$.",
    sample: PREMIUM,
    reference: (s) => pvLeft(s, s.t),
  },
  {
    id: "bond-writedown-block",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "A premium bond with $n$ coupons. The total premium written down by coupons $a$ through $b$ (inclusive).",
    correct: { latex: `(Fr - Ci)\\left(${AN("n-a+1")} - ${AN("n-b")}\\right)`, f: (s) => (s.F * s.r - s.C * s.i) * (an(s.n - s.a + 1, s.i) - an(s.n - s.b, s.i)) },
    wrong: [
      { latex: `(Fr - Ci)\\left(${AN("n-a")} - ${AN("n-b")}\\right)`, why: "Leaves out coupon $a$. The block starts at book value $BV_{a-1} = C + (Fr - Ci)a_{\\overline{n-a+1|}}$.", f: (s) => (s.F * s.r - s.C * s.i) * (an(s.n - s.a, s.i) - an(s.n - s.b, s.i)) },
      { latex: "(b - a + 1)(Fr - Ci)", why: "Straight-line: assumes every write-down is $Fr - Ci$. Each is smaller, $(Fr - Ci)v^{n-t+1}$.", f: (s) => (s.b - s.a + 1) * (s.F * s.r - s.C * s.i) },
      { latex: `(Fr - Ci)\\left(${AN("b")} - ${AN("a-1")}\\right)`, why: "Sums $v^t$ counting from the start; write-downs carry $v^{n-t+1}$, counted from the end.", f: (s) => (s.F * s.r - s.C * s.i) * (an(s.b, s.i) - an(s.a - 1, s.i)) },
    ],
    hook: "Premium written down over a block = fall in book value $= BV_{a-1} - BV_b$, the same as the principal repaid over a block of loan payments.",
    sample: { ...PREMIUM, a: 3, b: 7 },
    reference: (s) => pvLeft(s, s.a - 1) - pvLeft(s, s.b),
  },
  {
    id: "bond-total-interest-life",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt: "A bond bought for $P$ pays $n$ coupons of $Fr$ and is redeemed at $C$. The total interest earned over its life, at the purchase yield.",
    correct: { latex: "nFr + C - P", f: (s) => s.n * s.F * s.r + s.C - pvLeft(s, 0) },
    wrong: [
      { latex: "nFr", why: "Only the coupons. For a premium bond the loss $P - C$ reduces the interest earned; for a discount bond the gain $C - P$ adds to it.", f: (s) => s.n * s.F * s.r },
      { latex: "nFr + P - C", why: "Sign reversed: paying more than $C$ *reduces* the interest earned.", f: (s) => s.n * s.F * s.r + pvLeft(s, 0) - s.C },
      { latex: "nFr + F - P", why: "The bond repays $C$, not $F$. The gain or loss is measured against the redemption value.", f: (s) => s.n * s.F * s.r + s.F - pvLeft(s, 0) },
    ],
    hook: "Like a loan: total interest = everything received − what was paid out, $(nFr + C) - P$. The write-downs sum to $P - C$.",
    sample: PREMIUM,
    reference: (s) => sum(1, s.n, (t) => s.i * pvLeft(s, t - 1)),
  },
  {
    id: "bond-writedown-semiannual",
    formula: "E.bond-amortization",
    area: "E",
    topic: "BONDS",
    focus: FOCUS,
    prompt:
      "A bond pays coupons every half-year at a nominal annual rate $r^{(2)}$ and is bought at a nominal annual yield $i^{(2)}$, both convertible semiannually, with $N$ coupons in all. The premium written down at coupon $t$.",
    correct: {
      latex: "\\left(\\tfrac{F r^{(2)}}{2} - \\tfrac{C i^{(2)}}{2}\\right) v_j^{\\,N-t+1},\\quad j = \\tfrac{i^{(2)}}{2}",
      f: (s) => ((s.F * s.r2) / 2 - (s.C * s.i2) / 2) * Math.pow(1 + s.i2 / 2, -(s.N - s.t + 1)),
    },
    wrong: [
      {
        latex: "\\left(F r^{(2)} - C i^{(2)}\\right) v_j^{\\,N-t+1},\\quad j = \\tfrac{i^{(2)}}{2}",
        why: "Uses a year's coupon and a year's interest in a half-year period. Each half-year pays $Fr^{(2)}/2$ and the yield asks for $Ci^{(2)}/2$.",
        f: (s) => (s.F * s.r2 - s.C * s.i2) * Math.pow(1 + s.i2 / 2, -(s.N - s.t + 1)),
      },
      {
        latex: "\\left(\\tfrac{F r^{(2)}}{2} - \\tfrac{C i^{(2)}}{2}\\right) v_{i^{(2)}}^{\\,N-t+1}",
        why: "Discounts each half-year at the nominal *annual* rate; the rate per coupon period is $j = i^{(2)}/2$.",
        f: (s) => ((s.F * s.r2) / 2 - (s.C * s.i2) / 2) * Math.pow(1 + s.i2, -(s.N - s.t + 1)),
      },
      {
        latex: "\\left(\\tfrac{F r^{(2)}}{2} - \\tfrac{C i^{(2)}}{2}\\right) v_j^{\\,(N-t+1)/2},\\quad j = \\tfrac{i^{(2)}}{2}",
        why: "Counts years instead of coupon periods. Coupon $t$ is $N - t + 1$ *half-years* from the end, and $j$ is a half-year rate.",
        f: (s) => ((s.F * s.r2) / 2 - (s.C * s.i2) / 2) * Math.pow(1 + s.i2 / 2, -(s.N - s.t + 1) / 2),
      },
    ],
    hook: "Work in coupon periods: coupon $Fr^{(2)}/2$, yield $j = i^{(2)}/2$, $N$ periods. Then it is the usual $(Fr - Ci)v^{n-t+1}$ per period.",
    sample: { F: 1000, C: 1000, r2: 0.09, i2: 0.07, N: 20, t: 7 },
    reference: (s) => pvLeftHalf(s, s.t - 1) - pvLeftHalf(s, s.t),
  },
];
