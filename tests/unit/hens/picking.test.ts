import { describe, expect, it } from 'vitest';
import {
  marks,
  outcome,
  pick,
  ringedHen,
  startRound,
  touchedHen,
  type HenOnScreen,
} from '../../../src/logic/hens/picking';

const farmer = { x: 1, y: 0 };

function hen(id: number, metresAway: number, pixelX = 0): HenOnScreen {
  return { id, place: { x: farmer.x, y: farmer.y + metresAway }, pixel: { x: pixelX, y: 0 } };
}

describe('the ringed hen', () => {
  it('is the nearest in reach, and there is none out of reach', () => {
    expect(ringedHen(farmer, [hen(1, 1.1), hen(2, -0.5), hen(3, 0.9)])?.id).toBe(2);
    expect(ringedHen(farmer, [hen(1, 1.2)])?.id).toBe(1);
    expect(ringedHen(farmer, [hen(1, 1.21)])).toBeUndefined();
  });

  it('can be a hen that was picked before', () => {
    const hens = [hen(1, 0.5), hen(2, 1)];
    expect(pick(startRound(2), 1, 0).picked).toContain(ringedHen(farmer, hens)?.id);
  });
});

describe('the hen a touch means', () => {
  const finger = { x: 100, y: 0 };

  it('is the one nearest the finger, not the one nearest the farmer', () => {
    expect(touchedHen(finger, farmer, [hen(1, 0.2, 80), hen(2, 1, 105)])?.id).toBe(2);
  });

  it('is within 28 CSS px', () => {
    expect(touchedHen(finger, farmer, [hen(1, 1, 128)])?.id).toBe(1);
    expect(touchedHen(finger, farmer, [hen(1, 1, 129)])).toBeUndefined();
  });

  it('can stand exactly 1.2 metres from the farmer', () => {
    expect(touchedHen(finger, farmer, [hen(1, 1.2, 100)])?.id).toBe(1);
  });

  it('is nobody when she is out of reach, even with a hen in reach beside her', () => {
    expect(touchedHen(finger, farmer, [hen(1, 1.3, 100), hen(2, 1, 120)])).toBeUndefined();
  });
});

describe('a pick', () => {
  it('is ignored until 0.6 seconds after the last one', () => {
    const first = pick(startRound(5), 1, 10);
    expect(pick(first, 1, 10.59)).toBe(first);
    expect(pick(first, 2, 10.59)).toBe(first);
    expect(pick(first, 2, 10.6).picked).toEqual([1, 2]);
  });

  it('is counted from the last pick that counted', () => {
    const first = pick(startRound(5), 1, 0);
    expect(pick(pick(first, 1, 0.4), 2, 0.6).picked).toEqual([1, 2]);
  });

  it('wins on the last new hen and not before', () => {
    const one = pick(startRound(2), 1, 0);
    expect(outcome(one)).toBe('playing');
    expect(outcome(pick(one, 2, 1))).toBe('won');
  });

  it('loses on a repeated hen and names her', () => {
    const lost = pick(pick(pick(startRound(3), 1, 0), 2, 1), 1, 2);
    expect(outcome(lost)).toBe('lost');
    expect(lost.repeated).toBe(1);
    expect(lost.picked).toEqual([1, 2]);
    expect(pick(lost, 3, 3)).toBe(lost);
  });
});

describe('the rings', () => {
  const one = pick(startRound(3), 1, 0);

  it('are white under the ringed hen while the round goes on', () => {
    expect(marks(one, 2)).toEqual({ white: 2, red: null, yellow: [] });
    expect(marks(one, undefined).white).toBeNull();
  });

  it('are red under the repeated hen and yellow under the other picked ones after a loss', () => {
    const lost = pick(pick(one, 2, 1), 1, 2);
    expect(marks(lost, 1)).toEqual({ white: null, red: 1, yellow: [2] });
  });

  it('are gone after a win', () => {
    const won = pick(pick(one, 2, 1), 3, 2);
    expect(marks(won, 3)).toEqual({ white: null, red: null, yellow: [] });
  });
});
