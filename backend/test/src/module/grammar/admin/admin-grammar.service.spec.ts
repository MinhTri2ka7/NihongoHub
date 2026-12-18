import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { AdminGrammarService } from '../../../../../src/module/grammar/admin/admin-grammar.service.js';
const question = {
  typeKey: 'CHOOSE_PATTERN',
  prompt: 'Chọn đáp án',
  context: '',
  explanation: '',
  questionOrder: 1,
  status: 'draft',
  options: ['A', 'B'],
  correctOption: 0,
  items: [],
  answers: [],
};
describe('Admin grammar validation', () => {
  it.each([
    { ...question, correctOption: 2 },
    { ...question, options: ['A', ' A '] },
    { ...question, items: ['X'] },
    { ...question, typeKey: 'REORDER_SENTENCE', options: [], items: ['one'] },
    { ...question, typeKey: 'REWRITE_SENTENCE', options: [], answers: [] },
  ])('rejects invalid subtype payload before persistence', (input) => {
    const repository = { saveQuestion: vi.fn() };
    const service = new AdminGrammarService(repository as never);
    expect(() => service.saveQuestion('stage', undefined, input)).toThrow(
      BadRequestException,
    );
    expect(repository.saveQuestion).not.toHaveBeenCalled();
  });
  it.each([
    { ...question, typeKey: 'CHOOSE_PATTERN' },
    { ...question, typeKey: 'DIALOGUE_GAP' },
    {
      ...question,
      typeKey: 'REORDER_SENTENCE',
      options: [],
      items: ['私', 'です'],
    },
    {
      ...question,
      typeKey: 'REWRITE_SENTENCE',
      options: [],
      answers: ['私は学生です。'],
    },
  ])('accepts a valid $typeKey payload', async (input) => {
    const repository = {
      saveQuestion: vi.fn().mockResolvedValue({ value: { id: 'question' } }),
    };
    const service = new AdminGrammarService(repository as never);
    await expect(
      service.saveQuestion('stage', undefined, input),
    ).resolves.toEqual({ id: 'question' });
  });
  it('rejects section content without theory blocks', () => {
    const service = new AdminGrammarService({ saveSection: vi.fn() } as never);
    expect(() =>
      service.saveSection('point', undefined, {
        title: 'Bài học',
        sectionOrder: 1,
        theoryContent: [],
      }),
    ).toThrow(BadRequestException);
  });
  it('does not return a stage or section through another parent', async () => {
    const repository = {
      findStage: vi
        .fn()
        .mockResolvedValue({ id: 'stage', topicId: 'correct-topic' }),
      findSection: vi
        .fn()
        .mockResolvedValue({ id: 'section', grammarPointId: 'correct-point' }),
    };
    const service = new AdminGrammarService(repository as never);
    await expect(
      service.getStage('other-topic', 'stage'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.getSection('other-point', 'section'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
