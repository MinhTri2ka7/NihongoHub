import { UnauthorizedException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { VocabularyController } from '../../../../src/module/vocabulary/vocabulary.controller.js';
import { VocabularyService } from '../../../../src/module/vocabulary/vocabulary.service.js';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';

const quizId = '00000000-0000-4000-8000-000000000001';
const csv = 'word,reading,meaning,example,level\n猫,ねこ,mèo,,N5';

describe('Vocabulary create and CSV upload HTTP', () => {
  let app: INestApplication;
  const service = {
    createQuiz: vi.fn(),
    importWords: vi.fn(),
    listAccessibleVocabularyQuizzes: vi.fn(),
    getAccessibleVocabularyQuizWords: vi.fn(),
  };
  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [VocabularyController],
      providers: [{ provide: VocabularyService, useValue: service }],
    })
      .overrideGuard(AuthGuard)
      .useValue({
        canActivate(context: {
          switchToHttp(): {
            getRequest(): {
              headers: Record<string, string>;
              authUser?: { userId: string };
            };
          };
        }) {
          const req = context.switchToHttp().getRequest();
          if (!req.headers.authorization) throw new UnauthorizedException();
          req.authUser = { userId: 'authenticated-owner' };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });

  it('creates a private draft using the authenticated identity', async () => {
    const result = {
      id: quizId,
      title: 'My words',
      visibility: 'private',
      status: 'draft',
    };
    service.createQuiz.mockResolvedValue(result);
    await request(app.getHttpServer())
      .post('/vocabulary/quizzes')
      .set('Authorization', 'Bearer fake')
      .send({ title: 'My words' })
      .expect(201)
      .expect(result);
    expect(service.createQuiz).toHaveBeenCalledWith(
      'authenticated-owner',
      expect.objectContaining({ title: 'My words' }),
    );
  });

  it.each([
    { title: '   ' },
    { title: 'title', ownerId: 'another-user' },
    { title: 'title', visibility: 'public' },
    { title: 'title', description: null },
  ])('rejects invalid create body %j', async (body) => {
    await request(app.getHttpServer())
      .post('/vocabulary/quizzes')
      .set('Authorization', 'Bearer fake')
      .send(body)
      .expect(400);
    expect(service.createQuiz).not.toHaveBeenCalled();
  });

  it('parses multipart CSV and passes server generated word IDs and authenticated owner', async () => {
    service.importWords.mockResolvedValue({ quizId, importedCount: 1 });
    await request(app.getHttpServer())
      .post(`/vocabulary/quizzes/${quizId}/import`)
      .set('Authorization', 'Bearer fake')
      .attach('file', Buffer.from(csv), 'words.csv')
      .expect(200)
      .expect({ quizId, importedCount: 1 });
    expect(service.importWords).toHaveBeenCalledWith(
      quizId,
      'authenticated-owner',
      [expect.objectContaining({ word: '猫', level: 'N5' })],
    );
  });

  it('rejects invalid CSV before any persistence service call', async () => {
    await request(app.getHttpServer())
      .post(`/vocabulary/quizzes/${quizId}/import`)
      .set('Authorization', 'Bearer fake')
      .attach('file', Buffer.from(csv + '\nwrong,row'), 'words.csv')
      .expect(400);
    expect(service.importWords).not.toHaveBeenCalled();
  });

  it('rejects missing file, invalid quiz ID, oversized file and unauthenticated upload', async () => {
    const route = `/vocabulary/quizzes/${quizId}/import`;
    await request(app.getHttpServer())
      .post(route)
      .set('Authorization', 'Bearer fake')
      .expect(400);
    await request(app.getHttpServer())
      .post('/vocabulary/quizzes/not-a-uuid/import')
      .set('Authorization', 'Bearer fake')
      .attach('file', Buffer.from(csv), 'words.csv')
      .expect(400);
    await request(app.getHttpServer())
      .post(route)
      .set('Authorization', 'Bearer fake')
      .attach('file', Buffer.alloc(1024 * 1024 + 1), 'words.csv')
      .expect(413);
    await request(app.getHttpServer())
      .post(route)
      .attach('file', Buffer.from(csv), 'words.csv')
      .expect(401);
    expect(service.importWords).not.toHaveBeenCalled();
  });

  it('forwards identity through both quiz read endpoints', async () => {
    service.listAccessibleVocabularyQuizzes.mockResolvedValue({ items: [] });
    service.getAccessibleVocabularyQuizWords.mockResolvedValue({
      quizId,
      items: [],
    });
    await request(app.getHttpServer())
      .get('/vocabulary/quizzes')
      .set('Authorization', 'Bearer fake')
      .expect(200);
    await request(app.getHttpServer())
      .get(`/vocabulary/quizzes/${quizId}/words`)
      .set('Authorization', 'Bearer fake')
      .expect(200);
    expect(service.listAccessibleVocabularyQuizzes).toHaveBeenCalledWith(
      'authenticated-owner',
      undefined,
      undefined,
      undefined,
    );
    expect(service.getAccessibleVocabularyQuizWords).toHaveBeenCalledWith(
      quizId,
      'authenticated-owner',
    );
  });

  it('documents auth, DTO constraints, upload format, UUID and success/error statuses', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    const create = doc.paths['/vocabulary/quizzes'].post!;
    expect(create.security).toContainEqual({ 'access-token': [] });
    expect(Object.keys(create.responses)).toEqual(
      expect.arrayContaining(['201', '400', '401']),
    );
    expect(doc.components?.schemas?.CreateVocabularyQuizDto).toMatchObject({
      required: ['title'],
      properties: { title: { maxLength: 200 } },
    });
    const upload = doc.paths['/vocabulary/quizzes/{quizId}/import'].post!;
    expect(upload.security).toContainEqual({ 'access-token': [] });
    expect(Object.keys(upload.responses)).toEqual(
      expect.arrayContaining(['200', '400', '401', '404', '413']),
    );
    expect(upload.requestBody).toMatchObject({
      content: { 'multipart/form-data': { schema: { required: ['file'] } } },
    });
    expect(upload.parameters).toContainEqual(
      expect.objectContaining({
        name: 'quizId',
        schema: { format: 'uuid', type: 'string' },
      }),
    );
  });
});
