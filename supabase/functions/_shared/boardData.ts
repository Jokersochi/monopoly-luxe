import { BoardCell } from './types.ts';

export function createBoard(): BoardCell[] {
  const cells: BoardCell[] = [
    // Bottom row (pos 0-12, right to left visually, but logical order)
    { index: 0, type: 'go', name: 'GO' },
    { index: 1, type: 'property', name: 'Ford', color: 'burgundy', price: 60, rent: [2, 10, 30, 90, 160, 250], houseCost: 50, ownerId: null, houses: 0 },
    { index: 2, type: 'treasury', name: 'Treasury' },
    { index: 3, type: 'property', name: 'Sony', color: 'burgundy', price: 60, rent: [4, 20, 60, 180, 320, 450], houseCost: 50, ownerId: null, houses: 0 },
    { index: 4, type: 'property', name: 'Nike', color: 'burgundy', price: 80, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, ownerId: null, houses: 0 },
    { index: 5, type: 'tax', name: 'Luxury Tax', amount: 200 },
    { index: 6, type: 'railroad', name: 'Orient Express', price: 200, ownerId: null },
    { index: 7, type: 'property', name: 'Starbucks', color: 'sky', price: 100, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, ownerId: null, houses: 0 },
    { index: 8, type: 'chance', name: 'Chance' },
    { index: 9, type: 'property', name: 'Airbnb', color: 'sky', price: 100, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, ownerId: null, houses: 0 },
    { index: 10, type: 'property', name: 'Uber', color: 'sky', price: 120, rent: [8, 40, 100, 300, 450, 600], houseCost: 50, ownerId: null, houses: 0 },
    { index: 11, type: 'utility', name: 'Power Yacht', price: 150, ownerId: null },
    { index: 12, type: 'jail', name: 'Jail' },

    // Left column (pos 13-20, bottom to top)
    { index: 13, type: 'property', name: 'Siemens', color: 'magenta', price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, ownerId: null, houses: 0 },
    { index: 14, type: 'property', name: 'Boeing', color: 'magenta', price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, ownerId: null, houses: 0 },
    { index: 15, type: 'treasury', name: 'Treasury' },
    { index: 16, type: 'property', name: 'BMW', color: 'magenta', price: 160, rent: [12, 60, 180, 500, 700, 900], houseCost: 100, ownerId: null, houses: 0 },
    { index: 17, type: 'railroad', name: 'Royal Pullman', price: 200, ownerId: null },
    { index: 18, type: 'property', name: 'Toyota', color: 'orange', price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, ownerId: null, houses: 0 },
    { index: 19, type: 'property', name: 'Samsung', color: 'orange', price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, ownerId: null, houses: 0 },
    { index: 20, type: 'property', name: 'Disney', color: 'orange', price: 200, rent: [16, 80, 220, 600, 800, 1000], houseCost: 100, ownerId: null, houses: 0 },

    // Top row (pos 21-33, left to right)
    { index: 21, type: 'free-parking', name: 'Free Parking' },
    { index: 22, type: 'property', name: 'Coca-Cola', color: 'red', price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150, ownerId: null, houses: 0 },
    { index: 23, type: 'chance', name: 'Chance' },
    { index: 24, type: 'property', name: 'PepsiCo', color: 'red', price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150, ownerId: null, houses: 0 },
    { index: 25, type: 'property', name: 'McDonald’s', color: 'red', price: 240, rent: [20, 100, 300, 750, 925, 1100], houseCost: 150, ownerId: null, houses: 0 },
    { index: 26, type: 'railroad', name: 'Shinkansen', price: 200, ownerId: null },
    { index: 27, type: 'property', name: 'LVMH', color: 'yellow', price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150, ownerId: null, houses: 0 },
    { index: 28, type: 'treasury', name: 'Treasury' },
    { index: 29, type: 'property', name: 'Visa', color: 'yellow', price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150, ownerId: null, houses: 0 },
    { index: 30, type: 'property', name: 'Mastercard', color: 'yellow', price: 280, rent: [24, 120, 360, 850, 1025, 1200], houseCost: 150, ownerId: null, houses: 0 },
    { index: 31, type: 'utility', name: 'Private Jet', price: 150, ownerId: null },
    { index: 32, type: 'tax', name: 'Estate Tax', amount: 100 },
    { index: 33, type: 'go-to-jail', name: 'Go to Jail' },

    // Right column (pos 34-41, top to bottom)
    { index: 34, type: 'property', name: 'Meta', color: 'green', price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200, ownerId: null, houses: 0 },
    { index: 35, type: 'property', name: 'Alphabet', color: 'green', price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200, ownerId: null, houses: 0 },
    { index: 36, type: 'chance', name: 'Chance' },
    { index: 37, type: 'property', name: 'Amazon', color: 'green', price: 320, rent: [28, 150, 450, 1000, 1200, 1400], houseCost: 200, ownerId: null, houses: 0 },
    { index: 38, type: 'railroad', name: 'Glacier Express', price: 200, ownerId: null },
    { index: 39, type: 'property', name: 'Microsoft', color: 'sapphire', price: 350, rent: [35, 175, 500, 1100, 1300, 1500], houseCost: 200, ownerId: null, houses: 0 },
    { index: 40, type: 'property', name: 'NVIDIA', color: 'sapphire', price: 350, rent: [35, 175, 500, 1100, 1300, 1500], houseCost: 200, ownerId: null, houses: 0 },
    { index: 41, type: 'property', name: 'Apple', color: 'sapphire', price: 400, rent: [50, 200, 600, 1400, 1700, 2000], houseCost: 200, ownerId: null, houses: 0 },
  ];

  return cells;
}

export function getGridPosition(cellIndex: number): { row: number; col: number } {
  if (cellIndex <= 12) {
    return { row: 9, col: 12 - cellIndex };
  } else if (cellIndex <= 20) {
    return { row: 21 - cellIndex, col: 0 };
  } else if (cellIndex <= 33) {
    return { row: 0, col: cellIndex - 21 };
  } else {
    return { row: cellIndex - 33, col: 12 };
  }
}

export const CELL_COLORS: Record<string, string> = Object.fromEntries(
  ['burgundy', 'sky', 'magenta', 'orange', 'red', 'yellow', 'green', 'sapphire'].map(c => [c, `hsl(var(--cell-${c}))`])
);
export const CELL_TYPE_COLORS: Record<string, string> = Object.fromEntries(
  ['go', 'jail', 'free-parking', 'go-to-jail', 'chance', 'treasury', 'tax', 'railroad', 'utility'].map(c => [c, `hsl(var(--cell-${c}))`])
);
