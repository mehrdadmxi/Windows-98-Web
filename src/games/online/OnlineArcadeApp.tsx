import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Check,
  Copy,
  Crown,
  History,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import { WindowInstance } from '../../types/os';
import {
  ArcadeAuthDiagnostics,
  arcadeDirectGoogleSignIn,
  arcadeGoogleSignIn,
  arcadeSignOut,
  auth,
  diagnoseArcadeAuthNetwork,
  testFirestoreConnection,
} from '../../firebase/client';
import { soundEngine } from '../../utils/sounds';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { BoardView } from './BoardView';
import {
  GAME_META,
  GAME_ORDER,
  GameType,
  getInviteLinkForRoom,
} from './gameLogic';
import {
  createGameRoom,
  createRematchInvite,
  ensureLeaderboardProfile,
  fetchLeaderboard,
  fetchMyMatchRecords,
  forfeitOrCancelRoom,
  GameRoom,
  joinGameRoom,
  LeaderboardEntry,
  MatchRecord,
  normalizeRoomCode,
  recordCompletedMatchAtomic,
  RoomMessage,
  sanitizeDisplayName,
  sendRoomMessage,
  submitRoomMove,
  subscribePublicRooms,
  subscribeRoom,
  subscribeRoomMessages,
  updatePlayerDisplayName,
} from './multiplayerService';

type TabId = 'lobby' | 'room' | 'leaderboard' | 'records';

const QUICK_EMOTES = ['GG!', 'GL HF!', 'Nice move!', 'Rematch?'];

function formatTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts?.toDate) return '';
  try {
    return ts.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatDateTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts?.toDate) return 'Just now';
  try {
    const d = ts.toDate();
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  } catch {
    return '';
  }
}

function friendlyErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Daily cloud quota reached. Please try again after midnight Pacific.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error reaching Google/Firebase Sign-In (auth/network-request-failed). Your network, VPN routing for .ir domains, or an ad-blocker may be blocking firebaseapp.com or googleapis.com.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'The sign-in popup was blocked by your browser. Please allow popups or try Direct Google Sign-In below.';
  }
  if (raw.includes('popup-closed-by-user') || raw.includes('gis/popup_closed')) {
    return 'Sign-in popup was closed before completing.';
  }
  if (raw.includes('gis/access_denied')) {
    return 'Google Sign-In permission was denied.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('INVALID_IDP_RESPONSE')) {
    return 'Direct Google token was not accepted by Firebase Auth on this domain. Please enable VPN for firebaseapp.com / googleapis.com and use the primary Google Sign-In button.';
  }
  if (raw.includes('unauthorized-domain')) {
    return 'This domain is not authorized for Google Sign-In yet.';
  }
  if (raw.includes('Missing or insufficient permissions')) {
    return 'Permission denied by database rules. Make sure your account email is verified.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) return parsed.error;
  } catch {
    // Plain error string
  }
  return raw.slice(0, 180) || 'An unexpected error occurred.';
}

export const OnlineArcadeApp: React.FC<{ win: WindowInstance }> = ({ win }) => {
  const preferencesUserName = useOSStore((s) => s.preferences.userName);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [directAuthLoading, setDirectAuthLoading] = useState(false);
  const [showDirectFallback, setShowDirectFallback] = useState(false);
  const [authDiagnostics, setAuthDiagnostics] = useState<ArcadeAuthDiagnostics | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('lobby');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Profile / Nickname
  const [myProfile, setMyProfile] = useState<LeaderboardEntry | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [editingNickname, setEditingNickname] = useState(false);

  // Lobby & Rooms
  const [publicRooms, setPublicRooms] = useState<GameRoom[]>([]);
  const [gameFilter, setGameFilter] = useState<'all' | GameType>('all');
  const [createGameType, setCreateGameType] = useState<GameType>('tictactoe');
  const [createRoomName, setCreateRoomName] = useState('');
  const [createIsPrivate, setCreateIsPrivate] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joiningRoom, setJoiningRoom] = useState(false);

  // Active Room & Chat
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [roomData, setRoomData] = useState<GameRoom | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [movePending, setMovePending] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [recordSavedBanner, setRecordSavedBanner] = useState<string | null>(null);
  const recordedRoomRef = useRef<Set<string>>(new Set());
  const autoJoinedParamRef = useRef<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Leaderboard & Records
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbFilter, setLbFilter] = useState<'all' | GameType>('all');
  const [lbLoading, setLbLoading] = useState(false);
  const [records, setRecords] = useState<MatchRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);

  const playerName = useMemo(() => {
    return sanitizeDisplayName(
      myProfile?.displayName || user?.displayName || preferencesUserName || 'Player'
    );
  }, [myProfile?.displayName, user?.displayName, preferencesUserName]);

  // Boot connection check & auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Ensure leaderboard profile doc exists after sign-in
  useEffect(() => {
    if (!authReady || !user) {
      setMyProfile(null);
      return;
    }
    let cancelled = false;
    const defaultName = sanitizeDisplayName(user.displayName || preferencesUserName || 'Player');
    ensureLeaderboardProfile(user.uid, defaultName)
      .then((prof) => {
        if (!cancelled) {
          setMyProfile(prof);
          setNicknameDraft(prof.displayName);
        }
      })
      .catch((err) => {
        if (!cancelled) setStatusError(friendlyErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, preferencesUserName]);

  // Subscribe to public rooms while signed in
  useEffect(() => {
    if (!authReady || !user) {
      setPublicRooms([]);
      return;
    }
    return subscribePublicRooms(
      (rooms) => setPublicRooms(rooms),
      (msg) => setStatusError(friendlyErrorMessage(msg))
    );
  }, [authReady, user]);

  // Handle invite link param `?room=CODE` passed into window params
  useEffect(() => {
    const paramCode = typeof win.params?.roomCode === 'string'
      ? normalizeRoomCode(win.params.roomCode)
      : '';
    if (!paramCode || paramCode.length !== 6) return;
    setJoinCodeInput(paramCode);
    if (!authReady || !user) return;
    if (autoJoinedParamRef.current === paramCode) return;
    autoJoinedParamRef.current = paramCode;

    joinGameRoom(paramCode, user.uid, playerName)
      .then((joined) => {
        setCurrentRoomId(joined.roomId);
        setRoomData(joined);
        setActiveTab('room');
        setNotice(`Joined room ${joined.roomId}`);
        soundEngine.play('info');
      })
      .catch((err) => {
        setStatusError(friendlyErrorMessage(err));
        soundEngine.play('error');
      });
  }, [win.params?.roomCode, authReady, user, playerName]);

  // Subscribe to active room document
  useEffect(() => {
    if (!authReady || !user || !currentRoomId) {
      setRoomData(null);
      return;
    }
    return subscribeRoom(
      currentRoomId,
      (nextRoom) => {
        setRoomData(nextRoom);
      },
      (msg) => setStatusError(friendlyErrorMessage(msg))
    );
  }, [authReady, user, currentRoomId]);

  const isParticipantInRoom = useMemo(() => {
    if (!user || !roomData) return false;
    return roomData.hostUid === user.uid || roomData.guestUid === user.uid;
  }, [user, roomData]);

  // Subscribe to live chat only once user is confirmed participant
  useEffect(() => {
    if (!authReady || !user || !currentRoomId || !isParticipantInRoom) {
      setMessages([]);
      return;
    }
    return subscribeRoomMessages(
      currentRoomId,
      (msgs) => setMessages(msgs),
      (msg) => setStatusError(friendlyErrorMessage(msg))
    );
  }, [authReady, user, currentRoomId, isParticipantInRoom]);

  // Auto-scroll live chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Auto-record verified match results once a room reaches `finished`
  useEffect(() => {
    if (!user || !roomData || roomData.status !== 'finished' || !roomData.guestUid) return;
    if (!isParticipantInRoom) return;
    if (recordedRoomRef.current.has(roomData.roomId)) return;
    recordedRoomRef.current.add(roomData.roomId);

    const won = roomData.winnerUid === user.uid;
    soundEngine.play(won ? 'mine-win' : 'info');

    recordCompletedMatchAtomic(roomData, user.uid, playerName)
      .then((rec) => {
        if (!rec) return;
        setRecordSavedBanner(
          rec.result === 'win'
            ? `Victory saved! +${rec.pointsEarned} pts`
            : rec.result === 'draw'
              ? `Draw saved! +${rec.pointsEarned} pts`
              : 'Match result saved to your record history.'
        );
        // Refresh cached personal profile
        ensureLeaderboardProfile(user.uid, playerName)
          .then((prof) => setMyProfile(prof))
          .catch(() => {});
      })
      .catch((err) => {
        recordedRoomRef.current.delete(roomData.roomId);
        setStatusError(friendlyErrorMessage(err));
      });
  }, [roomData, user, isParticipantInRoom, playerName]);

  const loadLeaderboardData = useCallback(async () => {
    if (!user) return;
    setLbLoading(true);
    setStatusError(null);
    try {
      const rows = await fetchLeaderboard(50);
      setLeaderboard(rows);
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
    } finally {
      setLbLoading(false);
    }
  }, [user]);

  const loadRecordsData = useCallback(async () => {
    if (!user) return;
    setRecordsLoading(true);
    setStatusError(null);
    try {
      const [recs, prof] = await Promise.all([
        fetchMyMatchRecords(user.uid, 40),
        ensureLeaderboardProfile(user.uid, playerName),
      ]);
      setRecords(recs);
      setMyProfile(prof);
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
    } finally {
      setRecordsLoading(false);
    }
  }, [user, playerName]);

  useEffect(() => {
    if (!user) return;
    if (activeTab === 'leaderboard') void loadLeaderboardData();
    if (activeTab === 'records') void loadRecordsData();
  }, [activeTab, user, loadLeaderboardData, loadRecordsData]);

  // Clear ephemeral notices
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(id);
  }, [notice]);

  const runAuthDiagnostics = useCallback(async () => {
    setDiagLoading(true);
    try {
      const diag = await diagnoseArcadeAuthNetwork();
      setAuthDiagnostics(diag);
    } finally {
      setDiagLoading(false);
    }
  }, []);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setStatusError(null);
    try {
      await arcadeGoogleSignIn();
      setShowDirectFallback(false);
      setAuthDiagnostics(null);
      soundEngine.play('info');
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      const code = (err as { code?: string })?.code || '';
      setStatusError(friendlyErrorMessage(err));
      if (
        code === 'auth/network-request-failed' ||
        raw.includes('auth/network-request-failed') ||
        code === 'auth/popup-blocked' ||
        raw.includes('auth/popup-blocked') ||
        raw.includes('popup-closed-by-user')
      ) {
        setShowDirectFallback(true);
        void runAuthDiagnostics();
      }
      soundEngine.play('error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDirectSignIn = async () => {
    setDirectAuthLoading(true);
    setStatusError(null);
    try {
      await arcadeDirectGoogleSignIn();
      setShowDirectFallback(false);
      setAuthDiagnostics(null);
      soundEngine.play('info');
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
      void runAuthDiagnostics();
      soundEngine.play('error');
    } finally {
      setDirectAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await arcadeSignOut();
      setCurrentRoomId(null);
      setRoomData(null);
      setMessages([]);
      setActiveTab('lobby');
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
    }
  };

  const handleSaveNickname = async () => {
    if (!user) return;
    const cleaned = sanitizeDisplayName(nicknameDraft);
    setStatusError(null);
    try {
      const updatedName = await updatePlayerDisplayName(user.uid, cleaned);
      setMyProfile((prev) => (prev ? { ...prev, displayName: updatedName } : prev));
      setNicknameDraft(updatedName);
      setEditingNickname(false);
      setNotice('Nickname updated!');
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreatingRoom(true);
    setStatusError(null);
    setRecordSavedBanner(null);
    try {
      const roomId = await createGameRoom({
        name: createRoomName || `${playerName}'s ${GAME_META[createGameType].shortLabel}`,
        gameType: createGameType,
        isPrivate: createIsPrivate,
        hostUid: user.uid,
        hostName: playerName,
      });
      setCurrentRoomId(roomId);
      setActiveTab('room');
      setCreateRoomName('');
      setNotice(
        createIsPrivate
          ? `Private room ${roomId} created! Share the code with a friend.`
          : `Public room ${roomId} created!`
      );
      soundEngine.play('click');
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
      soundEngine.play('error');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinByCode = async (codeRaw: string) => {
    if (!user) return;
    const code = normalizeRoomCode(codeRaw);
    if (code.length !== 6) {
      setStatusError('Please enter a valid 6-character room code.');
      return;
    }
    setJoiningRoom(true);
    setStatusError(null);
    setRecordSavedBanner(null);
    try {
      const joined = await joinGameRoom(code, user.uid, playerName);
      setCurrentRoomId(joined.roomId);
      setRoomData(joined);
      setActiveTab('room');
      setJoinCodeInput('');
      setNotice(`Joined room ${joined.roomId}`);
      soundEngine.play('click');
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
      soundEngine.play('error');
    } finally {
      setJoiningRoom(false);
    }
  };

  const handleBoardSelect = async (target: number) => {
    if (!user || !roomData || movePending) return;
    if (roomData.status !== 'playing' || roomData.currentTurnUid !== user.uid) return;
    setMovePending(true);
    setStatusError(null);
    soundEngine.play('card-flip');
    try {
      await submitRoomMove(roomData.roomId, user.uid, target);
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
      soundEngine.play('error');
    } finally {
      setMovePending(false);
    }
  };

  const handleSendChat = async (textOverride?: string) => {
    if (!user || !currentRoomId || !isParticipantInRoom || sendingChat) return;
    const msg = (textOverride ?? chatInput).trim();
    if (!msg) return;
    setSendingChat(true);
    setStatusError(null);
    try {
      await sendRoomMessage(currentRoomId, user.uid, playerName, msg);
      if (!textOverride) setChatInput('');
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
    } finally {
      setSendingChat(false);
    }
  };

  const handleCreateRematch = async () => {
    if (!user || !roomData) return;
    setStatusError(null);
    try {
      const newCode = await createRematchInvite(roomData, user.uid, playerName);
      setRecordSavedBanner(null);
      setCurrentRoomId(newCode);
      setNotice(`Rematch room ${newCode} ready — invite sent in chat!`);
      soundEngine.play('info');
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
    }
  };

  const handleConfirmLeave = async () => {
    setShowLeaveConfirm(false);
    if (!user || !roomData) {
      setCurrentRoomId(null);
      setActiveTab('lobby');
      return;
    }
    try {
      if (roomData.status === 'waiting' && roomData.hostUid === user.uid) {
        await forfeitOrCancelRoom(roomData, user.uid);
      } else if (roomData.status === 'playing' && isParticipantInRoom) {
        await forfeitOrCancelRoom(roomData, user.uid);
      }
    } catch (err) {
      setStatusError(friendlyErrorMessage(err));
    } finally {
      setCurrentRoomId(null);
      setRoomData(null);
      setRecordSavedBanner(null);
      setActiveTab('lobby');
    }
  };

  const copyToClipboard = async (text: string, key: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setNotice(key === 'code' ? 'Room code copied!' : 'Invite link copied!');
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setStatusError('Clipboard unavailable — please copy the code manually.');
    }
  };

  const shareInvite = async (code: string) => {
    const link = getInviteLinkForRoom(code);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Online Arcade Invite',
          text: `Join my Windows 98 Online Arcade room! Code: ${code}`,
          url: link,
        });
        return;
      } catch {
        // User canceled share sheet — fall back gracefully
      }
    }
    await copyToClipboard(link, 'link');
  };

  const filteredRooms = useMemo(() => {
    return publicRooms.filter((r) => (gameFilter === 'all' ? true : r.gameType === gameFilter));
  }, [publicRooms, gameFilter]);

  const sortedLeaderboard = useMemo(() => {
    const rows = [...leaderboard];
    if (lbFilter === 'tictactoe') rows.sort((a, b) => b.tttWins - a.tttWins || b.points - a.points);
    else if (lbFilter === 'connect4') rows.sort((a, b) => b.c4Wins - a.c4Wins || b.points - a.points);
    else if (lbFilter === 'gomoku') rows.sort((a, b) => b.gomokuWins - a.gomokuWins || b.points - a.points);
    else rows.sort((a, b) => b.points - a.points || b.wins - a.wins);
    return rows;
  }, [leaderboard, lbFilter]);

  const isMyTurn = Boolean(
    user && roomData && roomData.status === 'playing' && roomData.currentTurnUid === user.uid
  );

  const winnerMark: 1 | 2 | null =
    roomData?.outcome === 'host_win' ? 1 : roomData?.outcome === 'guest_win' ? 2 : null;

  // --- Auth Gate ---
  if (!authReady) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[var(--win-face)] text-[11px]">
        Connecting to Online Arcade...
      </div>
    );
  }

  if (!user) {
    const blockedHint =
      authDiagnostics &&
      (!authDiagnostics.online
        ? 'اتصال اینترنت شما قطع است. لطفاً اینترنت را بررسی کنید.'
        : !authDiagnostics.identityToolkitReachable || !authDiagnostics.authHandlerReachable
          ? 'دسترسی مستقیم مرورگر به سرورهای ورود گوگل/فایربیس برقرار نشد. اگر در ایران هستید یا از VPN با قانون عبور دامنه‌های .ir استفاده می‌کنید، VPN را روشن کنید و دامنه‌های firebaseapp.com و googleapis.com را روی حالت پروکسی بگذارید (یا AdBlock را موقتاً غیرفعال کنید).'
          : authDiagnostics.isAuthorizedDomain === false
            ? `دامنه ${authDiagnostics.hostname} هنوز در لیست دامنه‌های مجاز Firebase اضافه نشده است.`
            : null);

    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--win-face)] p-4 sm:p-6 text-center overflow-auto">
        <div className="win98-raised bg-[#f8fafc] p-5 max-w-[440px] w-full flex flex-col items-center gap-3">
          <Win98Icon name="online-arcade" size={48} />
          <div className="text-[16px] font-bold text-[#000080]">Windows 98 Online Arcade</div>
          <p className="text-[11px] text-[#334155] leading-relaxed">
            Play real-time multiplayer <strong>Tic-Tac-Toe</strong>, <strong>Connect Four</strong>, and{' '}
            <strong>Gomoku 9×9</strong> with friends! Create public or private invite-code rooms, chat live, climb the leaderboard, and save your match records.
          </p>
          {joinCodeInput && (
            <div className="win98-sunken bg-[#fef9c3] px-3 py-1.5 text-[11px] w-full">
              Invite Code ready: <strong>{joinCodeInput}</strong> — sign in to join!
            </div>
          )}
          {statusError && (
            <div className="win98-sunken bg-[#fee2e2] text-[#991b1b] px-3 py-2 text-[11px] w-full text-left leading-relaxed">
              {statusError}
            </div>
          )}
          {blockedHint && (
            <div
              dir="rtl"
              className="win98-sunken bg-[#fef9c3] text-[#451a03] px-3 py-2 text-[11px] w-full text-right leading-relaxed font-sans"
            >
              {blockedHint}
            </div>
          )}
          {authDiagnostics && (
            <div className="w-full border border-[#cbd5e1] bg-white p-2 text-[10.5px] text-left space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Google Auth API (identitytoolkit)</span>
                <span className={authDiagnostics.identityToolkitReachable ? 'text-[#15803d] font-bold' : 'text-[#b91c1c] font-bold'}>
                  {authDiagnostics.identityToolkitReachable ? '✓ OK' : '✕ Blocked'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Firebase Handler (firebaseapp.com)</span>
                <span className={authDiagnostics.authHandlerReachable ? 'text-[#15803d] font-bold' : 'text-[#b91c1c] font-bold'}>
                  {authDiagnostics.authHandlerReachable ? '✓ OK' : '✕ Blocked'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Google Sign-In Script (accounts.google)</span>
                <span className={authDiagnostics.gsiReachable ? 'text-[#15803d] font-bold' : 'text-[#b91c1c] font-bold'}>
                  {authDiagnostics.gsiReachable ? '✓ OK' : '✕ Blocked'}
                </span>
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2 w-full items-center pt-0.5">
            <button
              type="button"
              disabled={authLoading || directAuthLoading}
              onClick={handleSignIn}
              className="win98-btn px-5 py-2 font-bold text-[12px] text-[#000080] cursor-pointer disabled:opacity-60 w-full max-w-[290px]"
            >
              {authLoading ? 'Signing in...' : 'Sign in with Google to Play Online'}
            </button>
            {showDirectFallback && (
              <div className="flex flex-wrap gap-2 justify-center w-full">
                <button
                  type="button"
                  disabled={authLoading || directAuthLoading}
                  onClick={handleDirectSignIn}
                  className="win98-btn px-3 py-1.5 font-bold text-[11px] text-[#15803d] cursor-pointer disabled:opacity-60"
                >
                  {directAuthLoading ? 'Connecting...' : 'Direct Google Sign-In (Bypass Popup)'}
                </button>
                <button
                  type="button"
                  disabled={diagLoading}
                  onClick={() => void runAuthDiagnostics()}
                  className="win98-btn px-3 py-1.5 text-[11px] cursor-pointer disabled:opacity-60"
                >
                  {diagLoading ? 'Checking...' : 'Check Connection'}
                </button>
              </div>
            )}
          </div>
          <div className="text-[10px] text-[#64748b]">
            Uses your Google account ID only. No Drive access is requested here.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[var(--win-face)] text-black min-h-0 text-[11px]">
      {/* Top Toolbar */}
      <div className="border-b border-[var(--win-shadow)] px-2 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[#d4d0c8]">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('lobby')}
            className={`px-2.5 py-1 flex items-center gap-1 cursor-pointer ${
              activeTab === 'lobby' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Lobby
          </button>
          {currentRoomId && (
            <button
              type="button"
              onClick={() => setActiveTab('room')}
              className={`px-2.5 py-1 flex items-center gap-1 cursor-pointer ${
                activeTab === 'room' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
              }`}
            >
              <Win98Icon name="online-arcade" size={14} />
              Room {currentRoomId}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('leaderboard')}
            className={`px-2.5 py-1 flex items-center gap-1 cursor-pointer ${
              activeTab === 'leaderboard' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-[#b45309]" />
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('records')}
            className={`px-2.5 py-1 flex items-center gap-1 cursor-pointer ${
              activeTab === 'records' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Records
          </button>
        </div>

        {/* Player Nickname & Sign-out */}
        <div className="flex items-center gap-1.5">
          {editingNickname ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                maxLength={40}
                value={nicknameDraft}
                onChange={(e) => setNicknameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSaveNickname();
                  if (e.key === 'Escape') setEditingNickname(false);
                }}
                className="win98-sunken bg-white px-1.5 py-0.5 w-[110px] text-[11px]"
              />
              <button
                type="button"
                onClick={() => void handleSaveNickname()}
                className="win98-btn px-1.5 py-0.5 font-bold cursor-pointer"
              >
                Save
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNicknameDraft(playerName);
                setEditingNickname(true);
              }}
              title="Click to edit your player nickname"
              className="win98-sunken bg-white px-2 py-0.5 flex items-center gap-1.5 max-w-[160px] cursor-pointer hover:bg-[#eef4ff]"
            >
              <span className="truncate font-bold text-[#000080]">{playerName}</span>
              <span className="text-[10px] text-[#475569] shrink-0">
                ({myProfile?.points ?? 0} pts)
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title="Sign out"
            className="win98-btn px-1.5 py-1 flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Notifications / Errors */}
      {statusError && (
        <div className="bg-[#fee2e2] border-b border-[#ef4444] text-[#991b1b] px-3 py-1 flex items-center justify-between gap-2 shrink-0">
          <span className="truncate">{statusError}</span>
          <button
            type="button"
            onClick={() => setStatusError(null)}
            className="font-bold cursor-pointer shrink-0"
          >
            ×
          </button>
        </div>
      )}
      {notice && (
        <div className="bg-[#dcfce7] border-b border-[#16a34a] text-[#14532d] px-3 py-1 shrink-0">
          {notice}
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-auto p-2.5">
        {/* === LOBBY TAB === */}
        {activeTab === 'lobby' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-full">
            {/* Left: Create & Join Private */}
            <div className="lg:col-span-4 space-y-3">
              {/* Create Room */}
              <form onSubmit={handleCreateRoom} className="win98-raised bg-[#f1f5f9] p-3 space-y-2.5">
                <div className="font-bold text-[#000080] text-[12px] flex items-center gap-1.5 border-b border-[#cbd5e1] pb-1">
                  <Plus className="w-3.5 h-3.5" />
                  Create Game Room
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold mb-1">Game</label>
                  <select
                    value={createGameType}
                    onChange={(e) => setCreateGameType(e.target.value as GameType)}
                    className="win98-sunken bg-white w-full px-1.5 py-1 text-[11px]"
                  >
                    {GAME_ORDER.map((gt) => (
                      <option key={gt} value={gt}>
                        {GAME_META[gt].label} — {GAME_META[gt].shortLabel}
                      </option>
                    ))}
                  </select>
                  <div className="text-[10px] text-[#475569] mt-0.5">
                    {GAME_META[createGameType].description}
                  </div>
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold mb-1">Room Name</label>
                  <input
                    type="text"
                    maxLength={50}
                    placeholder={`${playerName}'s Match`}
                    value={createRoomName}
                    onChange={(e) => setCreateRoomName(e.target.value)}
                    className="win98-sunken bg-white w-full px-2 py-1 text-[11px]"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none py-0.5">
                  <input
                    type="checkbox"
                    checked={createIsPrivate}
                    onChange={(e) => setCreateIsPrivate(e.target.checked)}
                  />
                  <span className="flex items-center gap-1 font-medium">
                    <Lock className="w-3 h-3 text-[#7c3aed]" />
                    Private Room (invite code only)
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={creatingRoom}
                  className="win98-btn w-full py-1.5 font-bold text-[#000080] cursor-pointer disabled:opacity-60"
                >
                  {creatingRoom ? 'Creating...' : 'Create Room'}
                </button>
              </form>

              {/* Join Private Room by Code */}
              <div className="win98-raised bg-[#f1f5f9] p-3 space-y-2">
                <div className="font-bold text-[#7c3aed] text-[12px] flex items-center gap-1.5 border-b border-[#cbd5e1] pb-1">
                  <Lock className="w-3.5 h-3.5" />
                  Join Private Room
                </div>
                <p className="text-[10px] text-[#475569]">
                  Enter a friend&apos;s 6-character invite code to enter their room directly.
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="ABC123"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(normalizeRoomCode(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleJoinByCode(joinCodeInput);
                    }}
                    className="win98-sunken bg-white flex-1 px-2 py-1 font-mono uppercase tracking-[0.18em] text-center font-bold"
                  />
                  <button
                    type="button"
                    disabled={joiningRoom || joinCodeInput.length !== 6}
                    onClick={() => void handleJoinByCode(joinCodeInput)}
                    className="win98-btn px-3 py-1 font-bold cursor-pointer disabled:opacity-50"
                  >
                    {joiningRoom ? '...' : 'Join'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Public Rooms List */}
            <div className="lg:col-span-8 flex flex-col min-h-[260px]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="font-bold text-[12px] text-[#000080] flex items-center gap-1.5">
                  <Unlock className="w-3.5 h-3.5 text-[#15803d]" />
                  Public Rooms ({filteredRooms.length})
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setGameFilter('all')}
                    className={`px-2 py-0.5 text-[10.5px] cursor-pointer ${
                      gameFilter === 'all' ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
                    }`}
                  >
                    All
                  </button>
                  {GAME_ORDER.map((gt) => (
                    <button
                      key={gt}
                      type="button"
                      onClick={() => setGameFilter(gt)}
                      className={`px-2 py-0.5 text-[10.5px] cursor-pointer ${
                        gameFilter === gt ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
                      }`}
                    >
                      {GAME_META[gt].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="win98-sunken bg-white flex-1 overflow-auto min-h-[200px]">
                {filteredRooms.length === 0 ? (
                  <div className="p-8 text-center text-[#64748b]">
                    <div className="font-bold mb-1">No public rooms yet.</div>
                    <div className="text-[10.5px]">
                      Create a room on the left and invite friends!
                    </div>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="sticky top-0 bg-[#d4d0c8] border-b border-[#808080]">
                      <tr>
                        <th className="py-1.5 px-2">Room</th>
                        <th className="py-1.5 px-2">Game</th>
                        <th className="py-1.5 px-2">Host</th>
                        <th className="py-1.5 px-2">Status</th>
                        <th className="py-1.5 px-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRooms.map((r) => {
                        const isMine = r.hostUid === user.uid || r.guestUid === user.uid;
                        const canJoin = r.status === 'waiting' && !r.guestUid;
                        return (
                          <tr
                            key={r.roomId}
                            className="border-b border-[#e5e7eb] hover:bg-[#eff6ff]"
                          >
                            <td className="py-1.5 px-2">
                              <div className="font-bold truncate max-w-[160px]">{r.name}</div>
                              <div className="font-mono text-[9.5px] text-[#64748b]">#{r.roomId}</div>
                            </td>
                            <td className="py-1.5 px-2 whitespace-nowrap">
                              {GAME_META[r.gameType].label}
                            </td>
                            <td className="py-1.5 px-2 truncate max-w-[110px]">{r.hostName}</td>
                            <td className="py-1.5 px-2 whitespace-nowrap">
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-bold border ${
                                  r.status === 'waiting'
                                    ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d]'
                                    : r.status === 'playing'
                                      ? 'bg-[#fef9c3] border-[#ca8a04] text-[#713f12]'
                                      : 'bg-[#e2e8f0] border-[#64748b] text-[#334155]'
                                }`}
                              >
                                {r.status === 'waiting'
                                  ? 'Open'
                                  : r.status === 'playing'
                                    ? 'Playing'
                                    : 'Finished'}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 text-right whitespace-nowrap">
                              {isMine ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCurrentRoomId(r.roomId);
                                    setActiveTab('room');
                                  }}
                                  className="win98-btn px-2.5 py-0.5 font-bold text-[#000080] cursor-pointer"
                                >
                                  Open
                                </button>
                              ) : canJoin ? (
                                <button
                                  type="button"
                                  disabled={joiningRoom}
                                  onClick={() => void handleJoinByCode(r.roomId)}
                                  className="win98-btn px-2.5 py-0.5 font-bold text-[#15803d] cursor-pointer"
                                >
                                  Join
                                </button>
                              ) : (
                                <span className="text-[#94a3b8] text-[10px]">Full</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* === ACTIVE ROOM TAB === */}
        {activeTab === 'room' && currentRoomId && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-full min-h-0">
            {/* Left: Game Board & Controls */}
            <div className="lg:col-span-7 flex flex-col gap-2.5">
              {!roomData ? (
                <div className="win98-sunken bg-white p-8 text-center">Loading room...</div>
              ) : (
                <>
                  {/* Room Header Bar */}
                  <div className="win98-raised bg-[#f8fafc] p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-bold text-[12.5px] text-[#000080]">
                        {roomData.isPrivate ? (
                          <Lock className="w-3.5 h-3.5 text-[#7c3aed] shrink-0" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                        )}
                        <span className="truncate">{roomData.name}</span>
                      </div>
                      <div className="text-[10.5px] text-[#475569] flex items-center gap-2 mt-0.5 flex-wrap">
                        <span>{GAME_META[roomData.gameType].label}</span>
                        <span className="font-mono font-bold text-black">
                          Code: {roomData.roomId}
                        </span>
                        <span>Moves: {roomData.moveCount}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setShowInviteModal(true)}
                        className="win98-btn px-2 py-1 flex items-center gap-1 font-bold text-[#000080] cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        Invite
                      </button>
                      {roomData.status === 'finished' && isParticipantInRoom && (
                        <button
                          type="button"
                          onClick={() => void handleCreateRematch()}
                          className="win98-btn px-2 py-1 flex items-center gap-1 font-bold text-[#15803d] cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Rematch
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (roomData.status === 'finished' || !isParticipantInRoom) {
                            setCurrentRoomId(null);
                            setRoomData(null);
                            setActiveTab('lobby');
                          } else {
                            setShowLeaveConfirm(true);
                          }
                        }}
                        className="win98-btn px-2 py-1 text-[#991b1b] cursor-pointer"
                      >
                        {roomData.status === 'playing' && isParticipantInRoom
                          ? 'Forfeit'
                          : 'Leave'}
                      </button>
                    </div>
                  </div>

                  {/* Players & Turn Banner */}
                  <div className="grid grid-cols-2 gap-2">
                    <div
                      className={`p-2 flex items-center justify-between gap-2 ${
                        roomData.currentTurnUid === roomData.hostUid && roomData.status === 'playing'
                          ? 'win98-sunken bg-[#fef9c3] border border-[#ca8a04]'
                          : 'win98-raised bg-[#f1f5f9]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[9.5px] uppercase text-[#475569] font-bold">
                          Host ({roomData.gameType === 'connect4' ? 'Red' : GAME_META[roomData.gameType].hostSymbol})
                        </div>
                        <div className="font-bold truncate">{roomData.hostName}</div>
                      </div>
                      {roomData.outcome === 'host_win' && (
                        <Crown className="w-4 h-4 text-[#ca8a04] shrink-0" />
                      )}
                    </div>

                    <div
                      className={`p-2 flex items-center justify-between gap-2 ${
                        roomData.guestUid &&
                        roomData.currentTurnUid === roomData.guestUid &&
                        roomData.status === 'playing'
                          ? 'win98-sunken bg-[#fef9c3] border border-[#ca8a04]'
                          : 'win98-raised bg-[#f1f5f9]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[9.5px] uppercase text-[#475569] font-bold">
                          Guest ({roomData.gameType === 'connect4' ? 'Yellow' : GAME_META[roomData.gameType].guestSymbol})
                        </div>
                        <div className="font-bold truncate">
                          {roomData.guestName || 'Waiting for friend...'}
                        </div>
                      </div>
                      {roomData.outcome === 'guest_win' && (
                        <Crown className="w-4 h-4 text-[#ca8a04] shrink-0" />
                      )}
                    </div>
                  </div>

                  {/* Match Outcome / Turn Status */}
                  <div
                    className={`px-3 py-1.5 text-center font-bold border ${
                      roomData.status === 'waiting'
                        ? 'bg-[#e0f2fe] border-[#0284c7] text-[#0c4a6e]'
                        : roomData.status === 'finished'
                          ? roomData.outcome === 'draw'
                            ? 'bg-[#f1f5f9] border-[#64748b] text-[#0f172a]'
                            : roomData.winnerUid === user.uid
                              ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d]'
                              : 'bg-[#fee2e2] border-[#dc2626] text-[#7f1d1d]'
                          : isMyTurn
                            ? 'bg-[#dcfce7] border-[#15803d] text-[#14532d]'
                            : 'bg-[#fef9c3] border-[#ca8a04] text-[#713f12]'
                    }`}
                  >
                    {roomData.status === 'waiting'
                      ? `Waiting for an opponent — invite a friend with code ${roomData.roomId}`
                      : roomData.status === 'finished'
                        ? roomData.outcome === 'draw'
                          ? 'Match finished in a Draw!'
                          : roomData.winnerUid === user.uid
                            ? 'You Won! Congratulations!'
                            : `${roomData.outcome === 'host_win' ? roomData.hostName : roomData.guestName} Won!`
                        : isMyTurn
                          ? 'Your turn — make a move!'
                          : `Waiting for ${
                              roomData.currentTurnUid === roomData.hostUid
                                ? roomData.hostName
                                : roomData.guestName
                            }...`}
                  </div>

                  {recordSavedBanner && (
                    <div className="win98-sunken bg-[#eff6ff] text-[#1e3a8a] px-3 py-1 text-center font-bold">
                      {recordSavedBanner}
                    </div>
                  )}

                  {/* Board Canvas */}
                  <div className="flex-1 win98-sunken bg-[#808080] p-3 flex items-center justify-center min-h-[270px] overflow-auto">
                    <BoardView
                      gameType={roomData.gameType}
                      board={roomData.board}
                      lastMoveIndex={roomData.lastMoveIndex}
                      interactive={Boolean(isMyTurn && !movePending)}
                      onSelect={(target) => void handleBoardSelect(target)}
                      winnerMark={winnerMark}
                    />
                  </div>
                </>
              )}
            </div>

            {/* Right: Live Chat */}
            <div className="lg:col-span-5 flex flex-col min-h-[260px] win98-raised bg-[#e2e8f0] p-2">
              <div className="font-bold text-[#000080] pb-1.5 border-b border-[#94a3b8] flex items-center justify-between">
                <span>Live Room Chat</span>
                <span className="text-[10px] font-normal text-[#475569]">
                  {isParticipantInRoom ? `${messages.length} msgs` : 'Join room to chat'}
                </span>
              </div>

              <div className="win98-sunken bg-white flex-1 my-2 p-2 overflow-auto space-y-1.5 min-h-[160px] max-h-[380px]">
                {!isParticipantInRoom ? (
                  <div className="text-center text-[#64748b] py-6">
                    Join this room to view and send live chat messages.
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center text-[#64748b] py-6">
                    No messages yet — say hi to your opponent!
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = m.senderUid === user.uid;
                    if (m.kind === 'rematch' && m.rematchCode) {
                      return (
                        <div
                          key={m.id}
                          className="bg-[#eff6ff] border border-[#3b82f6] p-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#1d4ed8] text-[10.5px]">
                              {m.senderName} invited you to a rematch!
                            </div>
                            <div className="font-mono text-[10px] text-[#334155]">
                              Code: {m.rematchCode}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleJoinByCode(m.rematchCode!)}
                            className="win98-btn px-2 py-1 font-bold text-[#15803d] shrink-0 cursor-pointer"
                          >
                            Join ↗
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={m.id}
                        className={`p-1.5 border ${
                          isMe
                            ? 'bg-[#eef2ff] border-[#c7d2fe]'
                            : 'bg-[#f8fafc] border-[#e2e8f0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[9.5px] mb-0.5">
                          <span className={`font-bold ${isMe ? 'text-[#000080]' : 'text-[#9a3412]'}`}>
                            {m.senderName}
                          </span>
                          <span className="text-[#64748b]">{formatTime(m.createdAt)}</span>
                        </div>
                        <div className="text-[11px] break-words whitespace-pre-wrap">{m.text}</div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Quick Emotes */}
              {isParticipantInRoom && (
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {QUICK_EMOTES.map((emote) => (
                    <button
                      key={emote}
                      type="button"
                      onClick={() => void handleSendChat(emote)}
                      className="win98-btn px-1.5 py-0.5 text-[10px] cursor-pointer"
                    >
                      {emote}
                    </button>
                  ))}
                </div>
              )}

              {/* Chat Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendChat();
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  maxLength={300}
                  disabled={!isParticipantInRoom || sendingChat}
                  placeholder={isParticipantInRoom ? 'Type a message...' : 'Join room to chat'}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="win98-sunken bg-white flex-1 px-2 py-1 text-[11px] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!isParticipantInRoom || sendingChat || !chatInput.trim()}
                  className="win98-btn px-2.5 py-1 flex items-center gap-1 font-bold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3 h-3" />
                  Send
                </button>
              </form>
            </div>
          </div>
        )}

        {/* === LEADERBOARD TAB === */}
        {activeTab === 'leaderboard' && (
          <div className="flex flex-col h-full gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-[12px] text-[#000080]">
                <Trophy className="w-4 h-4 text-[#ca8a04]" />
                Global Leaderboard
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {(['all', ...GAME_ORDER] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setLbFilter(f)}
                    className={`px-2 py-0.5 text-[10.5px] cursor-pointer ${
                      lbFilter === f ? 'win98-btn-active font-bold bg-white' : 'win98-btn'
                    }`}
                  >
                    {f === 'all' ? 'Overall' : GAME_META[f].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void loadLeaderboardData()}
                  disabled={lbLoading}
                  className="win98-btn px-2 py-0.5 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${lbLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            <div className="win98-sunken bg-white flex-1 overflow-auto min-h-[240px]">
              {lbLoading && leaderboard.length === 0 ? (
                <div className="p-8 text-center text-[#64748b]">Loading leaderboard...</div>
              ) : sortedLeaderboard.length === 0 ? (
                <div className="p-8 text-center text-[#64748b]">
                  No players ranked yet — play a match to claim #1!
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 bg-[#d4d0c8] border-b border-[#808080]">
                    <tr>
                      <th className="py-1.5 px-2 w-[50px]">Rank</th>
                      <th className="py-1.5 px-2">Player</th>
                      <th className="py-1.5 px-2 text-right">Points</th>
                      <th className="py-1.5 px-2 text-right">
                        {lbFilter === 'all' ? 'W / L / D' : `${GAME_META[lbFilter].shortLabel} Wins`}
                      </th>
                      <th className="py-1.5 px-2 text-right">Win %</th>
                      <th className="py-1.5 px-2 text-right">Best Streak</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedLeaderboard.map((entry, idx) => {
                      const isMe = entry.uid === user.uid;
                      const winRate =
                        entry.gamesPlayed > 0
                          ? Math.round((entry.wins / entry.gamesPlayed) * 100)
                          : 0;
                      const filteredWins =
                        lbFilter === 'tictactoe'
                          ? entry.tttWins
                          : lbFilter === 'connect4'
                            ? entry.c4Wins
                            : entry.gomokuWins;
                      return (
                        <tr
                          key={entry.uid}
                          className={`border-b border-[#e5e7eb] ${
                            isMe ? 'bg-[#fef9c3] font-bold' : 'hover:bg-[#eff6ff]'
                          }`}
                        >
                          <td className="py-1.5 px-2 font-mono">
                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                          </td>
                          <td className="py-1.5 px-2 truncate max-w-[160px]">
                            {entry.displayName} {isMe ? '(You)' : ''}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono font-bold text-[#000080]">
                            {entry.points}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono">
                            {lbFilter === 'all'
                              ? `${entry.wins} / ${entry.losses} / ${entry.draws}`
                              : filteredWins}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono">{winRate}%</td>
                          <td className="py-1.5 px-2 text-right font-mono">{entry.bestStreak}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* === PERSONAL RECORDS TAB === */}
        {activeTab === 'records' && (
          <div className="flex flex-col gap-3 h-full">
            <div className="flex items-center justify-between">
              <div className="font-bold text-[12px] text-[#000080] flex items-center gap-1.5">
                <History className="w-4 h-4" />
                My Saved Records
              </div>
              <button
                type="button"
                onClick={() => void loadRecordsData()}
                disabled={recordsLoading}
                className="win98-btn px-2 py-0.5 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${recordsLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="win98-raised bg-[#f8fafc] p-2.5 text-center">
                <div className="text-[10px] text-[#64748b] font-bold">TOTAL POINTS</div>
                <div className="text-[18px] font-bold text-[#000080] font-mono">
                  {myProfile?.points ?? 0}
                </div>
              </div>
              <div className="win98-raised bg-[#f0fdf4] p-2.5 text-center">
                <div className="text-[10px] text-[#15803d] font-bold">WINS / LOSSES / DRAWS</div>
                <div className="text-[15px] font-bold font-mono mt-0.5">
                  {myProfile?.wins ?? 0} / {myProfile?.losses ?? 0} / {myProfile?.draws ?? 0}
                </div>
              </div>
              <div className="win98-raised bg-[#fefce8] p-2.5 text-center">
                <div className="text-[10px] text-[#a16207] font-bold">BEST STREAK</div>
                <div className="text-[18px] font-bold font-mono">
                  {myProfile?.bestStreak ?? 0}
                </div>
              </div>
              <div className="win98-raised bg-[#eff6ff] p-2.5 text-center">
                <div className="text-[10px] text-[#1d4ed8] font-bold">WIN RATE</div>
                <div className="text-[18px] font-bold font-mono">
                  {myProfile && myProfile.gamesPlayed > 0
                    ? `${Math.round((myProfile.wins / myProfile.gamesPlayed) * 100)}%`
                    : '0%'}
                </div>
              </div>
            </div>

            {/* Per-Game Breakdown */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="win98-sunken bg-white py-1.5 px-2">
                <div className="text-[10px] text-[#64748b]">Tic-Tac-Toe Wins</div>
                <div className="font-bold font-mono text-[13px]">{myProfile?.tttWins ?? 0}</div>
              </div>
              <div className="win98-sunken bg-white py-1.5 px-2">
                <div className="text-[10px] text-[#64748b]">Connect Four Wins</div>
                <div className="font-bold font-mono text-[13px]">{myProfile?.c4Wins ?? 0}</div>
              </div>
              <div className="win98-sunken bg-white py-1.5 px-2">
                <div className="text-[10px] text-[#64748b]">Gomoku 9×9 Wins</div>
                <div className="font-bold font-mono text-[13px]">{myProfile?.gomokuWins ?? 0}</div>
              </div>
            </div>

            {/* Match History Table */}
            <div className="win98-sunken bg-white flex-1 overflow-auto min-h-[180px]">
              {recordsLoading && records.length === 0 ? (
                <div className="p-8 text-center text-[#64748b]">Loading saved records...</div>
              ) : records.length === 0 ? (
                <div className="p-8 text-center text-[#64748b]">
                  No saved matches yet. Finish an online match to record it automatically!
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 bg-[#d4d0c8] border-b border-[#808080]">
                    <tr>
                      <th className="py-1.5 px-2">Date</th>
                      <th className="py-1.5 px-2">Game</th>
                      <th className="py-1.5 px-2">Opponent</th>
                      <th className="py-1.5 px-2">Result</th>
                      <th className="py-1.5 px-2 text-right">Points</th>
                      <th className="py-1.5 px-2 text-right">Moves</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((rec) => (
                      <tr key={rec.id} className="border-b border-[#e5e7eb] hover:bg-[#f8fafc]">
                        <td className="py-1.5 px-2 text-[10px] text-[#475569] whitespace-nowrap">
                          {formatDateTime(rec.playedAt)}
                        </td>
                        <td className="py-1.5 px-2 whitespace-nowrap">
                          {GAME_META[rec.gameType].label}
                        </td>
                        <td className="py-1.5 px-2 truncate max-w-[120px]">{rec.opponentName}</td>
                        <td className="py-1.5 px-2">
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-bold border uppercase ${
                              rec.result === 'win'
                                ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d]'
                                : rec.result === 'draw'
                                  ? 'bg-[#e2e8f0] border-[#64748b] text-[#334155]'
                                  : 'bg-[#fee2e2] border-[#dc2626] text-[#7f1d1d]'
                            }`}
                          >
                            {rec.result}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono font-bold text-[#000080]">
                          +{rec.pointsEarned}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono">{rec.moveCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Status Bar */}
      <div className="bg-[var(--win-face)] border-t border-[var(--win-shadow)] px-2 py-0.5 text-[10.5px] flex items-center justify-between shrink-0">
        <span>
          Online Arcade • Signed in as {playerName}
        </span>
        <span>
          Win +30 pts • Draw +10 pts
        </span>
      </div>

      {/* Invite Friends Modal */}
      {showInviteModal && roomData && (
        <div
          className="fixed inset-0 z-[9998] bg-black/40 flex items-center justify-center p-4"
          onClick={() => setShowInviteModal(false)}
        >
          <div
            className="win98-raised bg-[var(--win-face)] p-3 w-full max-w-[360px] space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-bold text-[12px] text-[#000080] flex items-center justify-between border-b border-[#808080] pb-1">
              <span>Invite Friends</span>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="win98-btn px-1.5 py-0 text-[10px] cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="text-[11px] text-[#334155]">
              Share this <strong>{roomData.isPrivate ? 'private' : 'public'}</strong> room code or invite link so your friend can jump straight into your match:
            </div>
            <div className="win98-sunken bg-white p-2 flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-[18px] tracking-[0.2em] text-[#000080]">
                {roomData.roomId}
              </span>
              <button
                type="button"
                onClick={() => void copyToClipboard(roomData.roomId, 'code')}
                className="win98-btn px-2 py-1 flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'code' ? <Check className="w-3 h-3 text-[#15803d]" /> : <Copy className="w-3 h-3" />}
                Copy Code
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void copyToClipboard(getInviteLinkForRoom(roomData.roomId), 'link')}
                className="win98-btn flex-1 py-1.5 flex items-center justify-center gap-1 font-bold cursor-pointer"
              >
                {copiedKey === 'link' ? <Check className="w-3 h-3 text-[#15803d]" /> : <Copy className="w-3 h-3" />}
                Copy Invite Link
              </button>
              <button
                type="button"
                onClick={() => void shareInvite(roomData.roomId)}
                className="win98-btn flex-1 py-1.5 flex items-center justify-center gap-1 font-bold text-[#000080] cursor-pointer"
              >
                <Share2 className="w-3 h-3" />
                Share
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Leave / Forfeit Modal */}
      {showLeaveConfirm && roomData && (
        <div
          className="fixed inset-0 z-[9998] bg-black/40 flex items-center justify-center p-4"
          onClick={() => setShowLeaveConfirm(false)}
        >
          <div
            className="win98-raised bg-[var(--win-face)] p-3 w-full max-w-[320px] space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-bold text-[12px] text-[#991b1b] border-b border-[#808080] pb-1">
              {roomData.status === 'playing' ? 'Forfeit Match?' : 'Close Waiting Room?'}
            </div>
            <p className="text-[11px] text-[#334155]">
              {roomData.status === 'playing'
                ? 'Leaving an active match will award the victory to your opponent.'
                : 'Closing this waiting room will mark it finished so no one else can join.'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="win98-btn px-3 py-1 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmLeave()}
                className="win98-btn px-3 py-1 font-bold text-[#991b1b] cursor-pointer"
              >
                {roomData.status === 'playing' ? 'Forfeit' : 'Close Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OnlineArcadeApp;
