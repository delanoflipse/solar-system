import { expect, test } from 'vitest';
import { airlinerTravelSeconds, formatDistance, formatDuration, lightTravelSeconds } from './scale';

const AU_KM = 149597870.7;

test('light takes 1.3 seconds to the Moon and 8.3 minutes from the Sun', () => {
  expect(formatDuration(lightTravelSeconds(384400))).toBe('1.3 seconds');
  expect(formatDuration(lightTravelSeconds(AU_KM))).toBe('8.3 minutes');
});

test('an airliner would take 18 days to the Moon and 19 years to the Sun', () => {
  expect(formatDuration(airlinerTravelSeconds(384400))).toBe('18 days');
  expect(formatDuration(airlinerTravelSeconds(AU_KM))).toBe('19 years');
});

test('distances read in the unit that suits them', () => {
  expect(formatDistance(0.0037)).toBe('3.7 m');
  expect(formatDistance(12742)).toBe('12,740 km');
  expect(formatDistance(384400)).toBe('384,400 km');
  expect(formatDistance(AU_KM)).toBe('150 million km');
  expect(formatDistance(40 * AU_KM)).toBe('6 billion km');
});
