import type { TopicId } from "../../syllabus";
import { TOPIC_ORDER } from "../../syllabus";
import { CONCEPT_TEMPLATES } from "../concepts";
import type { AnyTemplate, ChoiceTemplate, Difficulty, QuestionTemplate } from "../types";
import { COMPOSITE_TEMPLATES } from "./composite";
import { ALM_TEMPLATES } from "./alm";
import { APPROACH_ALM_TEMPLATES } from "./approach-alm";
import { APPROACH_LOAN_BOND_TEMPLATES } from "./approach-loans-bonds";
import { APPROACH_TVM_ANNUITY_TEMPLATES } from "./approach-tvm-annuities";
import { MIXED_PV_TEMPLATES } from "./approach-mixed";
import { CURVE_INFLATION_TEMPLATES } from "./approach-curve-inflation";
import { AMORTIZATION_TEMPLATES } from "./approach-amortization";
import { ANNUITY_TEMPLATES } from "./annuities";
import { BOND_TEMPLATES } from "./bonds";
import { CHALLENGE_TEMPLATES } from "./challenge";
import { INTEGRATED_TEMPLATES } from "./integrated";
import { SINGLE_TEMPLATES } from "./single";
import { LOAN_TEMPLATES } from "./loans";
import { TVM_TEMPLATES } from "./tvm";
import { ELITE_TVM_TEMPLATES } from "./elite-tvm";
import { ELITE_ANNUITY_TEMPLATES } from "./elite-annuities";
import { ELITE_LOAN_TEMPLATES } from "./elite-loans";
import { ELITE_BOND_TEMPLATES } from "./elite-bonds";
import { ELITE_ALM_TEMPLATES } from "./elite-alm";
import { STANDARD_TVM_ANNUITY_TEMPLATES } from "./standard-tvm-annuities";
import { STANDARD_LOAN_BOND_ALM_TEMPLATES } from "./standard-loans-bonds-alm";
import { EXAM_TVM_ANNUITY_TEMPLATES } from "./exam-tvm-annuities";
import { EXAM_LOAN_BOND_TEMPLATES } from "./exam-loans-bonds";
import { EXAM_ALM_TEMPLATES } from "./exam-alm";

/** The numerical question bank: parameterised templates, each producing validated variations. */
export const TEMPLATES: QuestionTemplate[] = [
  ...TVM_TEMPLATES,
  ...ANNUITY_TEMPLATES,
  ...LOAN_TEMPLATES,
  ...BOND_TEMPLATES,
  ...ALM_TEMPLATES,
  ...INTEGRATED_TEMPLATES,
  ...SINGLE_TEMPLATES,
  ...CHALLENGE_TEMPLATES,
  // Solution-approach bank: same syllabus topics, different routes to the answer.
  ...APPROACH_TVM_ANNUITY_TEMPLATES,
  ...APPROACH_LOAN_BOND_TEMPLATES,
  ...APPROACH_ALM_TEMPLATES,
  // Mixed present values: annuities, perpetuities, rate regimes, forward curves.
  ...MIXED_PV_TEMPLATES,
  // Spot-rate and inflation families.
  ...CURVE_INFLATION_TEMPLATES,
  // Bond amortization families.
  ...AMORTIZATION_TEMPLATES,
  // Elite (level 4): four to six chained stages, several cases per template.
  ...ELITE_TVM_TEMPLATES,
  ...ELITE_ANNUITY_TEMPLATES,
  ...ELITE_LOAN_TEMPLATES,
  ...ELITE_BOND_TEMPLATES,
  ...ELITE_ALM_TEMPLATES,
  // SOA-standard multi-case bank: a returning template asks for different steps.
  ...STANDARD_TVM_ANNUITY_TEMPLATES,
  ...STANDARD_LOAN_BOND_ALM_TEMPLATES,
  // Exam-shaped bank (levels 1–2): scenario types the real-exam blueprint draws on, several cases each.
  ...EXAM_TVM_ANNUITY_TEMPLATES,
  ...EXAM_LOAN_BOND_TEMPLATES,
  ...EXAM_ALM_TEMPLATES,
];

/** Typed-option templates: Concept Practice items and composite calculation items. */
export const CHOICE_TEMPLATES: ChoiceTemplate[] = [...COMPOSITE_TEMPLATES, ...CONCEPT_TEMPLATES];

export { CONCEPT_TEMPLATES, COMPOSITE_TEMPLATES };

/** Every template in the bank, numerical and typed. */
export const ALL_TEMPLATES: AnyTemplate[] = [...TEMPLATES, ...CHOICE_TEMPLATES];

export const TEMPLATE_BY_ID: Record<string, QuestionTemplate> = Object.fromEntries(
  TEMPLATES.map((template) => [template.id, template])
);

export const ANY_TEMPLATE_BY_ID: Record<string, AnyTemplate> = Object.fromEntries(ALL_TEMPLATES.map((template) => [template.id, template]));

export function templatesFor(topic: TopicId, level: Difficulty): QuestionTemplate[] {
  return TEMPLATES.filter((template) => template.topic === topic && template.levels.includes(level));
}

/**
 * Elite (level 4) coverage: every topic has at least as many distinct Elite
 * calculation templates as the most questions an Elite mock can give it, so
 * a 30-question Elite sitting never needs to repeat a template.
 */
export const ELITE_MINIMUMS: Record<TopicId, number> = { TVM: 4, ANNUITIES: 9, LOANS: 7, BONDS: 7, ALM: 9 };

export function assertEliteCoverage(templates: readonly AnyTemplate[] = ALL_TEMPLATES): void {
  for (const topic of TOPIC_ORDER) {
    const count = templates.filter((t) => t.topic === topic && t.kind !== "choice" && t.levels.includes(4)).length;
    if (count < ELITE_MINIMUMS[topic]) throw new Error(`${topic} has ${count} Elite templates; at least ${ELITE_MINIMUMS[topic]} are needed.`);
  }
}

function assertBank(): void {
  const ids = new Set<string>();
  for (const template of ALL_TEMPLATES) {
    if (ids.has(template.id)) throw new Error(`Duplicate template id ${template.id}`);
    ids.add(template.id);
    if (!TOPIC_ORDER.includes(template.topic)) throw new Error(`${template.id} has unknown topic ${template.topic}`);
    if (!template.objective.startsWith(`${template.topic}.`)) {
      throw new Error(`${template.id}: objective ${template.objective} is outside its topic`);
    }
    if (template.kind === "choice" && template.practice === "concept" && !template.conceptFamily) {
      throw new Error(`${template.id}: a concept template needs a concept family`);
    }
  }
}

assertBank();
assertEliteCoverage();
