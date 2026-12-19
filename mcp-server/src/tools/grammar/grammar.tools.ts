import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import type { NihongoApi } from '../../services/nihongo-api.service.js';
import { description, id, level, order, position, registerContent, status, title } from '../content-tools.js';

const text = z.string().min(1).max(2000).regex(/\S/);
const topic = z.object({
  slug: z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title, description, category: z.string().min(1).max(100), jlptLevel: level,
  orderIndex: order, status: status.default('draft'),
});
const stage = z.object({ title, description, stageNumber: position });
const point = z.object({ title, pattern: text, explanation: z.string().min(1).max(10000), orderIndex: order });
const block = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().min(1).max(10000), note: text.optional() }),
  z.object({ type: z.literal('pattern'), pattern: text, note: text.optional() }),
  z.object({ type: z.literal('example'), japanese: text, reading: z.string().max(2000).optional(), meaning: text, note: text.optional() }),
]);
const section = z.object({ title, sectionOrder: position, theoryContent: z.array(block).min(1).max(100) });
const question = z.object({
  grammarPointId: id.nullable().optional(), sectionId: id.nullable().optional(),
  typeKey: z.enum(['CHOOSE_PATTERN', 'DIALOGUE_GAP', 'REORDER_SENTENCE', 'REWRITE_SENTENCE']),
  prompt: z.string().min(1).max(4000), context: z.string().max(4000),
  explanation: z.string().max(10000), questionOrder: position, status: status.default('draft'),
  options: z.array(z.string().min(1).max(1000)).max(6), correctOption: z.number().int().min(0).max(5),
  items: z.array(z.string().min(1).max(500)).max(30), answers: z.array(text).max(20),
});

export function registerGrammarTools(server: McpServer, api: NihongoApi) {
  registerContent(server, api, 'grammar_topic', '/admin/grammar/topics', topic);
  registerContent(server, api, 'grammar_stage', '/admin/grammar/topics/:topicId/stages', stage);
  registerContent(server, api, 'grammar_point', '/admin/grammar/stages/:stageId/points', point);
  registerContent(server, api, 'grammar_section', '/admin/grammar/points/:pointId/sections', section);
  registerContent(server, api, 'grammar_question', '/admin/grammar/stages/:stageId/questions', question);
}
