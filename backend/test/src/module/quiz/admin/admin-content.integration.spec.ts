import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { AuthGuard } from '../../../../../src/module/auth/auth.guard.js';
import { RolesGuard } from '../../../../../src/module/auth/roles.guard.js';
import { JwtSignService } from '../../../../../src/common/verifications/jwt-sign.service.js';
import { VerificationsModule } from '../../../../../src/common/verifications/verifications.module.js';
import { AdminQuizController } from '../../../../../src/module/quiz/admin/admin-quiz.controller.js';
import { AdminQuizService } from '../../../../../src/module/quiz/admin/admin-quiz.service.js';
import { AdminVocabularyController } from '../../../../../src/module/vocabulary/admin/admin-vocabulary.controller.js';
import { AdminVocabularyService } from '../../../../../src/module/vocabulary/admin/admin-vocabulary.service.js';
import { AdminGrammarController } from '../../../../../src/module/grammar/admin/admin-grammar.controller.js';
import { AdminGrammarService } from '../../../../../src/module/grammar/admin/admin-grammar.service.js';
const parent = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const methods = [
  'list',
  'get',
  'save',
  'listWords',
  'getWord',
  'saveWord',
  'listTopics',
  'getTopic',
  'saveTopic',
  'listStages',
  'getStage',
  'saveStage',
  'listPoints',
  'getPoint',
  'savePoint',
  'listSections',
  'getSection',
  'saveSection',
  'listQuestions',
  'getQuestion',
  'saveQuestion',
  'importWords',
];
describe('Learning content admin HTTP and OpenAPI', () => {
  let app: INestApplication;
  let admin: string;
  let user: string;
  const service = Object.fromEntries(
    methods.map((method) => [method, vi.fn()]),
  );
  beforeEach(async () => {
    vi.resetAllMocks();
    for (const method of methods)
      service[method].mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
      });
    const module = await Test.createTestingModule({
      imports: [VerificationsModule],
      controllers: [
        AdminQuizController,
        AdminVocabularyController,
        AdminGrammarController,
      ],
      providers: [
        AuthGuard,
        RolesGuard,
        ...[AdminQuizService, AdminVocabularyService, AdminGrammarService].map(
          (provide) => ({ provide, useValue: service }),
        ),
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    const signer = module.get(JwtSignService);
    admin = await signer.signToken({ sub: parent, role: 'admin' });
    user = await signer.signToken({ sub: other, role: 'user' });
  });
  afterEach(async () => app?.close());
  it.each([
    '/admin/quizzes',
    '/admin/vocabulary/words',
    '/admin/vocabulary/topics',
    `/admin/vocabulary/topics/${parent}/stages`,
    '/admin/grammar/topics',
    `/admin/grammar/topics/${parent}/stages`,
    `/admin/grammar/stages/${parent}/points`,
    `/admin/grammar/points/${parent}/sections`,
    `/admin/grammar/stages/${parent}/questions`,
  ])('requires an admin JWT on %s', async (path) => {
    await request(app.getHttpServer()).get(path).expect(401);
    await request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${user}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
  });
  it('validates page/filter before the list service runs', async () => {
    for (const query of [
      'page=0',
      'pageSize=101',
      'status=deleted',
      'role=admin',
      'level=N0',
    ])
      await request(app.getHttpServer())
        .get(`/admin/vocabulary/words?${query}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(400);
    expect(service.listWords).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .get('/admin/vocabulary/words?page=2&pageSize=10&level=N5')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(service.listWords).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, pageSize: 10, level: 'N5' }),
    );
  });
  it('rejects invalid nested A–D answers and identity injection', async () => {
    const input = {
      title: 'Quiz',
      description: '',
      category: '',
      quizType: 'custom',
      status: 'draft',
      wordIds: [],
      questions: [
        {
          questionText: 'Câu hỏi',
          optionA: 'A',
          optionB: 'B',
          optionC: 'C',
          optionD: 'D',
          correctAnswer: 'Z',
          explanation: '',
        },
      ],
    };
    await request(app.getHttpServer())
      .post('/admin/quizzes')
      .set('Authorization', `Bearer ${admin}`)
      .send(input)
      .expect(400);
    await request(app.getHttpServer())
      .post('/admin/quizzes')
      .set('Authorization', `Bearer ${admin}`)
      .send({ ...input, questions: [], ownerId: other })
      .expect(400);
    expect(service.save).not.toHaveBeenCalled();
  });
  it('forwards the nested parent separately and rejects duplicate word links', async () => {
    const input = {
      title: 'Chặng',
      description: '',
      level: 'N5',
      stageNumber: 1,
      status: 'draft',
      wordIds: [other, other],
    };
    await request(app.getHttpServer())
      .post(`/admin/vocabulary/topics/${parent}/stages`)
      .set('Authorization', `Bearer ${admin}`)
      .send(input)
      .expect(400);
    await request(app.getHttpServer())
      .post(`/admin/vocabulary/topics/${parent}/stages`)
      .set('Authorization', `Bearer ${admin}`)
      .send({ ...input, wordIds: [other] })
      .expect(201);
    expect(service.saveStage).toHaveBeenCalledWith(
      parent,
      undefined,
      expect.objectContaining({ wordIds: [other] }),
    );
  });
  it('validates structured theory blocks, UUIDs and allowed question types', async () => {
    await request(app.getHttpServer())
      .post(`/admin/grammar/points/${parent}/sections`)
      .set('Authorization', `Bearer ${admin}`)
      .send({
        title: 'Lý thuyết',
        sectionOrder: 1,
        theoryContent: [{ type: 'example', japanese: '日本語' }],
      })
      .expect(400);
    await request(app.getHttpServer())
      .get('/admin/grammar/stages/not-a-uuid/questions')
      .set('Authorization', `Bearer ${admin}`)
      .expect(400);
    await request(app.getHttpServer())
      .post(`/admin/grammar/stages/${parent}/questions`)
      .set('Authorization', `Bearer ${admin}`)
      .send({ typeKey: 'UNSUPPORTED' })
      .expect(400);
    expect(service.saveSection).not.toHaveBeenCalled();
  });
  it('supports multipart CSV and enforces the file requirement', async () => {
    await request(app.getHttpServer())
      .post('/admin/vocabulary/words/import')
      .set('Authorization', `Bearer ${admin}`)
      .expect(400);
    await request(app.getHttpServer())
      .post('/admin/vocabulary/words/import')
      .set('Authorization', `Bearer ${admin}`)
      .attach(
        'file',
        Buffer.from(
          'word,reading,meaning,example,level\n学校,がっこう,trường học,,N5',
        ),
        'words.csv',
      )
      .expect(200);
    expect(service.importWords).toHaveBeenCalledWith(expect.any(Buffer));
  });
  it('documents security, request contracts, response schema and failures for every route', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    for (const item of Object.values(doc.paths))
      for (const operation of Object.values(item!)) {
        if (
          !operation ||
          typeof operation !== 'object' ||
          !('responses' in operation)
        )
          continue;
        expect(operation.security).toEqual([{ 'access-token': [] }]);
        expect(operation.responses).toHaveProperty('401');
        expect(operation.responses).toHaveProperty('403');
        const success =
          operation.responses['200'] ?? operation.responses['201'];
        expect(success).toMatchObject({ content: expect.any(Object) });
      }
    expect(doc.components?.schemas?.SaveAdminQuizDto).toMatchObject({
      required: expect.arrayContaining(['questions', 'wordIds', 'quizType']),
    });
    expect(doc.components?.schemas?.AdminGrammarQuestionsPageDto).toMatchObject(
      { properties: expect.objectContaining({ items: expect.any(Object) }) },
    );
  });
});
