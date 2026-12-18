import {
  ALLOWED_AVATARS,
  CfContext,
  MAX_REGISTRY_RECORDS,
  RegisteredWindowsRecord,
  jsonResponse,
  readRegistry,
  sanitizeNumber,
  sanitizeShortString,
  writeRegistry,
} from '../_shared';

export async function onRequestPost(context: CfContext): Promise<Response> {
  if (!context.env.WINDOWS_REGISTRY) {
    return jsonResponse({ ok: true, persisted: false });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const id = sanitizeShortString(body?.id, 80);
  const name = sanitizeShortString(body?.name, 64);
  if (!id || !name || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return jsonResponse({ error: 'Invalid profile payload.' }, 400);
  }

  const avatarRaw = sanitizeShortString(body?.avatar, 32, 'users');
  const avatar = ALLOWED_AVATARS.has(avatarRaw) ? avatarRaw : 'users';
  const now = Date.now();

  const rawGames = body?.gameRecords as Record<string, unknown> | undefined;
  let gameRecords: RegisteredWindowsRecord['gameRecords'];
  if (rawGames && typeof rawGames === 'object') {
    const m = (rawGames.minesweeper as Record<string, unknown>) || {};
    const s = (rawGames.solitaire as Record<string, unknown>) || {};
    const f = (rawGames.freecell as Record<string, unknown>) || {};
    const h = (rawGames.hearts as Record<string, unknown>) || {};
    gameRecords = {
      minesweeper: {
        beginner: sanitizeNumber(m.beginner, 999, 0, 999),
        intermediate: sanitizeNumber(m.intermediate, 999, 0, 999),
        expert: sanitizeNumber(m.expert, 999, 0, 999),
      },
      pinballHighScore: sanitizeNumber(rawGames.pinballHighScore, 0, 0, 999999999),
      solitaire: {
        wins: sanitizeNumber(s.wins, 0, 0, 100000),
        bestScore: sanitizeNumber(s.bestScore, 0, 0, 1000000),
        bestTime: typeof s.bestTime === 'number' && Number.isFinite(s.bestTime) ? s.bestTime : null,
      },
      freecell: {
        wins: sanitizeNumber(f.wins, 0, 0, 100000),
        bestMoves: typeof f.bestMoves === 'number' && Number.isFinite(f.bestMoves) ? f.bestMoves : null,
      },
      hearts: {
        handsPlayed: sanitizeNumber(h.handsPlayed, 0, 0, 100000),
        wins: sanitizeNumber(h.wins, 0, 0, 100000),
        bestRoundPts: typeof h.bestRoundPts === 'number' && Number.isFinite(h.bestRoundPts) ? h.bestRoundPts : null,
      },
    };
  }

  const record: RegisteredWindowsRecord = {
    id,
    name,
    avatar,
    hasPassword: Boolean(body?.hasPassword),
    createdAt: sanitizeNumber(body?.createdAt, now, 0, now + 86400000),
    lastLoginAt: sanitizeNumber(body?.lastLoginAt, now, 0, now + 86400000),
    updatedAt: now,
    desktopIconCount: sanitizeNumber(body?.desktopIconCount, 0, 0, 500),
    fileCount: sanitizeNumber(body?.fileCount, 0, 0, 50000),
    trashedCount: sanitizeNumber(body?.trashedCount, 0, 0, 50000),
    wallpaperId: sanitizeShortString(body?.wallpaperId, 48, 'none'),
    iconPack: sanitizeShortString(body?.iconPack, 24, 'win2000'),
    computerName: sanitizeShortString(body?.computerName, 48, 'WIN98-PC'),
    gameRecords,
  };

  const list = await readRegistry(context.env);
  const idx = list.findIndex((w) => w.id === id);
  if (idx >= 0) {
    list[idx] = record;
  } else {
    if (list.length >= MAX_REGISTRY_RECORDS) {
      list.sort((a, b) => a.updatedAt - b.updatedAt);
      list.shift();
    }
    list.push(record);
  }
  await writeRegistry(context.env, list);
  return jsonResponse({ ok: true, id: record.id, persisted: true });
}
