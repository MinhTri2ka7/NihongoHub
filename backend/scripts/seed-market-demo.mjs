import { config } from 'dotenv';
import { Client } from 'pg';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

config({ path: ['.env.local', '.env'], quiet: true });

const products = [
  {
    id: 'vocabulary-n5',
    slug: 'tu-vung-n5-hoc-qua-hinh-anh',
    title: 'Từ vựng N5 — Học qua hình ảnh',
    japaneseTitle: 'ことば N5',
    category: 'ebook',
    level: 'N5',
    pages: 128,
    priceVnd: 49000,
    stockQuantity: 100,
    description:
      'Học từ vựng nền tảng qua những chủ đề gần gũi: gia đình, trường học, đồ ăn và cuộc sống thường ngày. Mỗi nhóm từ đi cùng hình minh họa, cách đọc và ví dụ ngắn để bạn dễ ghi nhớ.',
    contents: [
      'Từ vựng theo chủ đề, kèm cách đọc và nghĩa tiếng Việt.',
      'Ví dụ ngắn để làm quen với cách dùng từ trong câu.',
      'Bài luyện tập và phần ôn tập sau mỗi chủ đề.',
    ],
    background: '#527ea9',
    foreground: '#fff9e9',
    symbol: 'あ',
  },
  {
    id: 'grammar-n4',
    slug: 'ngu-phap-n4-ghi-nho-that-de',
    title: 'Ngữ pháp N4 — Ghi nhớ thật dễ',
    japaneseTitle: '文法ノート',
    category: 'document',
    level: 'N4',
    pages: 86,
    priceVnd: 39000,
    stockQuantity: 100,
    description:
      'Hệ thống mẫu ngữ pháp N4 theo tình huống sử dụng. Giải thích tiếng Việt và các ví dụ đối chiếu giúp bạn phân biệt những cấu trúc dễ nhầm.',
    contents: [
      'Mẫu câu chia theo tình huống sử dụng.',
      'Giải thích và so sánh các cấu trúc tương tự.',
      'Bài tập tự kiểm tra cùng đáp án tham khảo.',
    ],
    background: '#f4dca3',
    foreground: '#654d2e',
    symbol: '文',
  },
  {
    id: 'jlpt-n3',
    slug: 'bo-10-de-luyen-thi-jlpt-n3',
    title: 'Bộ 10 đề luyện thi JLPT N3',
    japaneseTitle: '日本語能力試験',
    category: 'exam',
    level: 'N3',
    pages: 240,
    priceVnd: 89000,
    stockQuantity: 100,
    description:
      'Bộ đề tổng hợp để luyện từ vựng, ngữ pháp và đọc hiểu ở trình độ N3. Có đáp án và hướng dẫn tự kiểm tra sau mỗi lượt luyện.',
    contents: [
      '10 bộ đề chia theo từng phần kiến thức.',
      'Đáp án và giải thích cho các câu hỏi.',
      'Gợi ý phân bổ thời gian và ghi lại lỗi thường gặp.',
    ],
    background: '#6e9788',
    foreground: '#fff8e7',
    symbol: 'N3',
  },
  {
    id: 'reading-n5',
    slug: 'doc-hieu-n5-chuyen-nho-moi-ngay',
    title: 'Đọc hiểu N5 — Chuyện nhỏ mỗi ngày',
    japaneseTitle: 'まいにち読む',
    category: 'ebook',
    level: 'N5',
    pages: 96,
    priceVnd: 45000,
    stockQuantity: 100,
    description:
      'Những đoạn đọc ngắn về sinh hoạt hằng ngày giúp bạn làm quen cách diễn đạt tự nhiên và củng cố từ vựng N5 theo ngữ cảnh.',
    contents: [
      'Bài đọc ngắn theo chủ đề cuộc sống.',
      'Từ mới và giải thích cấu trúc trong bài.',
      'Câu hỏi đọc hiểu để ôn lại nội dung.',
    ],
    background: '#e8ab8c',
    foreground: '#5f3529',
    symbol: '日',
  },
  {
    id: 'kanji-n4',
    slug: 'kanji-n4-viet-va-nho-300-chu',
    title: 'Kanji N4 — Viết và nhớ 300 chữ',
    japaneseTitle: '漢字れんしゅう',
    category: 'document',
    level: 'N4',
    pages: 150,
    priceVnd: 59000,
    stockQuantity: 100,
    description:
      'Luyện viết và ghi nhớ Kanji theo nhóm nghĩa, có cách đọc, thứ tự nét và khoảng trống để bạn thực hành mỗi ngày.',
    contents: [
      'Kanji chia theo nhóm nghĩa dễ liên tưởng.',
      'Cách đọc và từ ghép thường gặp.',
      'Trang luyện viết và bài tập ghi nhớ.',
    ],
    background: '#aaa0c7',
    foreground: '#342e52',
    symbol: '字',
  },
  {
    id: 'jlpt-n2',
    slug: 'bo-de-n2-san-sang-chinh-phuc',
    title: 'Bộ đề N2 — Sẵn sàng chinh phục',
    japaneseTitle: '合格へ N2',
    category: 'exam',
    level: 'N2',
    pages: 280,
    priceVnd: 99000,
    stockQuantity: 100,
    description:
      'Bộ tài liệu ôn luyện N2 theo cấu trúc đề, dành cho người muốn hệ thống kiến thức và luyện phân bổ thời gian khi làm bài.',
    contents: [
      'Đề luyện tổng hợp và bài tập theo từng phần.',
      'Phân tích đáp án và những lỗi dễ mắc.',
      'Bảng theo dõi kết quả để lên kế hoạch ôn tập.',
    ],
    background: '#397c8c',
    foreground: '#fff5dc',
    symbol: '合',
  },
];

function escapeXml(value) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&apos;',
      })[character],
  );
}

function coverSvg(product) {
  const title = escapeXml(product.japaneseTitle);
  const symbol = escapeXml(product.symbol);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="900" viewBox="0 0 640 900">
  <rect width="640" height="900" rx="24" fill="${product.background}"/>
  <rect x="26" y="26" width="588" height="848" rx="18" fill="none" stroke="${product.foreground}" stroke-opacity=".38" stroke-width="2"/>
  <path d="M0 650 Q320 560 640 650 V900 H0Z" fill="${product.foreground}" fill-opacity=".12"/>
  <text x="72" y="112" fill="${product.foreground}" font-family="sans-serif" font-size="24" font-weight="700" letter-spacing="5">NIHONGO HUB</text>
  <path d="M72 145h110" stroke="${product.foreground}" stroke-width="4" stroke-linecap="round" opacity=".7"/>
  <text x="320" y="445" text-anchor="middle" fill="${product.foreground}" font-family="sans-serif" font-size="112" font-weight="700">${symbol}</text>
  <text x="320" y="565" text-anchor="middle" fill="${product.foreground}" font-family="sans-serif" font-size="44" font-weight="600">${title}</text>
  <text x="320" y="790" text-anchor="middle" fill="${product.foreground}" font-family="sans-serif" font-size="23" letter-spacing="4" opacity=".84">LEARN JAPANESE</text>
</svg>`;
}

const required = [
  'DATABASE_URL',
  'R2_ENABLED',
  'R2_BUCKET',
  'R2_ENDPOINT',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
];
if (
  required.some((name) => !process.env[name]) ||
  process.env.R2_ENABLED !== 'true'
) {
  throw new Error('Database and enabled R2 configuration are required');
}
const databaseUrl = new URL(process.env.DATABASE_URL);
if (
  !['localhost', '127.0.0.1', '::1'].includes(databaseUrl.hostname) ||
  databaseUrl.pathname !== '/nihongo' ||
  process.env.R2_BUCKET !== 'nihongo'
) {
  throw new Error(
    'Demo seed is restricted to the local nihongo database and R2 bucket',
  );
}

const storage = new S3Client({
  region: process.env.R2_REGION || 'auto',
  endpoint: process.env.R2_ENDPOINT,
  forcePathStyle: process.env.R2_FORCE_PATH_STYLE === 'true',
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});
const database = new Client({ connectionString: process.env.DATABASE_URL });
let stage = 'local PostgreSQL connection';

try {
  await database.connect();
  stage = 'R2 cover upload';
  for (const product of products) {
    const objectKey = `market/demo-products/${product.slug}/cover.svg`;
    await storage.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: objectKey,
        Body: coverSvg(product),
        ContentType: 'image/svg+xml',
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  }

  stage = 'PostgreSQL catalog write';
  await database.query('BEGIN');
  for (const product of products) {
    const objectKey = `market/demo-products/${product.slug}/cover.svg`;
    stage = `product upsert (${product.id})`;
    await database.query(
      `INSERT INTO market_products
        (id, slug, title, japanese_title, category, level, pages, price_vnd, stock_quantity, description, contents, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,'published')
       ON CONFLICT (id) DO UPDATE SET
        slug=EXCLUDED.slug, title=EXCLUDED.title, japanese_title=EXCLUDED.japanese_title,
        category=EXCLUDED.category, level=EXCLUDED.level, pages=EXCLUDED.pages,
        price_vnd=EXCLUDED.price_vnd, description=EXCLUDED.description,
        contents=EXCLUDED.contents, status='published', updated_at=now()`,
      [
        product.id,
        product.slug,
        product.title,
        product.japaneseTitle,
        product.category,
        product.level,
        product.pages,
        product.priceVnd,
        product.stockQuantity,
        product.description,
        JSON.stringify(product.contents),
      ],
    );
    stage = `cover reset (${product.id})`;
    await database.query(
      'UPDATE market_product_images SET is_cover=false WHERE product_id=$1 AND is_cover=true',
      [product.id],
    );
    stage = `cover record (${product.id})`;
    await database.query(
      `INSERT INTO market_product_images (product_id, object_key, alt_text, display_order, is_cover)
       VALUES ($1,$2,$3,1,true)
       ON CONFLICT (product_id, display_order) DO UPDATE SET
        object_key=EXCLUDED.object_key, alt_text=EXCLUDED.alt_text, is_cover=true`,
      [product.id, objectKey, `Bìa ${product.title}`],
    );
  }
  await database.query('COMMIT');
  process.stdout.write(
    `Seeded ${products.length} demo market products and R2 covers.\n`,
  );
} catch (error) {
  await database.query('ROLLBACK').catch(() => undefined);
  const diagnostic =
    error && typeof error === 'object'
      ? [
          error.code,
          error.table,
          error.column,
          error.constraint,
          typeof error.message === 'string'
            ? error.message.split('\n')[0].slice(0, 180)
            : '',
        ]
          .filter(Boolean)
          .join(' ')
      : '';
  process.stderr.write(
    `Demo market seed failed during ${stage}${diagnostic ? ` (${diagnostic})` : ''}. Check access and retry.\n`,
  );
  process.exitCode = 1;
} finally {
  await database.end().catch(() => undefined);
  storage.destroy();
}
