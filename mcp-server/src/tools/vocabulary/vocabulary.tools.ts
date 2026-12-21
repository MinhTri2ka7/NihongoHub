import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import type { NihongoApi } from '../../services/nihongo-api.service.js';
import { description, id, level, order, position, registerContent, status, title } from '../content-tools.js';

const word = z.object({
  word: title, reading: title,
  meaning: z.string().min(1).max(2000).regex(/\S/),
  example: z.string().max(4000).nullable().optional(),
  level: level.nullable().optional(),
  category: z.string().max(100).nullable().optional(),
});
const topic = z.object({
  slug: z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: title, description, orderIndex: order, status: status.default('draft'),
});
const stage = z.object({
  title, description, level, stageNumber: position, status: status.default('draft'),
  wordIds: z.array(id).max(1000),
});

export function registerVocabularyTools(server: McpServer, api: NihongoApi) {
  registerContent(server, api, 'vocabulary_word', '/admin/vocabulary/words', word);
  registerContent(server, api, 'vocabulary_topic', '/admin/vocabulary/topics', topic);
  registerContent(server, api, 'vocabulary_stage', '/admin/vocabulary/topics/:topicId/stages', stage);
}
