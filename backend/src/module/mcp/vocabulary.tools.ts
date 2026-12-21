import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { z } from 'zod';
import { AdminContentQueryDto } from '../../common/dto/admin-content.dto.js';
import { AdminVocabularyService } from '../vocabulary/admin/admin-vocabulary.service.js';
import {
  SaveVocabularyWordDto,
  SaveVocabularyTopicDto,
  SaveVocabularyStageDto,
} from '../vocabulary/admin/dto/admin-vocabulary.dto.js';
import { contentQuery, id, updatedAt } from './content.schemas.js';
import { stage, topic, word } from './vocabulary.schemas.js';
import { validateMcpInput } from './validate-mcp-input.js';

const listVocabularyWordInput = contentQuery;
const getVocabularyWordInput = z.object({ id });
const createVocabularyWordInput = z.object({ data: word });
const updateVocabularyWordInput = z.object({
  id,
  data: word.extend({ expectedUpdatedAt: updatedAt }),
});

const listVocabularyTopicInput = contentQuery;
const getVocabularyTopicInput = z.object({ id });
const createVocabularyTopicInput = z.object({ data: topic });
const updateVocabularyTopicInput = z.object({
  id,
  data: topic.extend({ expectedUpdatedAt: updatedAt }),
});

const listVocabularyStageInput = contentQuery.extend({ topicId: id });
const getVocabularyStageInput = z.object({ topicId: id, id });
const createVocabularyStageInput = z.object({ topicId: id, data: stage });
const updateVocabularyStageInput = z.object({
  topicId: id,
  id,
  data: stage.extend({ expectedUpdatedAt: updatedAt }),
});

@Injectable()
export class VocabularyMcpTools {
  constructor(private readonly service: AdminVocabularyService) {}

  @Tool({
    name: 'list_vocabulary_word',
    description: 'Liệt kê vocabulary word qua dịch vụ quản trị.',
    inputSchema: listVocabularyWordInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listVocabularyWord(input: z.infer<typeof listVocabularyWordInput>) {
    return this.service.listWords(
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_vocabulary_word',
    description: 'Đọc vocabulary word qua dịch vụ quản trị.',
    inputSchema: getVocabularyWordInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getVocabularyWord(input: z.infer<typeof getVocabularyWordInput>) {
    return this.service.getWord(input.id);
  }

  @Tool({
    name: 'create_vocabulary_word',
    description: 'Tạo vocabulary word qua dịch vụ quản trị.',
    inputSchema: createVocabularyWordInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createVocabularyWord(input: z.infer<typeof createVocabularyWordInput>) {
    return this.service.saveWord(
      undefined,
      await validateMcpInput(SaveVocabularyWordDto, input.data),
    );
  }

  @Tool({
    name: 'update_vocabulary_word',
    description: 'Cập nhật vocabulary word qua dịch vụ quản trị.',
    inputSchema: updateVocabularyWordInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateVocabularyWord(input: z.infer<typeof updateVocabularyWordInput>) {
    return this.service.saveWord(
      input.id,
      await validateMcpInput(SaveVocabularyWordDto, input.data),
    );
  }

  @Tool({
    name: 'list_vocabulary_topic',
    description: 'Liệt kê vocabulary topic qua dịch vụ quản trị.',
    inputSchema: listVocabularyTopicInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listVocabularyTopic(input: z.infer<typeof listVocabularyTopicInput>) {
    return this.service.listTopics(
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_vocabulary_topic',
    description: 'Đọc vocabulary topic qua dịch vụ quản trị.',
    inputSchema: getVocabularyTopicInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getVocabularyTopic(input: z.infer<typeof getVocabularyTopicInput>) {
    return this.service.getTopic(input.id);
  }

  @Tool({
    name: 'create_vocabulary_topic',
    description: 'Tạo vocabulary topic qua dịch vụ quản trị.',
    inputSchema: createVocabularyTopicInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createVocabularyTopic(
    input: z.infer<typeof createVocabularyTopicInput>,
  ) {
    return this.service.saveTopic(
      undefined,
      await validateMcpInput(SaveVocabularyTopicDto, input.data),
    );
  }

  @Tool({
    name: 'update_vocabulary_topic',
    description: 'Cập nhật vocabulary topic qua dịch vụ quản trị.',
    inputSchema: updateVocabularyTopicInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateVocabularyTopic(
    input: z.infer<typeof updateVocabularyTopicInput>,
  ) {
    return this.service.saveTopic(
      input.id,
      await validateMcpInput(SaveVocabularyTopicDto, input.data),
    );
  }

  @Tool({
    name: 'list_vocabulary_stage',
    description: 'Liệt kê vocabulary stage qua dịch vụ quản trị.',
    inputSchema: listVocabularyStageInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listVocabularyStage(input: z.infer<typeof listVocabularyStageInput>) {
    return this.service.listStages(
      input.topicId,
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_vocabulary_stage',
    description: 'Đọc vocabulary stage qua dịch vụ quản trị.',
    inputSchema: getVocabularyStageInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getVocabularyStage(input: z.infer<typeof getVocabularyStageInput>) {
    return this.service.getStage(input.topicId, input.id);
  }

  @Tool({
    name: 'create_vocabulary_stage',
    description: 'Tạo vocabulary stage qua dịch vụ quản trị.',
    inputSchema: createVocabularyStageInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createVocabularyStage(
    input: z.infer<typeof createVocabularyStageInput>,
  ) {
    return this.service.saveStage(
      input.topicId,
      undefined,
      await validateMcpInput(SaveVocabularyStageDto, input.data),
    );
  }

  @Tool({
    name: 'update_vocabulary_stage',
    description: 'Cập nhật vocabulary stage qua dịch vụ quản trị.',
    inputSchema: updateVocabularyStageInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateVocabularyStage(
    input: z.infer<typeof updateVocabularyStageInput>,
  ) {
    return this.service.saveStage(
      input.topicId,
      input.id,
      await validateMcpInput(SaveVocabularyStageDto, input.data),
    );
  }
}
