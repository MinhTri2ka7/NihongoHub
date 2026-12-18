import type { AxiosInstance } from "axios";
import {
  vocabularyTopicDetailSchema,
  vocabularyTopicEnrollmentSchema,
  vocabularyTopicListSchema,
} from "../schemas/vocabulary.schema.ts";

export function createVocabularyService(client: AxiosInstance) {
  return {
    async listTopics(
      signal?: AbortSignal,
      cursor?: string | null,
      filters?: { search: string; filter: string },
    ) {
      const { data } = await client.get("/vocabulary/topics", {
        signal,
        params: {
          ...(cursor ? { cursor } : {}),
          ...(filters
            ? { search: filters.search, filter: filters.filter }
            : {}),
        },
      });
      return vocabularyTopicListSchema.parse(data);
    },

    async getTopic(slug: string, signal?: AbortSignal, cursor?: string | null) {
      const { data } = await client.get(
        `/vocabulary/topics/${encodeURIComponent(slug)}`,
        { signal, params: cursor ? { cursor } : undefined },
      );
      return vocabularyTopicDetailSchema.parse(data);
    },

    async enrollInTopic(slug: string, signal?: AbortSignal) {
      const { data } = await client.post(
        `/vocabulary/topics/${encodeURIComponent(slug)}/enrollment`,
        undefined,
        { signal },
      );
      return vocabularyTopicEnrollmentSchema.parse(data);
    },
  };
}
