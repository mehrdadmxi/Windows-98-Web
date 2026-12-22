# Security Specification — Online Multiplayer Arcade

## 1. Data Invariants
1. **No PII Exposure**: Rooms, chat messages, leaderboard entries, and match records store only `uid` and sanitized display nicknames (`1..40` chars). Emails, phone numbers, and addresses are never written to Firestore.
2. **Verified Authenticated Access**: Every write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Private Room Isolation**: Public `list` queries on `/rooms` strictly enforce `resource.data.isPrivate == false`. Private rooms can only be fetched directly by exact 6-character code (`get`).
4. **Immutable Ownership & Room Identity**: `hostUid`, `roomId`, `gameType`, `isPrivate`, and `createdAt` cannot change after creation.
5. **Turn-Based Integrity**: Only the player whose UID equals `currentTurnUid` may submit a move. `moveCount` must strictly increment by `1`, and `board.size()` must stay fixed for the room's `gameType` (`9`, `42`, or `81`).
6. **Terminal State Locking**: Once `rooms/{roomId}.status == 'finished'`, no further updates are permitted on that room.
7. **Chat Master Gate**: Reading or creating messages under `/rooms/{roomId}/messages` requires passing `get()` on the parent room confirming the caller is `hostUid` or `guestUid`.
8. **Anti-Cheat Records & Leaderboard**: Each `/matchRecords/{recordId}` requires `recordId == roomId + '_' + request.auth.uid`, verifies the parent room is `finished`, and matches the exact `outcome`/`winnerUid`. Leaderboard updates are strictly owner-only, disallow arbitrary jumps, and enforce single-match increments.

## 2. Dirty Dozen Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Identity Spoofing on Room Create**: `{ hostUid: "victim_uid", ... }` by attacker.
2. **Unverified Email Spoof**: Write attempt with `email_verified: false`.
3. **Private Room Scraping**: `list` query on `/rooms` without `where('isPrivate', '==', false)`.
4. **Shadow Field Injection**: Room create/update including extra field `isAdmin: true`.
5. **Invalid Room ID Poisoning**: Creating `/rooms/` with a 500-char or lowercase/special-char ID.
6. **Out-of-Turn Move**: Guest submits move update when `currentTurnUid == hostUid`.
7. **Post-Finish Mutation**: Updating `winnerUid` or `board` on a room with `status: 'finished'`.
8. **Board Size Tampering**: Submitting a `board` list of length `10` for `tictactoe` or length `500`.
9. **Unauthorized Room Chat**: Non-participant reads or writes `/rooms/{roomId}/messages`.
10. **Fake Timestamp**: Sending client timestamp `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
11. **Duplicate / Forged Match Record**: Creating `/matchRecords/{fakeId}` with `result: 'win'` when parent room outcome is `'host_win'` and caller is guest.
12. **Leaderboard Point Inflation**: Updating `/leaderboard/{uid}` with `points: 999999` in a single write (`> existing().points + 30`).
