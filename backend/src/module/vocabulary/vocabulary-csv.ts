import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ErrorCode } from '../../common/errors/error-code.js';
import type { ImportedVocabularyWord } from './interfaces/vocabulary-import.interface.js';

function invalidCsv(record: number, reason: string): never {
  throw new BadRequestException(`CSV record ${record}: ${reason}`, {
    errorCode: ErrorCode.BAD_REQUEST,
  });
}

// Bounded CSV state machine: quoted newlines and double quotes are data, not separators.
export function parseVocabularyCsv(buffer: Buffer): ImportedVocabularyWord[] {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return invalidCsv(1, 'UTF-8 is required');
  }
  text = text.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [],
    field = '',
    quoted = false,
    closed = false;
  const finishField = () => {
    row.push(field);
    field = '';
    closed = false;
  };
  const finishRow = () => {
    finishField();
    if (row.some((value) => value.trim() !== '')) records.push(row);
    row = [];
    if (records.length > 501)
      invalidCsv(records.length, 'maximum 500 words per file');
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else field += char;
      continue;
    }
    if (char === ',') finishField();
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      finishRow();
    } else if (char === '"' && field === '' && !closed) quoted = true;
    else if (char === '"' || closed)
      invalidCsv(records.length + 1, 'invalid quoting');
    else field += char;
  }
  if (quoted) invalidCsv(records.length + 1, 'unterminated quote');
  if (field !== '' || row.length || closed) finishRow();
  const header = records.shift()?.map((value) => value.trim());
  if (header?.join(',') !== 'word,reading,meaning,example,level') {
    invalidCsv(1, 'expected header word,reading,meaning,example,level');
  }
  if (!records.length) invalidCsv(2, 'at least one word is required');
  const seen = new Set<string>();
  return records.map((record, index) => {
    const line = index + 2;
    if (record.length !== 5) invalidCsv(line, 'expected 5 fields');
    const [word, reading, meaning, example, level] = record.map((value) =>
      value.normalize('NFC').trim(),
    );
    if (!word || !reading || !meaning)
      invalidCsv(line, 'word, reading and meaning are required');
    if (
      word.length > 200 ||
      reading.length > 200 ||
      meaning.length > 2000 ||
      example.length > 4000
    ) {
      invalidCsv(line, 'field exceeds maximum length');
    }
    if (record.some((value) => value.includes('\0')))
      invalidCsv(line, 'NUL is not allowed');
    if (level && !/^N[1-5]$/.test(level))
      invalidCsv(line, 'level must be N1-N5 or empty');
    const key = JSON.stringify([word, reading, meaning]);
    if (seen.has(key)) invalidCsv(line, 'duplicate word, reading and meaning');
    seen.add(key);
    return {
      id: randomUUID(),
      word,
      reading,
      meaning,
      example: example || null,
      level: level || null,
    };
  });
}
