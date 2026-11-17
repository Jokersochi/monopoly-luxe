export interface PropertyCell {
  index: number;
  type: 'property';
  name: string;
  color: string;
  price: number;
  rent: number[];
  houseCost: number;
  ownerId: string | null;
  /** Optional for compatibility with rooms saved before mortgages existed. */
  mortgaged?: boolean;
  houses: number;
}

export interface RailroadCell {
  index: number;
  type: 'railroad';
  name: string;
  price: number;
  ownerId: string | null;
  /** Optional for compatibility with rooms saved before mortgages existed. */
  mortgaged?: boolean;
}

export interface UtilityCell {
  index: number;
  type: 'utility';
  name: string;
  price: number;
  ownerId: string | null;
  /** Optional for compatibility with rooms saved before mortgages existed. */
  mortgaged?: boolean;
}

export interface TaxCell {
  index: number;
  type: 'tax';
  name: string;
  amount: number;
}

export interface SpecialCell {
  index: number;
  type: 'go' | 'jail' | 'free-parking' | 'go-to-jail' | 'chance' | 'treasury';
  name: string;
}

export type BoardCell = PropertyCell | RailroadCell | UtilityCell | TaxCell | SpecialCell;

export type OwnableCell = PropertyCell | RailroadCell | UtilityCell;

export function isOwnable(cell: BoardCell): cell is OwnableCell {
  return cell.type === 'property' || cell.type === 'railroad' || cell.type === 'utility';
}

export interface Player {
  id: string;
  name: string;
  money: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  bankrupt: boolean;
  connected: boolean;
  ready: boolean;
  isBot: boolean;
  color: string;
}

export interface AuctionState {
  cellIndex: number;
  currentBid: number;
  highestBidderId: string | null;
  activePlayerIds: string[];
  currentBidderIndex: number;
}

export interface TradeOffer {
  fromPlayerId: string;
  toPlayerId: string;
  offerProperties: number[];   // cell indices offered
  requestProperties: number[]; // cell indices requested
  offerMoney: number;
  requestMoney: number;
}

export type GamePhase = 'waiting' | 'rolling' | 'pending-buy' | 'auction' | 'trading' | 'end-turn' | 'ended';

export interface GameState {
  roomId: string;
  hostId: string;
  board: BoardCell[];
  players: Player[];
  currentPlayerIndex: number;
  phase: GamePhase;
  auction: AuctionState | null;
  trade: TradeOffer | null;
  preTradePhase: GamePhase | null;
  winnerId: string | null;
  log: string[];
  started: boolean;
  dice: [number, number];
  doublesCount: number;
}

export const PLAYER_COLORS = ['hsl(var(--player-1))', 'hsl(var(--player-2))', 'hsl(var(--player-3))', 'hsl(var(--player-4))', 'hsl(var(--player-5))', 'hsl(var(--player-6))'];
export const BOARD_SIZE = 42;
export const GO_BONUS = 200;
export const JAIL_POSITION = 12;
export const JAIL_FINE = 50;
export const STARTING_MONEY = 1500;
