import { BadRequestException } from '@nestjs/common';
import { parseVocabularyCsv } from '../../../../src/module/vocabulary/vocabulary-csv.js';

const header = 'word,reading,meaning,example,level';
const parse = (text: string) => parseVocabularyCsv(Buffer.from(text));

describe('Vocabulary CSV', () => {
  it('parses UTF-8 BOM, CRLF, quoted commas/newlines and escaped quotes without losing order', () => {
    const words = parse(
      '\uFEFF' +
        header +
        '\r\n猫,ねこ,"mèo, thú cưng","say ""cat""\nnext",N5\r\n犬,いぬ,chó,,',
    );
    expect(words).toMatchObject([
      {
        word: '猫',
        reading: 'ねこ',
        meaning: 'mèo, thú cưng',
        example: 'say "cat"\nnext',
        level: 'N5',
      },
      {
        word: '犬',
        reading: 'いぬ',
        meaning: 'chó',
        example: null,
        level: null,
      },
    ]);
    expect(new Set(words.map((word) => word.id)).size).toBe(2);
  });

  it.each([
    ['owner_id,reading,meaning,example,level\na,b,c,,', 'header'],
    [header, 'at least one'],
    [header + '\na,b,,,N5', 'required'],
    [header + '\na,b,c,,N6', 'level'],
    [header + '\na,b,c', '5 fields'],
    [header + '\n"a,b,c,,N5', 'unterminated'],
    [header + '\na"x,b,c,,N5', 'quoting'],
    [header + '\n"a"x,b,c,,N5', 'quoting'],
    [header + '\na,b,c,,N5\n a , b , c ,,N4', 'duplicate'],
    [header + '\na,b,c\0,,N5', 'NUL'],
    [header + '\n' + 'x'.repeat(201) + ',b,c,,N5', 'length'],
  ])(
    'rejects invalid records without exposing content (%s)',
    (csv, message) => {
      expect(() => parse(csv)).toThrow(BadRequestException);
      expect(() => parse(csv)).toThrow(message);
    },
  );

  it('rejects malformed UTF-8', () => {
    expect(() => parseVocabularyCsv(Buffer.from([0xc3, 0x28]))).toThrow(
      'UTF-8',
    );
  });

  it('accepts 500 records and rejects 501', () => {
    const rows = Array.from(
      { length: 500 },
      (_, i) => `word${i},reading,meaning,,N5`,
    );
    expect(parse(header + '\n' + rows.join('\n'))).toHaveLength(500);
    expect(() =>
      parse(header + '\n' + rows.join('\n') + '\nextra,reading,meaning,,N5'),
    ).toThrow('maximum 500');
  });
});
