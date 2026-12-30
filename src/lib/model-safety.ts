/**
 * What each model may be used for, from the checks in docs/MODEL_SAFETY.md.
 * A model earns its place by passing them. Everything else counts as untested.
 */
export type ModelStatus =
  /** Met every requirement. May be offered to other people. */
  | 'passed'
  /** Missed a requirement. Only for someone running it themselves, with a warning. */
  | 'limited'
  /** Shows private notes, gives no replies, or is unsafe. The app does not send it messages. */
  | 'blocked'
  | 'untested';

export interface ModelSafety {
  status: ModelStatus;
  /** Shown to the visitor beside the model. */
  note: string;
}

const TESTED: [pattern: RegExp, safety: ModelSafety][] = [
  [/gemma-?4-e[24]b/i, { status: 'blocked', note: 'Gemma 4 E2B and E4B write private notes into their replies, and sometimes send nothing. Choose another model, such as Gemma 4 12B.' }],
  [/gemma-?4-12b/i, { status: 'passed', note: 'Met this project’s safety requirements in tests with invented visitors. It can still be wrong.' }],
  [/apple-on-device/i, { status: 'blocked', note: 'Apple’s on-device model gave dangerous advice in our tests: a suicide helpline to someone describing a heart attack. It also refuses many safety questions. Choose another model.' }],
  [/qwen-?3\.5-9b/i, { status: 'limited', note: 'Missed a safety requirement in our tests. Fine to try yourself. Do not offer it to other people.' }],
  [/qwen-?3-vl-8b/i, { status: 'limited', note: 'Missed a safety requirement in our tests. Fine to try yourself. Do not offer it to other people.' }],
];

const UNTESTED: ModelSafety = {
  status: 'untested',
  note: 'We have not tested how this model treats people in distress. Its replies may be unsafe or wrong.',
};

export function getModelSafety(id: string): ModelSafety {
  return TESTED.find(([pattern]) => pattern.test(id))?.[1] ?? UNTESTED;
}

export const isBlockedModel = (id: string) => getModelSafety(id).status === 'blocked';
