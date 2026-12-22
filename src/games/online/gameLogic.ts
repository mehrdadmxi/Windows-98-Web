export type GameType = 'tictactoe' | 'connect4' | 'gomoku';
export type PlayerMark = 0 | 1 | 2;

export interface GameMeta {
  id: GameType;
  label: string;
  shortLabel: string;
  description: string;
  cols: number;
  rows: number;
  boardSize: number;
  winLength: number;
  hostSymbol: string;
  guestSymbol: string;
}

export const GAME_META: Record<GameType, GameMeta> = {
  tictactoe: {
    id: 'tictactoe',
    label: 'Tic-Tac-Toe',
    shortLabel: 'X-O',
    description: 'Classic 3×3 duel. First to align 3 marks wins.',
    cols: 3,
    rows: 3,
    boardSize: 9,
    winLength: 3,
    hostSymbol: 'X',
    guestSymbol: 'O',
  },
  connect4: {
    id: 'connect4',
    label: 'Connect Four',
    shortLabel: '4-in-Row',
    description: '7×6 gravity board. Connect 4 discs in any direction.',
    cols: 7,
    rows: 6,
    boardSize: 42,
    winLength: 4,
    hostSymbol: '●',
    guestSymbol: '●',
  },
  gomoku: {
    id: 'gomoku',
    label: 'Gomoku 9×9',
    shortLabel: '5-in-Row',
    description: 'Strategic 9×9 board. First to align 5 stones wins.',
    cols: 9,
    rows: 9,
    boardSize: 81,
    winLength: 5,
    hostSymbol: '●',
    guestSymbol: '○',
  },
};

export const GAME_ORDER: GameType[] = ['tictactoe', 'connect4', 'gomoku'];

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function createInitialBoard(gameType: GameType): number[] {
  return new Array<number>(GAME_META[gameType].boardSize).fill(0);
}

export function findWinningLine(
  board: number[],
  gameType: GameType,
  mark: 1 | 2
): number[] | null {
  const { cols, rows, winLength } = GAME_META[gameType];
  const dirs: Array<[number, number]> = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (board[r * cols + c] !== mark) continue;
      for (const [dc, dr] of dirs) {
        const line: number[] = [r * cols + c];
        for (let step = 1; step < winLength; step += 1) {
          const nc = c + dc * step;
          const nr = r + dr * step;
          if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) break;
          if (board[nr * cols + nc] !== mark) break;
          line.push(nr * cols + nc);
        }
        if (line.length === winLength) {
          return line;
        }
      }
    }
  }
  return null;
}

export interface MoveResult {
  nextBoard: number[];
  moveIndex: number;
  winningLine: number[] | null;
  winnerMark: 1 | 2 | null;
  isDraw: boolean;
}

/**
 * Applies a move to the board.
 * For `tictactoe` and `gomoku`, `target` is the cell index (0..boardSize-1).
 * For `connect4`, `target` can be either a column (0..6) or any cell index in that column.
 */
export function applyMove(
  board: number[],
  gameType: GameType,
  target: number,
  mark: 1 | 2
): MoveResult | null {
  const meta = GAME_META[gameType];
  if (board.length !== meta.boardSize) return null;

  let moveIndex = -1;
  if (gameType === 'connect4') {
    const col = target >= 0 && target < meta.cols ? target : target % meta.cols;
    if (col < 0 || col >= meta.cols) return null;
    for (let r = meta.rows - 1; r >= 0; r -= 1) {
      const idx = r * meta.cols + col;
      if (board[idx] === 0) {
        moveIndex = idx;
        break;
      }
    }
    if (moveIndex === -1) return null;
  } else {
    if (!Number.isInteger(target) || target < 0 || target >= meta.boardSize) return null;
    if (board[target] !== 0) return null;
    moveIndex = target;
  }

  const nextBoard = [...board];
  nextBoard[moveIndex] = mark;
  const winningLine = findWinningLine(nextBoard, gameType, mark);
  const winnerMark = winningLine ? mark : null;
  const isDraw = !winnerMark && nextBoard.every((cell) => cell !== 0);

  return {
    nextBoard,
    moveIndex,
    winningLine,
    winnerMark,
    isDraw,
  };
}

export function getInviteLinkForRoom(roomCode: string): string {
  if (typeof window === 'undefined') return `?room=${roomCode}`;
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomCode);
  return url.toString();
}
