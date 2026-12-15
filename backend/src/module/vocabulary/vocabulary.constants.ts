export const VOCABULARY_LEVELS = ['N1', 'N2', 'N3', 'N4', 'N5'] as const;

export type VocabularyLevel = (typeof VOCABULARY_LEVELS)[number];
