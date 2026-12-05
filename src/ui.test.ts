import { expect, test } from 'vitest';
import { parseUtc } from './ui';

test('dates typed into "Go to date" are read as UTC, with or without a time', () => {
  expect(parseUtc('1979-03-05')).toBe(Date.UTC(1979, 2, 5));
  expect(parseUtc(' 1979-03-05 12:05 ')).toBe(Date.UTC(1979, 2, 5, 12, 5));
  expect(parseUtc('March 5th')).toBeUndefined();
  expect(parseUtc('1979-13-45')).toBeUndefined();
});
