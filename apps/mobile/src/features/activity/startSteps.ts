/** The one-time questions before recording, in the order they are asked. */
export type StartStep = 'location' | 'background' | 'notifications' | 'motion';

/** Which one-time questions still need asking (each check is read fresh at Start). */
export interface StartNeeds {
  background: boolean;
  notifications: boolean;
  motion: boolean;
}

const order: readonly StartStep[] = ['location', 'background', 'notifications', 'motion'];

/**
 * What comes after the step that just ended: the next question still needed, then the countdown (if chosen), then
 * recording. Only steps after `after` are considered, so a question is never asked twice in one Start.
 */
export function nextStartStep(
  after: StartStep,
  needs: StartNeeds,
  countdown: boolean,
): Exclude<StartStep, 'location'> | 'countdown' | 'record' {
  for (const step of order.slice(order.indexOf(after) + 1)) {
    if (step !== 'location' && needs[step]) return step;
  }
  return countdown ? 'countdown' : 'record';
}
