import { McpServer } from '@modelcontextprotocol/server';
import { NihongoApi } from './services/nihongo-api.service.js';
import { registerQuizTools } from './tools/quiz/quiz.tools.js';
import { registerVocabularyTools } from './tools/vocabulary/vocabulary.tools.js';
import { registerGrammarTools } from './tools/grammar/grammar.tools.js';
import { registerMarketTools } from './tools/market/market.tools.js';

export function createServer(api = new NihongoApi()) {
  const server = new McpServer({ name: 'nihongo-mcp', version: '1.0.0' });
  registerQuizTools(server, api);
  registerVocabularyTools(server, api);
  registerGrammarTools(server, api);
  registerMarketTools(server, api);
  return server;
}
