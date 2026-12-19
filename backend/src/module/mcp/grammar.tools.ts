import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { z } from 'zod';
import { AdminContentQueryDto } from '../../common/dto/admin-content.dto.js';
import { AdminGrammarService } from '../grammar/admin/admin-grammar.service.js';
import {
  SaveGrammarTopicDto,
  SaveGrammarStageDto,
  SaveGrammarPointDto,
  SaveGrammarSectionDto,
  SaveGrammarQuestionDto,
} from '../grammar/admin/dto/admin-grammar.dto.js';
import { contentQuery, id, updatedAt } from './content.schemas.js';
import { point, question, section, stage, topic } from './grammar.schemas.js';
import { validateMcpInput } from './validate-mcp-input.js';

const listGrammarTopicInput = contentQuery;
const getGrammarTopicInput = z.object({ id });
const createGrammarTopicInput = z.object({ data: topic });
const updateGrammarTopicInput = z.object({
  id,
  data: topic.extend({ expectedUpdatedAt: updatedAt }),
});

const listGrammarStageInput = contentQuery.extend({ topicId: id });
const getGrammarStageInput = z.object({ topicId: id, id });
const createGrammarStageInput = z.object({ topicId: id, data: stage });
const updateGrammarStageInput = z.object({
  topicId: id,
  id,
  data: stage.extend({ expectedUpdatedAt: updatedAt }),
});

const listGrammarPointInput = contentQuery.extend({ stageId: id });
const getGrammarPointInput = z.object({ stageId: id, id });
const createGrammarPointInput = z.object({ stageId: id, data: point });
const updateGrammarPointInput = z.object({
  stageId: id,
  id,
  data: point.extend({ expectedUpdatedAt: updatedAt }),
});

const listGrammarSectionInput = contentQuery.extend({ pointId: id });
const getGrammarSectionInput = z.object({ pointId: id, id });
const createGrammarSectionInput = z.object({ pointId: id, data: section });
const updateGrammarSectionInput = z.object({
  pointId: id,
  id,
  data: section.extend({ expectedUpdatedAt: updatedAt }),
});

const listGrammarQuestionInput = contentQuery.extend({ stageId: id });
const getGrammarQuestionInput = z.object({ stageId: id, id });
const createGrammarQuestionInput = z.object({ stageId: id, data: question });
const updateGrammarQuestionInput = z.object({
  stageId: id,
  id,
  data: question.extend({ expectedUpdatedAt: updatedAt }),
});

@Injectable()
export class GrammarMcpTools {
  constructor(private readonly service: AdminGrammarService) {}

  @Tool({
    name: 'list_grammar_topic',
    description: 'Liệt kê grammar topic qua dịch vụ quản trị.',
    inputSchema: listGrammarTopicInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listGrammarTopic(input: z.infer<typeof listGrammarTopicInput>) {
    return this.service.listTopics(
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_grammar_topic',
    description: 'Đọc grammar topic qua dịch vụ quản trị.',
    inputSchema: getGrammarTopicInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getGrammarTopic(input: z.infer<typeof getGrammarTopicInput>) {
    return this.service.getTopic(input.id);
  }

  @Tool({
    name: 'create_grammar_topic',
    description: 'Tạo grammar topic qua dịch vụ quản trị.',
    inputSchema: createGrammarTopicInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createGrammarTopic(input: z.infer<typeof createGrammarTopicInput>) {
    return this.service.saveTopic(
      undefined,
      await validateMcpInput(SaveGrammarTopicDto, input.data),
    );
  }

  @Tool({
    name: 'update_grammar_topic',
    description: 'Cập nhật grammar topic qua dịch vụ quản trị.',
    inputSchema: updateGrammarTopicInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateGrammarTopic(input: z.infer<typeof updateGrammarTopicInput>) {
    return this.service.saveTopic(
      input.id,
      await validateMcpInput(SaveGrammarTopicDto, input.data),
    );
  }

  @Tool({
    name: 'list_grammar_stage',
    description: 'Liệt kê grammar stage qua dịch vụ quản trị.',
    inputSchema: listGrammarStageInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listGrammarStage(input: z.infer<typeof listGrammarStageInput>) {
    return this.service.listStages(
      input.topicId,
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_grammar_stage',
    description: 'Đọc grammar stage qua dịch vụ quản trị.',
    inputSchema: getGrammarStageInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getGrammarStage(input: z.infer<typeof getGrammarStageInput>) {
    return this.service.getStage(input.topicId, input.id);
  }

  @Tool({
    name: 'create_grammar_stage',
    description: 'Tạo grammar stage qua dịch vụ quản trị.',
    inputSchema: createGrammarStageInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createGrammarStage(input: z.infer<typeof createGrammarStageInput>) {
    return this.service.saveStage(
      input.topicId,
      undefined,
      await validateMcpInput(SaveGrammarStageDto, input.data),
    );
  }

  @Tool({
    name: 'update_grammar_stage',
    description: 'Cập nhật grammar stage qua dịch vụ quản trị.',
    inputSchema: updateGrammarStageInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateGrammarStage(input: z.infer<typeof updateGrammarStageInput>) {
    return this.service.saveStage(
      input.topicId,
      input.id,
      await validateMcpInput(SaveGrammarStageDto, input.data),
    );
  }

  @Tool({
    name: 'list_grammar_point',
    description: 'Liệt kê grammar point qua dịch vụ quản trị.',
    inputSchema: listGrammarPointInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listGrammarPoint(input: z.infer<typeof listGrammarPointInput>) {
    return this.service.listPoints(
      input.stageId,
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_grammar_point',
    description: 'Đọc grammar point qua dịch vụ quản trị.',
    inputSchema: getGrammarPointInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getGrammarPoint(input: z.infer<typeof getGrammarPointInput>) {
    return this.service.getPoint(input.stageId, input.id);
  }

  @Tool({
    name: 'create_grammar_point',
    description: 'Tạo grammar point qua dịch vụ quản trị.',
    inputSchema: createGrammarPointInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createGrammarPoint(input: z.infer<typeof createGrammarPointInput>) {
    return this.service.savePoint(
      input.stageId,
      undefined,
      await validateMcpInput(SaveGrammarPointDto, input.data),
    );
  }

  @Tool({
    name: 'update_grammar_point',
    description: 'Cập nhật grammar point qua dịch vụ quản trị.',
    inputSchema: updateGrammarPointInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateGrammarPoint(input: z.infer<typeof updateGrammarPointInput>) {
    return this.service.savePoint(
      input.stageId,
      input.id,
      await validateMcpInput(SaveGrammarPointDto, input.data),
    );
  }

  @Tool({
    name: 'list_grammar_section',
    description: 'Liệt kê grammar section qua dịch vụ quản trị.',
    inputSchema: listGrammarSectionInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listGrammarSection(input: z.infer<typeof listGrammarSectionInput>) {
    return this.service.listSections(
      input.pointId,
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_grammar_section',
    description: 'Đọc grammar section qua dịch vụ quản trị.',
    inputSchema: getGrammarSectionInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getGrammarSection(input: z.infer<typeof getGrammarSectionInput>) {
    return this.service.getSection(input.pointId, input.id);
  }

  @Tool({
    name: 'create_grammar_section',
    description: 'Tạo grammar section qua dịch vụ quản trị.',
    inputSchema: createGrammarSectionInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createGrammarSection(input: z.infer<typeof createGrammarSectionInput>) {
    return this.service.saveSection(
      input.pointId,
      undefined,
      await validateMcpInput(SaveGrammarSectionDto, input.data),
    );
  }

  @Tool({
    name: 'update_grammar_section',
    description: 'Cập nhật grammar section qua dịch vụ quản trị.',
    inputSchema: updateGrammarSectionInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateGrammarSection(input: z.infer<typeof updateGrammarSectionInput>) {
    return this.service.saveSection(
      input.pointId,
      input.id,
      await validateMcpInput(SaveGrammarSectionDto, input.data),
    );
  }

  @Tool({
    name: 'list_grammar_question',
    description: 'Liệt kê grammar question qua dịch vụ quản trị.',
    inputSchema: listGrammarQuestionInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listGrammarQuestion(input: z.infer<typeof listGrammarQuestionInput>) {
    return this.service.listQuestions(
      input.stageId,
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_grammar_question',
    description: 'Đọc grammar question qua dịch vụ quản trị.',
    inputSchema: getGrammarQuestionInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getGrammarQuestion(input: z.infer<typeof getGrammarQuestionInput>) {
    return this.service.getQuestion(input.stageId, input.id);
  }

  @Tool({
    name: 'create_grammar_question',
    description: 'Tạo grammar question qua dịch vụ quản trị.',
    inputSchema: createGrammarQuestionInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createGrammarQuestion(
    input: z.infer<typeof createGrammarQuestionInput>,
  ) {
    return this.service.saveQuestion(
      input.stageId,
      undefined,
      await validateMcpInput(SaveGrammarQuestionDto, input.data),
    );
  }

  @Tool({
    name: 'update_grammar_question',
    description: 'Cập nhật grammar question qua dịch vụ quản trị.',
    inputSchema: updateGrammarQuestionInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateGrammarQuestion(
    input: z.infer<typeof updateGrammarQuestionInput>,
  ) {
    return this.service.saveQuestion(
      input.stageId,
      input.id,
      await validateMcpInput(SaveGrammarQuestionDto, input.data),
    );
  }
}
