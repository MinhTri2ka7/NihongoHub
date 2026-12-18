import { Injectable } from '@nestjs/common';
import {
  contentNotFound,
  contentWrite,
  requireContentVersion,
} from '../../../common/admin-content.js';
import type { AdminContentQueryDto } from '../../../common/dto/admin-content.dto.js';
import { AdminVocabularyRepository } from './admin-vocabulary.repository.js';
import type {
  SaveVocabularyStageDto,
  SaveVocabularyTopicDto,
  SaveVocabularyWordDto,
} from './dto/admin-vocabulary.dto.js';
import { parseVocabularyCsv } from '../vocabulary-csv.js';

@Injectable()
export class AdminVocabularyService {
  constructor(private readonly repository: AdminVocabularyRepository) {}
  listWords(q: AdminContentQueryDto) {
    return this.repository.listWords(q);
  }
  listTopics(q: AdminContentQueryDto) {
    return this.repository.listTopics(q);
  }
  async getWord(id: string) {
    const row = await this.repository.findWord(id);
    if (!row) throw contentNotFound();
    return row;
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
    const row = await this.repository.findStage(topicId, id);
    if (!row) throw contentNotFound();
    return row;
  }
  saveWord(id: string | undefined, input: SaveVocabularyWordDto) {
    requireContentVersion(id, input.expectedUpdatedAt);
    return contentWrite(() => this.repository.saveWord(id, input));
  }
  saveTopic(id: string | undefined, input: SaveVocabularyTopicDto) {
    requireContentVersion(id, input.expectedUpdatedAt);
    return contentWrite(() => this.repository.saveTopic(id, input));
  }
  saveStage(
    topicId: string,
    id: string | undefined,
    input: SaveVocabularyStageDto,
  ) {
    requireContentVersion(id, input.expectedUpdatedAt);
    return contentWrite(() => this.repository.saveStage(topicId, id, input));
  }
  importWords(file: Buffer) {
    return this.repository.importWords(parseVocabularyCsv(file));
  }
}
