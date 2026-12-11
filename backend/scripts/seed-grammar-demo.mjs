import { config } from 'dotenv';
import { Client } from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });

const topicIds = {
  basics: '11110000-0000-4000-8000-000000000001',
  teForm: '11110000-0000-4000-8000-000000000002',
};

const stageIds = {
  particlesWaMo: '22220000-0000-4000-8000-000000000001',
  particlesNoKa: '22220000-0000-4000-8000-000000000002',
  teFormGroupOne: '22220000-0000-4000-8000-000000000003',
  teFormUsage: '22220000-0000-4000-8000-000000000004',
};

const pointIds = {
  waMo: '33330000-0000-4000-8000-000000000001',
  noKa: '33330000-0000-4000-8000-000000000002',
  teFormConjugation: '33330000-0000-4000-8000-000000000003',
  teFormUsage: '33330000-0000-4000-8000-000000000004',
};

const questions = [
  {
    id: '44440000-0000-4000-8000-000000000001',
    stageId: stageIds.particlesWaMo,
    pointId: pointIds.waMo,
    type: 'CHOOSE_PATTERN',
    prompt: 'わたし（　）学生です。',
    explanation: 'は đánh dấu chủ đề của câu: “Về tôi thì là học sinh”.',
    choices: ['は', 'を', 'に', 'で'],
    correctChoice: 0,
  },
  {
    id: '44440000-0000-4000-8000-000000000002',
    stageId: stageIds.particlesWaMo,
    pointId: pointIds.waMo,
    type: 'REORDER_SENTENCE',
    prompt: 'Sắp xếp các cụm từ thành câu hoàn chỉnh.',
    explanation: 'Trật tự câu cơ bản: chủ đề + danh từ + です。',
    reorder: ['わたしは', '学生', 'です。'],
  },
  {
    id: '44440000-0000-4000-8000-000000000003',
    stageId: stageIds.particlesWaMo,
    pointId: pointIds.waMo,
    type: 'DIALOGUE_GAP',
    prompt: 'Chọn từ phù hợp để hoàn thành hội thoại.',
    context: 'A: 田中さんは先生ですか。\nB: はい、田中さんは（　）です。',
    explanation: '先生 nghĩa là giáo viên và phù hợp với câu hỏi.',
    choices: ['先生', '学生', '本', '学校'],
    correctChoice: 0,
  },
  {
    id: '44440000-0000-4000-8000-000000000004',
    stageId: stageIds.particlesWaMo,
    pointId: pointIds.waMo,
    type: 'REWRITE_SENTENCE',
    prompt: 'Viết lại câu ở dạng phủ định lịch sự: これは本です。',
    explanation: 'Danh từ + ではありません tạo câu phủ định lịch sự.',
    answers: ['これは本ではありません。'],
  },
  {
    id: '44440000-0000-4000-8000-000000000005',
    stageId: stageIds.particlesNoKa,
    pointId: pointIds.noKa,
    type: 'CHOOSE_PATTERN',
    prompt: 'わたし（　）本です。',
    explanation: 'の nối hai danh từ và biểu thị sở hữu: quyển sách của tôi.',
    choices: ['の', 'は', 'を', 'へ'],
    correctChoice: 0,
  },
  {
    id: '44440000-0000-4000-8000-000000000006',
    stageId: stageIds.particlesNoKa,
    pointId: pointIds.noKa,
    type: 'REORDER_SENTENCE',
    prompt: 'Sắp xếp các cụm từ thành câu hoàn chỉnh.',
    explanation: 'の đặt giữa 日本語 và 本 để nói “sách tiếng Nhật”.',
    reorder: ['これは', '日本語', 'の', '本です。'],
  },
  {
    id: '44440000-0000-4000-8000-000000000007',
    stageId: stageIds.particlesNoKa,
    pointId: pointIds.noKa,
    type: 'DIALOGUE_GAP',
    prompt: 'Chọn trợ từ phù hợp để hoàn thành câu trả lời.',
    context: 'A: これはあなたのかばんですか。\nB: はい、私（　）です。',
    explanation: 'の thay cho danh từ đã biết, ở đây là かばん.',
    choices: ['の', 'に', 'を', 'で'],
    correctChoice: 0,
  },
  {
    id: '44440000-0000-4000-8000-000000000008',
    stageId: stageIds.particlesNoKa,
    pointId: pointIds.noKa,
    type: 'REWRITE_SENTENCE',
    prompt: 'Đổi câu sau thành câu hỏi xác nhận: これは辞書です。',
    explanation: 'Thêm か ở cuối câu lịch sự để tạo câu hỏi.',
    answers: ['これは辞書ですか。', 'これは辞書ですか'],
  },
  {
    id: '44440000-0000-4000-8000-000000000009',
    stageId: stageIds.teFormGroupOne,
    pointId: pointIds.teFormConjugation,
    type: 'CHOOSE_PATTERN',
    prompt: 'Động từ 行きます ở thể て là gì?',
    explanation: '行きます là ngoại lệ của nhóm 1: 行って.',
    choices: ['行って', '行いて', '行んで', '行して'],
    correctChoice: 0,
  },
  {
    id: '44440000-0000-4000-8000-000000000010',
    stageId: stageIds.teFormGroupOne,
    pointId: pointIds.teFormConjugation,
    type: 'REORDER_SENTENCE',
    prompt: 'Sắp xếp thành câu yêu cầu đi đến trường.',
    explanation: 'Mẫu yêu cầu là động từ thể て + ください.',
    reorder: ['学校へ', '行って', 'ください。'],
  },
  {
    id: '44440000-0000-4000-8000-000000000011',
    stageId: stageIds.teFormGroupOne,
    pointId: pointIds.teFormConjugation,
    type: 'DIALOGUE_GAP',
    prompt: 'Chọn cách chia đúng của 読みます.',
    context: 'A: この本を読んでください。\nB: はい、今（　）。',
    explanation: '読んで là thể て của 読みます.',
    choices: ['読みます', '読んで', '読んだ', '読むて'],
    correctChoice: 1,
  },
  {
    id: '44440000-0000-4000-8000-000000000012',
    stageId: stageIds.teFormGroupOne,
    pointId: pointIds.teFormConjugation,
    type: 'REWRITE_SENTENCE',
    prompt: 'Viết lại câu, đổi 飲みます sang thể て: 水を飲みます。',
    explanation: '飲みます chuyển thành 飲んで ở thể て.',
    answers: ['水を飲んで。'],
  },
  {
    id: '44440000-0000-4000-8000-000000000013',
    stageId: stageIds.teFormUsage,
    pointId: pointIds.teFormUsage,
    type: 'CHOOSE_PATTERN',
    prompt: 'Điền vào chỗ trống: ここで写真を（　）もいいですか。',
    explanation: '撮って là thể て của 撮ります, dùng trước もいいですか.',
    choices: ['撮って', '撮りて', '撮んで', '撮して'],
    correctChoice: 0,
  },
  {
    id: '44440000-0000-4000-8000-000000000014',
    stageId: stageIds.teFormUsage,
    pointId: pointIds.teFormUsage,
    type: 'REORDER_SENTENCE',
    prompt: 'Sắp xếp thành câu xin phép mở cửa sổ.',
    explanation: 'Mẫu xin phép: động từ thể て + もいいですか.',
    reorder: ['窓を', '開けて', 'もいいですか。'],
  },
  {
    id: '44440000-0000-4000-8000-000000000015',
    stageId: stageIds.teFormUsage,
    pointId: pointIds.teFormUsage,
    type: 'DIALOGUE_GAP',
    prompt: 'Chọn lời đáp phù hợp với câu xin phép.',
    context: 'A: ここに座ってもいいですか。\nB: はい、（　）。',
    explanation: 'どうぞ là lời đáp tự nhiên khi đồng ý cho phép.',
    choices: ['どうぞ', 'だめです', 'ありがとう', 'どこですか'],
    correctChoice: 0,
  },
  {
    id: '44440000-0000-4000-8000-000000000016',
    stageId: stageIds.teFormUsage,
    pointId: pointIds.teFormUsage,
    type: 'REWRITE_SENTENCE',
    prompt: 'Đổi câu mệnh lệnh sang lời yêu cầu lịch sự: ちょっと待ちます。',
    explanation: '待ちます chuyển thành 待って, sau đó thêm ください.',
    answers: ['ちょっと待ってください。', 'ちょっと待ってください'],
  },
];

function makeChildId(prefix, questionId, index) {
  return `${prefix}${questionId.slice(-3).padStart(11, '0')}${index}`;
}

const topics = [
  {
    id: topicIds.basics,
    slug: 'ngu-phap-n5-cau-co-ban',
    title: 'Câu cơ bản và trợ từ',
    description: 'Làm quen trật tự câu tiếng Nhật và các trợ từ N5 thường gặp.',
    category: 'Câu cơ bản',
    order: 1,
    stages: [
      {
        id: stageIds.particlesWaMo,
        number: 1,
        title: 'Trợ từ は và も',
        description: 'Đánh dấu chủ đề câu và diễn đạt ý “cũng”.',
        point: {
          id: pointIds.waMo,
          title: 'Chủ đề câu với は',
          pattern: 'N は ... です',
          explanation: 'は đánh dấu chủ đề đang được nói đến trong câu.',
        },
      },
      {
        id: stageIds.particlesNoKa,
        number: 2,
        title: 'Trợ từ の và câu hỏi か',
        description: 'Nối danh từ để chỉ sở hữu và tạo câu hỏi lịch sự.',
        point: {
          id: pointIds.noKa,
          title: 'Sở hữu với の, câu hỏi với か',
          pattern: 'N1 の N2 / câu + か',
          explanation:
            'の nối danh từ; か đặt cuối câu để tạo câu hỏi lịch sự.',
        },
      },
    ],
  },
  {
    id: topicIds.teForm,
    slug: 'ngu-phap-n5-dong-tu-the',
    title: 'Động từ và thể て',
    description:
      'Luyện cách chia động từ và dùng thể て trong giao tiếp cơ bản.',
    category: 'Động từ',
    order: 2,
    stages: [
      {
        id: stageIds.teFormGroupOne,
        number: 1,
        title: 'Chia động từ sang thể て',
        description: 'Nhận biết cách chia thể て của các động từ thường gặp.',
        point: {
          id: pointIds.teFormConjugation,
          title: 'Cách chia thể て',
          pattern: 'Vて',
          explanation:
            'Thể て thay đổi theo nhóm động từ; 行きます là ngoại lệ.',
        },
      },
      {
        id: stageIds.teFormUsage,
        number: 2,
        title: 'Yêu cầu và xin phép',
        description: 'Dùng thể て để nhờ vả, yêu cầu và xin phép.',
        point: {
          id: pointIds.teFormUsage,
          title: 'Yêu cầu và xin phép',
          pattern: 'Vてください / Vてもいいですか',
          explanation:
            'ください tạo lời yêu cầu lịch sự; てもいいですか dùng để xin phép.',
        },
      },
    ],
  },
];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');

  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query('BEGIN');
    if (process.argv.includes('--reset')) {
      await client.query(
        "DELETE FROM grammar_topics WHERE slug IN ('ngu-phap-n5-cau-co-ban', 'ngu-phap-n5-dong-tu-the')",
      );
      await client.query('COMMIT');
      process.stdout.write('Grammar demo content removed.\n');
      return;
    }

    for (const topic of topics) {
      await client.query(
        `INSERT INTO grammar_topics (id, slug, title, description, category, jlpt_level, order_index, status)
         VALUES ($1, $2, $3, $4, $5, 'N5', $6, 'published')
         ON CONFLICT (id) DO UPDATE SET slug = EXCLUDED.slug, title = EXCLUDED.title,
           description = EXCLUDED.description, category = EXCLUDED.category,
           jlpt_level = EXCLUDED.jlpt_level,
           order_index = EXCLUDED.order_index, status = EXCLUDED.status`,
        [
          topic.id,
          topic.slug,
          topic.title,
          topic.description,
          topic.category,
          topic.order,
        ],
      );

      for (const stage of topic.stages) {
        await client.query(
          `INSERT INTO grammar_stages (id, topic_id, stage_number, title, description)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET topic_id = EXCLUDED.topic_id,
             stage_number = EXCLUDED.stage_number, title = EXCLUDED.title,
             description = EXCLUDED.description`,
          [stage.id, topic.id, stage.number, stage.title, stage.description],
        );
        await client.query(
          `INSERT INTO grammar_points (id, stage_id, title, pattern, explanation, order_index)
           VALUES ($1, $2, $3, $4, $5, 1)
           ON CONFLICT (id) DO UPDATE SET stage_id = EXCLUDED.stage_id,
             title = EXCLUDED.title, pattern = EXCLUDED.pattern,
             explanation = EXCLUDED.explanation, order_index = EXCLUDED.order_index`,
          [
            stage.point.id,
            stage.id,
            stage.point.title,
            stage.point.pattern,
            stage.point.explanation,
          ],
        );
      }
    }

    for (const [questionOrder, question] of questions.entries()) {
      await client.query(
        `INSERT INTO grammar_questions
           (id, stage_id, grammar_point_id, type_key, prompt, context, explanation, question_order, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'published')
         ON CONFLICT (id) DO UPDATE SET stage_id = EXCLUDED.stage_id,
           grammar_point_id = EXCLUDED.grammar_point_id, type_key = EXCLUDED.type_key,
           prompt = EXCLUDED.prompt, context = EXCLUDED.context,
           explanation = EXCLUDED.explanation, question_order = EXCLUDED.question_order,
           status = EXCLUDED.status`,
        [
          question.id,
          question.stageId,
          question.pointId,
          question.type,
          question.prompt,
          question.context ?? null,
          question.explanation,
          (questionOrder % 4) + 1,
        ],
      );

      if (question.choices) {
        for (const [optionOrder, optionText] of question.choices.entries()) {
          const optionId = makeChildId(
            '55550000-0000-4000-8000-',
            question.id,
            optionOrder,
          );
          await client.query(
            `INSERT INTO grammar_choice_options
               (id, question_id, option_text, is_correct, option_order)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (id) DO UPDATE SET question_id = EXCLUDED.question_id,
               option_text = EXCLUDED.option_text, is_correct = EXCLUDED.is_correct,
               option_order = EXCLUDED.option_order`,
            [
              optionId,
              question.id,
              optionText,
              optionOrder === question.correctChoice,
              optionOrder + 1,
            ],
          );
        }
      }

      if (question.reorder) {
        for (const [position, itemText] of question.reorder.entries()) {
          const itemId = makeChildId(
            '66660000-0000-4000-8000-',
            question.id,
            position,
          );
          await client.query(
            `INSERT INTO grammar_reorder_items (id, question_id, item_text, correct_position)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (id) DO UPDATE SET question_id = EXCLUDED.question_id,
               item_text = EXCLUDED.item_text, correct_position = EXCLUDED.correct_position`,
            [itemId, question.id, itemText, position + 1],
          );
        }
      }

      if (question.answers) {
        for (const [answerOrder, expectedText] of question.answers.entries()) {
          const answerId = makeChildId(
            '77770000-0000-4000-8000-',
            question.id,
            answerOrder,
          );
          await client.query(
            `INSERT INTO grammar_rewrite_answers (id, question_id, expected_text, match_mode)
             VALUES ($1, $2, $3, 'normalized')
             ON CONFLICT (id) DO UPDATE SET question_id = EXCLUDED.question_id,
               expected_text = EXCLUDED.expected_text, match_mode = EXCLUDED.match_mode`,
            [answerId, question.id, expectedText],
          );
        }
      }
    }

    await client.query('COMMIT');
    process.stdout.write(
      'Grammar demo content seeded: 2 topics, 4 stages, 16 questions.\n',
    );
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  process.stderr.write(`Grammar demo seed failed: ${error.message}\n`);
  process.exitCode = 1;
});
