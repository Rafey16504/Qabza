import { describe, expect, it } from 'vitest';

import { en } from '@/i18n/strings/en';

import { spokenDistance, voicePhrase } from './voicePhrases';

describe('spokenDistance', () => {
  it('rounds to what is easy to hear', () => {
    expect(spokenDistance(4, en.units)).toBe('10 metres');
    expect(spokenDistance(78, en.units)).toBe('80 metres');
    expect(spokenDistance(149, en.units)).toBe('150 metres');
    expect(spokenDistance(612, en.units)).toBe('600 metres');
    expect(spokenDistance(990, en.units)).toBe('1 kilometre');
    expect(spokenDistance(1520, en.units)).toBe('1.5 kilometres');
  });
});

describe('voicePhrase', () => {
  it('words each announcement', () => {
    expect(
      voicePhrase({ kind: 'joined', next: { kind: 'turn', turn: 'turnLeft', distanceM: 410 } }, en),
    ).toBe('On route. In 400 metres, turn left.');
    expect(voicePhrase({ kind: 'turnSoon', turn: 'turnRight', distanceM: 80 }, en)).toBe(
      'In 80 metres, turn right.',
    );
    expect(
      voicePhrase({ kind: 'turnNow', turn: 'sharpLeft', then: null, continueM: null }, en),
    ).toBe('Turn sharp left.');
    expect(
      voicePhrase({ kind: 'turnNow', turn: 'turnRight', then: 'slightLeft', continueM: null }, en),
    ).toBe('Turn right, then bear left.');
    expect(voicePhrase({ kind: 'turnNow', turn: 'uTurn', then: null, continueM: 640 }, en)).toBe(
      'Turn around, then continue for 650 metres.',
    );
    expect(voicePhrase({ kind: 'offRoute' }, en)).toBe('Off route.');
    expect(
      voicePhrase({ kind: 'backOnRoute', next: { kind: 'finish', loop: true, distanceM: 60 } }, en),
    ).toBe('Back on route. Loop closing in 60 metres.');
    expect(
      voicePhrase(
        { kind: 'backOnRoute', next: { kind: 'finish', loop: false, distanceM: 300 } },
        en,
      ),
    ).toBe('Back on route. Route ends in 300 metres.');
    expect(voicePhrase({ kind: 'finishSoon', distanceM: 80 }, en)).toBe(
      'Loop closing in 80 metres.',
    );
    expect(voicePhrase({ kind: 'arrived', loop: true }, en)).toBe('Loop closed. Route complete.');
    expect(voicePhrase({ kind: 'arrived', loop: false }, en)).toBe(
      "You've arrived. Route complete.",
    );
  });
});
