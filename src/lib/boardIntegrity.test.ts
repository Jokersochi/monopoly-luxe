import { describe, expect, it } from 'vitest';
import { createBoard, getGridPosition } from './boardData';
import { BOARD_SIZE, isOwnable } from './types';

describe('canonical Monopoly board integrity', () => {
  it('has contiguous unique indices and the expected authoritative corners', () => {
    const board = createBoard();
    expect(board).toHaveLength(BOARD_SIZE);
    expect(board.map(cell => cell.index)).toEqual(
      Array.from({ length: BOARD_SIZE }, (_, index) => index),
    );
    expect(board[0].type).toBe('go');
    expect(board[12].type).toBe('jail');
    expect(board[21].type).toBe('free-parking');
    expect(board[33].type).toBe('go-to-jail');
  });

  it('maps every cell to a distinct position on the 13 by 10 perimeter', () => {
    const locations = createBoard().map(({ index }) => {
      const { row, col } = getGridPosition(index);
      expect(Number.isInteger(row)).toBe(true);
      expect(Number.isInteger(col)).toBe(true);
      expect(row).toBeGreaterThanOrEqual(0);
      expect(row).toBeLessThan(10);
      expect(col).toBeGreaterThanOrEqual(0);
      expect(col).toBeLessThan(13);
      expect(row === 0 || row === 9 || col === 0 || col === 12).toBe(true);
      return `${row}:${col}`;
    });
    expect(new Set(locations).size).toBe(BOARD_SIZE);
  });

  it('only exposes finite positive prices and valid property rent tiers', () => {
    const ownables = createBoard().filter(isOwnable);
    expect(ownables.length).toBeGreaterThan(0);
    for (const cell of ownables) {
      expect(Number.isSafeInteger(cell.price) && cell.price > 0).toBe(true);
      expect(cell.ownerId).toBeNull();
      if (cell.type === 'property') {
        expect(cell.rent).toHaveLength(6);
        expect(cell.rent.every(v => Number.isSafeInteger(v) && v > 0)).toBe(true);
        expect(cell.rent.every((v, index) => index === 0 || v >= cell.rent[index - 1])).toBe(true);
        expect(Number.isSafeInteger(cell.houseCost) && cell.houseCost > 0).toBe(true);
        expect(cell.houses).toBe(0);
      }
    }
  });

  it('contains buildable groups with at least two properties each', () => {
    const groups = new Map<string, number>();
    for (const cell of createBoard()) {
      if (cell.type === 'property') groups.set(cell.color, (groups.get(cell.color) ?? 0) + 1);
    }
    expect(groups.size).toBeGreaterThan(0);
    for (const size of groups.values()) expect(size).toBeGreaterThanOrEqual(2);
  });

  it('returns independent board snapshots for separate rooms', () => {
    const first = createBoard();
    const second = createBoard();
    if (!isOwnable(first[1]) || !isOwnable(second[1])) throw new Error('Invalid property fixture');
    first[1].ownerId = 'player-1';
    expect(second[1].ownerId).toBeNull();
  });
});
