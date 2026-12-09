# The Mixed mock: built like a real sitting

The **Mixed** exam profile used to draw a random level for every slot. One mock could carry two
Challenge items and the next eight, and about a quarter of the paper was conceptual. It is now
built to a fixed shape, `EXAM_BLUEPRINT` in `lib/engine/session.ts`. That constant is the only
place the figures are set.

| | Real Exam FM (evidence below) | Mixed mock |
| --- | --- | --- |
| Length | 30 multiple-choice questions in 2.5 hours, about 5 minutes each | 30 questions, same timer |
| Topics | TVM 10%, annuities 25%, loans 20%, bonds 20%, cash flows / portfolios / ALM 25% | 3 / 7 / 6 / 6 / 8 |
| Difficulty | Mostly direct application; a minority of multi-step or inverse items; a few hard ones | 17 SOA-standard, 9 Advanced, 4 Challenge, no Elite |
| Hard items | "Basic principles in complex scenarios", not trap after trap | Challenge and Advanced slots spread over the topics by weight; no topic gets more than 2 Challenge items |
| Style | Overwhelmingly "Calculate …" | About 4 of 30 conceptual or statement items (10–17%) |

For other session lengths the level counts scale with the shares by largest remainder
(`blueprintLevelCounts`). Concept Practice keeps its own Mixed draw (`MIXED_CONCEPT_LEVELS`).

## What the evidence says

No source publishes the difficulty mix of the live exam. The SOA does not, and every prep vendor
describes its own scale. What follows comes from the vendors' public pages, student reviews and the
SOA's results releases. The blueprint is an informed estimate from these sources, not an SOA
specification.

- **Format and weights.** Coaching Actuaries gives 30 computer-based multiple-choice questions in
  2.5 hours. It lists course weights of TVM 10%, annuities 25%, loans 20%, bonds 20% and general cash
  flows, portfolios and immunization 25%
  ([CA exam information](https://www.coachingactuaries.com/exam-fm/soa-exam-fm-information),
  [CA FAQ](https://www.coachingactuaries.com/exam-fm/faq)). The app's 3/7/6/6/8 split already
  matched these weights.
- **Pass mark and pass rate.** In June 2026, 981 of 2,132 candidates passed: a raw pass rate of
  46.0% and an effective rate of 54.6%, against a pass mark of about 71% correct
  ([SOA June 2026 FM results](https://www.soa.org/globalassets/assets/files/exam-results/2026/edu-2026-06-fm-percents-h2hhnwwb.pdf);
  history at [actuary.info](https://actuary.info/exam-pass-rates/soa-exam-fm/)). A pass therefore
  allows about 8 or 9 wrong answers out of 30. The paper is passable by solid preparation, not built
  so that only a few candidates finish.
- **What the hard questions look like.** Coaching Actuaries writes that the hardest FM questions
  "test your deep understanding of core financial mathematics concepts" and evaluate "your ability
  to apply basic principles in complex scenarios"
  ([CA, hardest practice questions](https://www.coachingactuaries.com/blog/study-tips/how-to-tackle-the-hardest-practice-questions-for-exam-fm)).
  It calls FM "all about practical application"
  ([CA, what makes FM different](https://www.coachingactuaries.com/blog/study-tips/what-makes-exam-fm-different-exclusive-insights-on-how-to-prepare)).
  So the Challenge slots are hard because of structure, and Elite items, which are long
  multi-stage builds, are left out.
- **Earned Level.** Coaching Actuaries' Adapt reports that 96% of 2024 survey respondents who
  reached Earned Level 5.5 or higher passed FM
  ([CA, practice to pass](https://www.coachingactuaries.com/practice-to-pass)). This figure is
  self-reported and conditioned on reaching EL 5.5. Forum advice commonly suggests reaching EL 6–7 before sitting
  (anecdotal). That suggests the live paper sits a little below the level people train at. The Mixed profile
  keeps its "EL 4–6" target label.
- **TIA and other vendors.** A UCSB student who passed FM first time found TIA's practice exams
  "pretty much on par with the actual exams …, if not slightly harder in certain aspects". They also
  found some TIA level-5 derivations harder than anything they met on the real exam
  ([UCSB, using TIA](https://ucsb-actuarial-projects.github.io/MichaelLiPost.html)). UCLA's Bruin
  Actuarial Society rates TIA's problems "of similar or higher difficulty than the actual exams" and
  ASM's as "very similar"
  ([UCLA BAS exam prep](https://www.math.ucla.edu/~actuary/examPrep.html)). Older Florida
  student reviews are split between "very difficult" and "felt very prepared"
  ([UF FASS reviews](https://archived.stat.ufl.edu/fass/examfm-2.htm)).
- **Practice runs harder than the exam.** FreeFellow, another vendor, argues that practice "usually
  ends up a notch or two harder than the real exam". It adds that "if nearly every question hinges on
  a hidden trap, you're practicing for a different exam"
  ([FreeFellow](https://freefellow.org/blog/practice-questions-harder-than-real-exam/)). This is
  opinion, not data, but it agrees with the reviews above.
- **Background.** [AnalystPrep's FM guide](https://analystprep.com/blog/soa-exam-fm-financial-mathematics/),
  [CA on the role of practice exams](https://www.coachingactuaries.com/blog/study-tips/the-role-of-practice-exams-in-securing-success-in-exam-fm),
  and an [Actuarial Outpost thread on recent FM difficulty](http://www.actuary.ca/actuarial_discussion_forum/showthread.php?t=184070).

**Reading.** Most of a sitting is direct application of one or two formulas. Roughly a third of
the paper needs an inverse solve, two dates or two ideas combined. A handful of items are genuinely
hard, and they come from structure rather than from traps or heavy arithmetic. Hence 17 / 9 / 4.

## Measured effect

Six successive Mixed mocks for one simulated student, with the app's own history-aware selection.
Minutes are estimated from each item's time band (2.5 / 4.5 / 7.5 / 10).

| | Challenge items per mock | Conceptual items | Estimated minutes | Templates repeated in mocks 4 / 5 / 6 |
| --- | --- | --- | --- | --- |
| Before | 2 to 8 | 8 | — | 3 / 11 / 18 |
| Blueprint only | 4 every time | 4 | 145–158 | 6 / 20 / 24 |
| Blueprint + exam-shaped bank | 4 every time | 4 | 143–161 (real: 150) | 0 / 8 / 20 |

The blueprint alone made repeats worse, because it needs more numerical standard and Advanced items
than the bank held. The fix was 22 new exam-shaped templates (`lib/engine/templates/exam-*.ts`).
They cover scenario types the real exam uses that the bank lacked:

- **TVM and annuities:** a(t) = 1 + kt², blocks of payments, increasing-then-level and pyramid
  annuities, payments every k years, two-rate annuities, arithmetic perpetuities, equivalent
  annuities.
- **Loans:** interest-only then amortizing, geometric and arithmetic payments, missed payments,
  quarterly loans.
- **Bonds:** call schedules with declining premiums, holding-period yield, annual-effective yield on
  semiannual bonds, redemption premiums.
- **ALM:** dollar- and time-weighted returns, the yield actually earned with reinvestment, first-order
  price approximations, market-value portfolio duration and rebalancing, annuity duration.

Each template has two or three cases, so a returning template shows a different scenario. Each is
offered at SOA-standard (direct question) and Advanced (inverse or multi-stage) level. Every
template level builds on every seed tried. Each question passes the usual checks: independent model,
four catalogued misconceptions as distractors, and KaTeX. SymPy re-derives them in `npm test`.

## Tests

`scripts/tests/session.test.ts` checks the following for five seeds:

- a Mixed mock has exactly 17 / 9 / 4 / 0 items at levels 1–4;
- its conceptual share is inside the band;
- no topic holds more than two Challenge items;
- the 3/7/6/6/8 topic split holds and no template repeats.

The repeat-mocks test now covers Mixed as well. A further check confirms that every exam-shaped
template offers more than one case.

## Changing it

Edit `EXAM_BLUEPRINT` in `lib/engine/session.ts`, which holds the level shares and the conceptual
band. Also update the profile summary in `lib/engine/mock-profiles.ts` and the counts asserted in
the Mixed test.
