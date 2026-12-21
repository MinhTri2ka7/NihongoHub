export type LlmMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type LlmTextOptions = {
  maxTokens?: number;
  reasoningEffort?: 'none' | 'low' | 'high' | 'max';
  jsonSchema?: Record<string, unknown>;
  signal?: AbortSignal;
};
