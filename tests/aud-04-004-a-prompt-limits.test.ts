import { it, expect } from 'vitest';
import {
  pastedTextIsAttachment,
  dmTextAllowed,
  sideQuestionAllowed,
  structuredPromptAllowed,
} from '../server/prompt-limits';

// AUD-04-004-A: conversation and prompt limits. Pasted text above 4000 characters becomes a virtual file attachment; direct
// messages up to 20000 characters; side questions 20 turns per thread, 32000 characters per answer, 4000 characters of
// earlier summary; structured prompts 32 questions, 5 options per question (open answers excepted), 120-character headers
// and labels, 2000-character questions and option descriptions, 32 answers per question, 100000 characters of answers.
it('turns pasted text above 4000 characters into an attachment', () => {
  expect(pastedTextIsAttachment('a'.repeat(4_000))).toBe(false);
  expect(pastedTextIsAttachment('a'.repeat(4_001))).toBe(true);
});

it('limits direct messages to 20000 characters', () => {
  expect(dmTextAllowed('a'.repeat(20_000))).toBe(true);
  expect(dmTextAllowed('a'.repeat(20_001))).toBe(false);
});

it('limits side questions to 20 turns, 32000 characters per answer and 4000 characters of summary', () => {
  expect(sideQuestionAllowed({ turns: 19, answerChars: 32_000, summaryChars: 4_000 })).toBe(true);
  expect(sideQuestionAllowed({ turns: 20, answerChars: 1, summaryChars: 1 })).toBe(false);
  expect(sideQuestionAllowed({ turns: 1, answerChars: 32_001, summaryChars: 1 })).toBe(false);
  expect(sideQuestionAllowed({ turns: 1, answerChars: 1, summaryChars: 4_001 })).toBe(false);
});

const q = (over: Partial<Parameters<typeof structuredPromptAllowed>[0]['questions'][number]> = {}) => ({
  header: 'Pick',
  question: 'Which?',
  kind: 'choice' as 'choice' | 'open',
  options: [{ label: 'A', description: 'd' }],
  answers: [] as string[],
  ...over,
});

it('limits structured prompts to 32 questions', () => {
  expect(structuredPromptAllowed({ questions: Array.from({ length: 32 }, () => q()) })).toBe(true);
  expect(structuredPromptAllowed({ questions: Array.from({ length: 33 }, () => q()) })).toBe(false);
});

it('limits choice options to 5 per question and not open answers', () => {
  const five = Array.from({ length: 5 }, (_, i) => ({ label: `L${i}`, description: 'd' }));
  expect(structuredPromptAllowed({ questions: [q({ options: five })] })).toBe(true);
  const six = Array.from({ length: 6 }, (_, i) => ({ label: `L${i}`, description: 'd' }));
  expect(structuredPromptAllowed({ questions: [q({ options: six })] })).toBe(false);
  expect(structuredPromptAllowed({ questions: [q({ kind: 'open', options: [] })] })).toBe(true);
});

it('limits headers and labels to 120 characters, questions and descriptions to 2000', () => {
  expect(structuredPromptAllowed({ questions: [q({ header: 'h'.repeat(121) })] })).toBe(false);
  expect(structuredPromptAllowed({ questions: [q({ options: [{ label: 'l'.repeat(121), description: 'd' }] })] })).toBe(false);
  expect(structuredPromptAllowed({ questions: [q({ question: 'x'.repeat(2_001) })] })).toBe(false);
  expect(structuredPromptAllowed({ questions: [q({ options: [{ label: 'A', description: 'x'.repeat(2_001) }] })] })).toBe(false);
});

it('limits answers to 32 per question and 100000 characters in total', () => {
  expect(structuredPromptAllowed({ questions: [q({ answers: Array(33).fill('a') })] })).toBe(false);
  expect(structuredPromptAllowed({ questions: [q({ answers: ['a'.repeat(50_000), 'a'.repeat(50_001)] })] })).toBe(false);
  expect(structuredPromptAllowed({ questions: [q({ answers: ['a'.repeat(50_000), 'a'.repeat(50_000)] })] })).toBe(true);
});
