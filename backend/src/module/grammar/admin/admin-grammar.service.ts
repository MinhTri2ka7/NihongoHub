import { BadRequestException, Injectable } from '@nestjs/common';
import {
  contentNotFound,
  contentWrite,
  requireContentVersion,
} from '../../../common/admin-content.js';
import { ErrorCode } from '../../../common/errors/error-code.js';
import type { AdminContentQueryDto } from '../../../common/dto/admin-content.dto.js';
import type {
  SaveGrammarTopicDto,
  SaveGrammarStageDto,
  SaveGrammarPointDto,
  SaveGrammarSectionDto,
  SaveGrammarQuestionDto,
} from './dto/admin-grammar.dto.js';
import { AdminGrammarRepository } from './admin-grammar.repository.js';

@Injectable()
export class AdminGrammarService {
  constructor(private readonly repository: AdminGrammarRepository) {}
  listTopics(q: AdminContentQueryDto) {
    return this.repository.listTopics(q);
  }
  async getTopic(id: string) {
    const row = await this.repository.findTopic(id);
    if (!row) throw contentNotFound();
    return row;
  }
  async listStages(topicId: string, q: AdminContentQueryDto) {
    await this.getTopic(topicId);
    return this.repository.listStages(topicId, q);
  }
  async getStage(topicId: string, id: string) {
    const row = await this.repository.findStage(id);
    if (!row || row.topicId !== topicId) throw contentNotFound();
    return row;
  }
  async listPoints(stageId: string, q: AdminContentQueryDto) {
    if (!(await this.repository.findStage(stageId))) throw contentNotFound();
    return this.repository.listPoints(stageId, q);
  }
  async getPoint(stageId: string, id: string) {
    const row = await this.repository.findPoint(id);
    if (!row || row.stageId !== stageId) throw contentNotFound();
    return row;
  }
  async listSections(pointId: string, q: AdminContentQueryDto) {
    if (!(await this.repository.findPoint(pointId))) throw contentNotFound();
    return this.repository.listSections(pointId, q);
  }
  async getSection(pointId: string, id: string) {
    const row = await this.repository.findSection(id);
    if (!row || row.grammarPointId !== pointId) throw contentNotFound();
    return row;
  }
  async listQuestions(stageId: string, q: AdminContentQueryDto) {
    if (!(await this.repository.findStage(stageId))) throw contentNotFound();
    return this.repository.listQuestions(stageId, q);
  }
  async getQuestion(stageId: string, id: string) {
    const row = await this.repository.findQuestion(stageId, id);
    if (!row) throw contentNotFound();
    return row;
  }
  saveTopic(id: string | undefined, input: SaveGrammarTopicDto) {
    requireContentVersion(id, input.expectedUpdatedAt);
    return contentWrite(() => this.repository.saveTopic(id, input));
  }
  saveStage(
    parentId: string,
    id: string | undefined,
    input: SaveGrammarStageDto,
  ) {
    requireContentVersion(id, input.expectedUpdatedAt);
    return contentWrite(() => this.repository.saveStage(parentId, id, input));
  }
  savePoint(
    parentId: string,
    id: string | undefined,
    input: SaveGrammarPointDto,
  ) {
    requireContentVersion(id, input.expectedUpdatedAt);
    return contentWrite(() => this.repository.savePoint(parentId, id, input));
  }
  saveSection(
    parentId: string,
    id: string | undefined,
    input: SaveGrammarSectionDto,
  ) {
    requireContentVersion(id, input.expectedUpdatedAt);
    if (!input.theoryContent.length)
      throw this.invalid('Thêm ít nhất một khối lý thuyết.');
    return contentWrite(() => this.repository.saveSection(parentId, id, input));
  }
  saveQuestion(
    stageId: string,
    id: string | undefined,
    input: SaveGrammarQuestionDto,
  ) {
    requireContentVersion(id, input.expectedUpdatedAt);
    const choose =
      input.typeKey === 'CHOOSE_PATTERN' || input.typeKey === 'DIALOGUE_GAP';
    if (choose) {
      if (
        input.options.length < 2 ||
        input.correctOption >= input.options.length ||
        input.items.length ||
        input.answers.length ||
        input.options.some((v) => !v.trim()) ||
        new Set(input.options.map((v) => v.trim().normalize('NFC'))).size !==
          input.options.length
      )
        throw this.invalid('Cần 2–6 lựa chọn khác nhau và một đáp án đúng.');
    } else if (input.typeKey === 'REORDER_SENTENCE') {
      if (
        input.items.length < 2 ||
        input.items.some((v) => !v.trim()) ||
        input.options.length ||
        input.answers.length
      )
        throw this.invalid('Cần ít nhất hai mảnh câu theo thứ tự đáp án.');
    } else if (
      !input.answers.length ||
      input.answers.some((v) => !v.trim()) ||
      input.options.length ||
      input.items.length
    )
      throw this.invalid('Nhập ít nhất một đáp án viết lại hợp lệ.');
    return contentWrite(() => this.repository.saveQuestion(stageId, id, input));
  }
  private invalid(message: string) {
    return new BadRequestException(message, {
      errorCode: ErrorCode.BAD_REQUEST,
    });
  }
}
