import { describe, expect, it } from 'vitest';

import { nextStartStep, type StartNeeds } from './startSteps';

const none: StartNeeds = { background: false, notifications: false, motion: false };

describe('nextStartStep', () => {
  it('asks for notifications after location when the recording notification would be hidden', () => {
    expect(nextStartStep('location', { ...none, notifications: true }, false)).toBe(
      'notifications',
    );
  });

  it('keeps the order background → notifications → motion → countdown', () => {
    const all: StartNeeds = { background: true, notifications: true, motion: true };
    expect(nextStartStep('location', all, true)).toBe('background');
    expect(nextStartStep('background', all, true)).toBe('notifications');
    expect(nextStartStep('notifications', all, true)).toBe('motion');
    expect(nextStartStep('motion', all, true)).toBe('countdown');
  });

  it('never asks a step that ended again', () => {
    expect(nextStartStep('notifications', { ...none, notifications: true }, false)).toBe('record');
    expect(nextStartStep('motion', { ...none, motion: true, notifications: true }, false)).toBe(
      'record',
    );
  });

  it('records at once when nothing is needed', () => {
    expect(nextStartStep('location', none, false)).toBe('record');
    expect(nextStartStep('location', none, true)).toBe('countdown');
  });
});
