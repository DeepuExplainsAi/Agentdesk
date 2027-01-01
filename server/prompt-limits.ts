// AUD-04-004-A: conversation and structured prompt limits. Pure validators.
export const PASTE_ATTACHMENT_CHARS = 4_000;
export const DM_TEXT_CHARS = 20_000;
export const SIDE_QUESTION = { turns: 20, answerChars: 32_000, summaryChars: 4_000 } as const;
export const STRUCTURED_PROMPT = {
  questions: 32,
  options: 5,
  labelChars: 120,
  headerChars: 120,
  questionChars: 2_000,
  descriptionChars: 2_000,
  answersPerQuestion: 32,
  answerChars: 100_000,
} as const;

export function pastedTextIsAttachment(text: string): boolean {
  return text.length > PASTE_ATTACHMENT_CHARS;
}

export function dmTextAllowed(text: string): boolean {
  return text.length <= DM_TEXT_CHARS;
}

export function sideQuestionAllowed(input: { turns: number; answerChars: number; summaryChars: number }): boolean {
  return (
    input.turns < SIDE_QUESTION.turns &&
    input.answerChars <= SIDE_QUESTION.answerChars &&
    input.summaryChars <= SIDE_QUESTION.summaryChars
  );
}

export type StructuredQuestion = {
  header: string;
  question: string;
  kind: 'choice' | 'open';
  options: { label: string; description: string }[];
  answers: string[];
};

export function structuredPromptAllowed(input: { questions: StructuredQuestion[] }): boolean {
  const L = STRUCTURED_PROMPT;
  if (input.questions.length > L.questions) return false;
  let answerTotal = 0;
  for (const q of input.questions) {
    if (q.header.length > L.headerChars || q.question.length > L.questionChars) return false;
    if (q.kind === 'choice' && q.options.length > L.options) return false;
    for (const o of q.options) {
      if (o.label.length > L.labelChars || o.description.length > L.descriptionChars) return false;
    }
    if (q.answers.length > L.answersPerQuestion) return false;
    answerTotal += q.answers.reduce((n, a) => n + a.length, 0);
  }
  return answerTotal <= L.answerChars;
}

/** Per question: at most 32 answers. Across all questions: at most 100,000 characters of answer text in total. */
export function structuredAnswersAllowed(questions: string[][]): boolean {
  if (questions.some((answers) => answers.length > STRUCTURED_PROMPT.answersPerQuestion)) return false;
  const total = questions.reduce((sum, answers) => sum + answers.reduce((s, a) => s + a.length, 0), 0);
  return total <= STRUCTURED_PROMPT.answerChars;
}
