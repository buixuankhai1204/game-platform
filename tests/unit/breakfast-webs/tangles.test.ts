import { describe, expect, it } from 'vitest';
import { tangleMark, tanglesOf } from '../../../src/logic/breakfast-webs/tangles';
import { webOf } from './support';

const A_TO_B = '100,300 300,300';

describe('two threads', () => {
  it.each([
    ['cross', '150,200 150,500', '150,300'],
    ['cross on the slant', '180,280 240,340', '200,300'],
    ['have an end just too near', '200,311.9 200,500', '200,311.9'],
    ['have an end just far enough', '200,312 200,500', null],
    ['end one behind the other, just too near', '311.9,300 500,300', '300,300'],
    ['end one behind the other, far enough', '312,300 500,300', null],
    ['have a knot on the other', '200,300 200,500', '200,300'],
    ['lie on each other in part', '200,300 500,300', '200,300'],
    ['lie on each other in full', '150,300 250,300', '150,300'],
    ['are apart, one without length', '200,500 200,500', null],
    ['are too near, one without length', '200,311 200,311', '200,311'],
    ['would only meet farther on', '400,200 400,500', null],
    ['share a knot and part', '100,300 100,500', null],
    ['share a knot and go straight on', '300,300 500,300', null],
    ['share a knot, free end just too near', '100,300 200,311.9', '200,311.9'],
    ['share a knot, free end far enough', '100,300 200,312', null],
    ['share a knot and lie on each other', '100,300 200,300', '200,300'],
  ])('%s', (_, otherThread, expected) => {
    const ends = `${A_TO_B} ${otherThread}`.split(' ');
    const { knots } = webOf(ends.join(' '));
    const first = { from: 0, to: 1 };
    const second = { from: ends.indexOf(ends[2]!), to: 3 };
    const turned = ({ from, to }: typeof first) => ({ from: to, to: from });
    for (const one of [first, turned(first)]) {
      for (const other of [second, turned(second)]) {
        for (const mark of [tangleMark(knots, one, other), tangleMark(knots, other, one)]) {
          const rounded = mark && `${+mark.x.toFixed(6)},${+mark.y.toFixed(6)}`;
          expect(rounded).toBe(expected);
        }
      }
    }
  });
});

it('a web counts each tangled pair once and names both threads', () => {
  const square = '100,300 500,300 500,700 100,700';
  const around = '0,1,900 1,2,900 2,3,900 3,0,900';
  expect(tanglesOf(webOf(square, around))).toEqual([]);
  const across = tanglesOf(webOf(square, `${around} 0,2,900 1,3,900`));
  expect(across).toEqual([{ first: 4, second: 5, mark: { x: 300, y: 500 } }]);
});
