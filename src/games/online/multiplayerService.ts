import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  addDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase/client';
import { applyMove, createInitialBoard, GameType, generateRoomCode } from './gameLogic';

export type RoomStatus = 'waiting' | 'playing' | 'finished';
export type RoomOutcome = 'none' | 'host_win' | 'guest_win' | 'draw';
export type MatchResult = 'win' | 'loss' | 'draw';

export interface GameRoom {
  roomId: string;
  name: string;
  gameType: GameType;
  isPrivate: boolean;
  status: RoomStatus;
  hostUid: string;
  hostName: string;
  guestUid: string | null;
  guestName: string | null;
  currentTurnUid: string | null;
  board: number[];
  lastMoveIndex: number;
  moveCount: number;
  winnerUid: string | null;
  outcome: RoomOutcome;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RoomMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  kind: 'chat' | 'rematch';
  rematchCode: string | null;
  createdAt?: Timestamp | null;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  points: number;
  currentStreak: number;
  bestStreak: number;
  tttWins: number;
  c4Wins: number;
  gomokuWins: number;
  lastRecordId: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MatchRecord {
  id: string;
  roomId: string;
  playerUid: string;
  opponentName: string;
  gameType: GameType;
  result: MatchResult;
  pointsEarned: number;
  moveCount: number;
  playedAt?: Timestamp | null;
}

export function sanitizeDisplayName(raw: string | null | undefined, fallback = 'Player'): string {
  const cleaned = (raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned || fallback;
  return base.slice(0, 40);
}

export function sanitizeRoomName(raw: string, gameLabel: string): string {
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || `${gameLabel} Room`).slice(0, 50);
}

export function sanitizeChatText(raw: string): string {
  return raw.replace(/\r\n/g, '\n').trim().slice(0, 300);
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

export async function ensureLeaderboardProfile(uid: string, rawName: string): Promise<LeaderboardEntry> {
  const path = `leaderboard/${uid}`;
  const ref = doc(db, 'leaderboard', uid);
  const displayName = sanitizeDisplayName(rawName);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as LeaderboardEntry;
    }
    const payload = {
      uid,
      displayName,
      wins: 0,
      losses: 0,
      draws: 0,
      gamesPlayed: 0,
      points: 0,
      currentStreak: 0,
      bestStreak: 0,
      tttWins: 0,
      c4Wins: 0,
      gomokuWins: 0,
      lastRecordId: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updatePlayerDisplayName(uid: string, rawName: string): Promise<string> {
  const path = `leaderboard/${uid}`;
  const ref = doc(db, 'leaderboard', uid);
  const displayName = sanitizeDisplayName(rawName);
  try {
    await ensureLeaderboardProfile(uid, displayName);
    await updateDoc(ref, {
      displayName,
      updatedAt: serverTimestamp(),
    });
    return displayName;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createGameRoom(options: {
  name: string;
  gameType: GameType;
  isPrivate: boolean;
  hostUid: string;
  hostName: string;
}): Promise<string> {
  const hostName = sanitizeDisplayName(options.hostName);
  const roomName = sanitizeRoomName(options.name, options.gameType.toUpperCase());

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const roomId = generateRoomCode();
    const path = `rooms/${roomId}`;
    const ref = doc(db, 'rooms', roomId);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) continue;
      await setDoc(ref, {
        roomId,
        name: roomName,
        gameType: options.gameType,
        isPrivate: Boolean(options.isPrivate),
        status: 'waiting',
        hostUid: options.hostUid,
        hostName,
        guestUid: null,
        guestName: null,
        currentTurnUid: null,
        board: createInitialBoard(options.gameType),
        lastMoveIndex: -1,
        moveCount: 0,
        winnerUid: null,
        outcome: 'none',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return roomId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function getRoomByCode(rawCode: string): Promise<GameRoom | null> {
  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(code)) return null;
  const path = `rooms/${code}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', code));
    if (!snap.exists()) return null;
    return snap.data() as GameRoom;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function joinGameRoom(
  rawCode: string,
  guestUid: string,
  rawGuestName: string
): Promise<GameRoom> {
  const roomId = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomId)) {
    throw new Error('Invalid room code. Codes must be 6 letters or numbers.');
  }
  const guestName = sanitizeDisplayName(rawGuestName);
  const path = `rooms/${roomId}`;
  const ref = doc(db, 'rooms', roomId);

  try {
    const updated = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Room not found. Double-check the 6-character code.');
      }
      const room = snap.data() as GameRoom;
      if (room.hostUid === guestUid || room.guestUid === guestUid) {
        return room;
      }
      if (room.status !== 'waiting' || room.guestUid !== null) {
        throw new Error('This room is already full or has finished.');
      }
      tx.update(ref, {
        guestUid,
        guestName,
        status: 'playing',
        currentTurnUid: room.hostUid,
        updatedAt: serverTimestamp(),
      });
      return {
        ...room,
        guestUid,
        guestName,
        status: 'playing' as RoomStatus,
        currentTurnUid: room.hostUid,
      };
    });
    return updated;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Room not found') || err.message.includes('already full'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitRoomMove(
  roomId: string,
  playerUid: string,
  target: number
): Promise<void> {
  const path = `rooms/${roomId}`;
  const ref = doc(db, 'rooms', roomId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as GameRoom;
      if (room.status !== 'playing' || !room.guestUid) return;
      if (room.currentTurnUid !== playerUid) return;
      const isHost = playerUid === room.hostUid;
      const isGuest = playerUid === room.guestUid;
      if (!isHost && !isGuest) return;

      const mark: 1 | 2 = isHost ? 1 : 2;
      const res = applyMove(room.board, room.gameType, target, mark);
      if (!res) return;

      const nextStatus: RoomStatus = res.winnerMark || res.isDraw ? 'finished' : 'playing';
      const nextOutcome: RoomOutcome = res.winnerMark
        ? res.winnerMark === 1
          ? 'host_win'
          : 'guest_win'
        : res.isDraw
          ? 'draw'
          : 'none';
      const nextWinnerUid = res.winnerMark
        ? res.winnerMark === 1
          ? room.hostUid
          : room.guestUid
        : null;
      const nextTurnUid =
        nextStatus === 'playing' ? (isHost ? room.guestUid : room.hostUid) : room.currentTurnUid;

      tx.update(ref, {
        board: res.nextBoard,
        lastMoveIndex: res.moveIndex,
        moveCount: room.moveCount + 1,
        currentTurnUid: nextTurnUid,
        status: nextStatus,
        winnerUid: nextWinnerUid,
        outcome: nextOutcome,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function forfeitOrCancelRoom(room: GameRoom, actorUid: string): Promise<void> {
  if (room.status === 'finished') return;
  const path = `rooms/${room.roomId}`;
  const ref = doc(db, 'rooms', room.roomId);

  try {
    if (room.status === 'waiting' && actorUid === room.hostUid) {
      await updateDoc(ref, {
        status: 'finished',
        outcome: 'draw',
        winnerUid: null,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    if (room.status === 'playing' && room.guestUid) {
      const isHost = actorUid === room.hostUid;
      const isGuest = actorUid === room.guestUid;
      if (!isHost && !isGuest) return;
      await updateDoc(ref, {
        status: 'finished',
        outcome: isHost ? 'guest_win' : 'host_win',
        winnerUid: isHost ? room.guestUid : room.hostUid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function sendRoomMessage(
  roomId: string,
  senderUid: string,
  rawSenderName: string,
  rawText: string,
  kind: 'chat' | 'rematch' = 'chat',
  rematchCode: string | null = null
): Promise<void> {
  const text = sanitizeChatText(rawText);
  if (!text) return;
  const path = `rooms/${roomId}/messages`;
  try {
    await addDoc(collection(db, 'rooms', roomId, 'messages'), {
      senderUid,
      senderName: sanitizeDisplayName(rawSenderName),
      text,
      kind,
      rematchCode: kind === 'rematch' && rematchCode ? normalizeRoomCode(rematchCode) : null,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createRematchInvite(
  oldRoom: GameRoom,
  creatorUid: string,
  creatorName: string
): Promise<string> {
  const newCode = await createGameRoom({
    name: `${oldRoom.name.slice(0, 40)} (Rematch)`,
    gameType: oldRoom.gameType,
    isPrivate: true,
    hostUid: creatorUid,
    hostName: creatorName,
  });
  await sendRoomMessage(
    oldRoom.roomId,
    creatorUid,
    creatorName,
    `Rematch room ready! Code: ${newCode}`,
    'rematch',
    newCode
  );
  return newCode;
}

/**
 * Atomically saves a verified MatchRecord and updates the player's LeaderboardEntry.
 * Idempotent: returns null if this match was already recorded for this player.
 */
export async function recordCompletedMatchAtomic(
  room: GameRoom,
  playerUid: string,
  playerDisplayName: string
): Promise<MatchRecord | null> {
  if (room.status !== 'finished' || !room.guestUid) return null;
  const isHost = playerUid === room.hostUid;
  const isGuest = playerUid === room.guestUid;
  if (!isHost && !isGuest) return null;

  const recordId = `${room.roomId}_${playerUid}`;
  const recRef = doc(db, 'matchRecords', recordId);
  const lbRef = doc(db, 'leaderboard', playerUid);

  let result: MatchResult = 'draw';
  let pointsEarned = 10;
  if (room.outcome === 'draw') {
    result = 'draw';
    pointsEarned = 10;
  } else if (room.winnerUid === playerUid) {
    result = 'win';
    pointsEarned = 30;
  } else {
    result = 'loss';
    pointsEarned = 0;
  }

  const opponentName = sanitizeDisplayName(isHost ? room.guestName : room.hostName, 'Opponent');
  const displayName = sanitizeDisplayName(playerDisplayName);

  try {
    const existingRec = await getDoc(recRef);
    if (existingRec.exists()) {
      return { id: existingRec.id, ...(existingRec.data() as Omit<MatchRecord, 'id'>) };
    }

    const currentLb = await ensureLeaderboardProfile(playerUid, displayName);
    const nextWins = currentLb.wins + (result === 'win' ? 1 : 0);
    const nextLosses = currentLb.losses + (result === 'loss' ? 1 : 0);
    const nextDraws = currentLb.draws + (result === 'draw' ? 1 : 0);
    const nextGamesPlayed = nextWins + nextLosses + nextDraws;
    const nextPoints = nextWins * 30 + nextDraws * 10;
    const nextStreak = result === 'win' ? currentLb.currentStreak + 1 : 0;
    const nextBestStreak = Math.max(currentLb.bestStreak, nextStreak);
    const nextTttWins =
      currentLb.tttWins + (result === 'win' && room.gameType === 'tictactoe' ? 1 : 0);
    const nextC4Wins =
      currentLb.c4Wins + (result === 'win' && room.gameType === 'connect4' ? 1 : 0);
    const nextGomokuWins =
      currentLb.gomokuWins + (result === 'win' && room.gameType === 'gomoku' ? 1 : 0);

    const batch = writeBatch(db);
    batch.set(recRef, {
      roomId: room.roomId,
      playerUid,
      opponentName,
      gameType: room.gameType,
      result,
      pointsEarned,
      moveCount: room.moveCount,
      playedAt: serverTimestamp(),
    });
    batch.update(lbRef, {
      displayName,
      wins: nextWins,
      losses: nextLosses,
      draws: nextDraws,
      gamesPlayed: nextGamesPlayed,
      points: nextPoints,
      currentStreak: nextStreak,
      bestStreak: nextBestStreak,
      tttWins: nextTttWins,
      c4Wins: nextC4Wins,
      gomokuWins: nextGomokuWins,
      lastRecordId: recordId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: recordId,
      roomId: room.roomId,
      playerUid,
      opponentName,
      gameType: room.gameType,
      result,
      pointsEarned,
      moveCount: room.moveCount,
      playedAt: null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matchRecords/${recordId}`);
  }
}

export async function fetchLeaderboard(maxRows = 50): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('points', '>=', 0),
      orderBy('points', 'desc'),
      limit(Math.min(Math.max(maxRows, 1), 100))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchMyMatchRecords(uid: string, maxRows = 40): Promise<MatchRecord[]> {
  const path = 'matchRecords';
  try {
    const q = query(
      collection(db, path),
      where('playerUid', '==', uid),
      limit(Math.min(Math.max(maxRows, 1), 100))
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MatchRecord, 'id'>),
    }));
    rows.sort((a, b) => {
      const ta = a.playedAt?.toMillis?.() ?? 0;
      const tb = b.playedAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribePublicRooms(
  onData: (rooms: GameRoom[]) => void,
  onError: (message: string) => void
): () => void {
  const path = 'rooms';
  const q = query(
    collection(db, path),
    where('isPrivate', '==', false),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rooms = snap.docs.map((d) => d.data() as GameRoom);
      rooms.sort((a, b) => {
        const weight = (s: RoomStatus) => (s === 'waiting' ? 0 : s === 'playing' ? 1 : 2);
        const wd = weight(a.status) - weight(b.status);
        if (wd !== 0) return wd;
        const ta = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
        const tb = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onData(rooms);
    },
    (err) => {
      onError(err instanceof Error ? err.message : 'Unable to load public rooms.');
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeRoom(
  roomId: string,
  onData: (room: GameRoom | null) => void,
  onError: (message: string) => void
): () => void {
  const path = `rooms/${roomId}`;
  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as GameRoom) : null);
    },
    (err) => {
      onError(err instanceof Error ? err.message : 'Unable to sync room.');
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeRoomMessages(
  roomId: string,
  onData: (messages: RoomMessage[]) => void,
  onError: (message: string) => void
): () => void {
  const path = `rooms/${roomId}/messages`;
  const q = query(
    collection(db, 'rooms', roomId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RoomMessage, 'id'>),
        }))
      );
    },
    (err) => {
      onError(err instanceof Error ? err.message : 'Unable to sync room chat.');
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}
