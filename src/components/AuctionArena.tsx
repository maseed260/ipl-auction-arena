'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDefaultQueue,
  PLAYER_MAP,
  PLAYERS,
} from '@/data/players';
import {
  DEFAULT_CONFIG,
  FRANCHISES,
  FRANCHISE_MAP,
  RULE_PRESETS,
} from '@/lib/franchises';
import { evaluateAuction } from '@/lib/evaluation';
import {
  canUseRtm,
  checkBidEligibility,
  getFairOpeningBid,
  getMaxAllowedBid,
  getMissingRoleCounts,
  getNextBidAmount,
  getSmartIncrement,
  getTeamMarqueeCount,
  getTeamOverseasCount,
  getTeamRoleCounts,
  roundCr,
  shouldAutoSkipPlayer,
} from '@/lib/rules';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type {
  AuctionRoomState,
  BidEntry,
  Player,
  RoomConfig,
  SoldRecord,
  TeamParticipant,
} from '@/lib/types';
import { PlayerAvatarCard } from './PlayerAvatarCard';
import { SoldOverlay } from './SoldOverlay';
import {
  playBidSound,
  playFanfareSound,
  playPassSound,
  playRtmSound,
  playSoldSound,
  playTickSound,
  playUnsoldSound,
} from '@/lib/sounds';

const SESSION_KEY = 't20_auction_session_v1';

interface SavedSession {
  roomCode: string;
  myTeamId: string;
  displayName: string;
  franchiseId: string;
}

type ActiveTab = 'lobby' | 'auction' | 'squad' | 'results';

interface ReactionBurst {
  id: string;
  emoji: string;
}

interface SoldBannerState {
  player: Player;
  winnerLabel: string | null;
  pricePaid: number;
  via: 'BID' | 'RTM' | 'UNSOLD';
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateId(prefix = 't'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function formatStats(player: Player): Array<{ label: string; value: string }> {
  const s = player.stats;
  if (player.role === 'BOWL') {
    return [
      { label: 'Matches', value: String(s.matches) },
      { label: 'Wickets', value: String(s.wickets ?? 0) },
      { label: 'Economy', value: s.economy !== undefined ? s.economy.toFixed(2) : '—' },
      { label: 'Best', value: s.best ?? '—' },
    ];
  }
  if (player.role === 'AR') {
    return [
      { label: 'Matches', value: String(s.matches) },
      { label: 'Runs', value: (s.runs ?? 0).toLocaleString() },
      { label: 'Strike Rate', value: s.strikeRate !== undefined ? s.strikeRate.toFixed(1) : '—' },
      { label: 'Wickets', value: String(s.wickets ?? 0) },
    ];
  }
  if (player.role === 'WK') {
    return [
      { label: 'Matches', value: String(s.matches) },
      { label: 'Runs', value: (s.runs ?? 0).toLocaleString() },
      { label: 'Strike Rate', value: s.strikeRate !== undefined ? s.strikeRate.toFixed(1) : '—' },
      { label: 'Dismissals', value: String(s.dismissals ?? 0) },
    ];
  }
  return [
    { label: 'Matches', value: String(s.matches) },
    { label: 'Runs', value: (s.runs ?? 0).toLocaleString() },
    { label: 'Strike Rate', value: s.strikeRate !== undefined ? s.strikeRate.toFixed(1) : '—' },
    { label: 'Average', value: s.average !== undefined ? s.average.toFixed(1) : '—' },
  ];
}

export function AuctionArena() {
  const [room, setRoom] = useState<AuctionRoomState | null>(null);
  const [myTeamId, setMyTeamId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('lobby');

  // Landing form state
  const [displayName, setDisplayName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [selectedFranchise, setSelectedFranchise] = useState('RCB');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Live UI state
  const [timeLeftMs, setTimeLeftMs] = useState<number>(0);
  const [lockedToast, setLockedToast] = useState(false);
  const [lockShake, setLockShake] = useState(false);
  const [reactions, setReactions] = useState<ReactionBurst[]>([]);
  const [soldBanner, setSoldBanner] = useState<SoldBannerState | null>(null);
  const [copied, setCopied] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [restoringSession, setRestoringSession] = useState(false);

  const finalizedKeyRef = useRef<string>('');
  const lastTickSecRef = useRef<number>(-1);
  const soundOnRef = useRef<boolean>(true);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const myTeam = useMemo(
    () => room?.participants.find((p) => p.id === myTeamId) ?? null,
    [room, myTeamId]
  );

  const activePlayerId = useMemo(() => {
    if (!room || room.phase !== 'AUCTION') return null;
    const list = room.inUnsoldRound ? room.unsoldQueue : room.queue;
    return list[room.currentIndex] ?? null;
  }, [room]);

  const currentPlayer = activePlayerId ? PLAYER_MAP[activePlayerId] : undefined;

  const highestBidder = useMemo(
    () => room?.participants.find((p) => p.id === room.highestBidderId) ?? null,
    [room]
  );

  const nextBidAmount = useMemo(() => {
    if (!room || !currentPlayer) return 0;
    return getNextBidAmount(
      room.currentBid,
      room.highestBidderId !== null,
      currentPlayer,
      room.config
    );
  }, [room, currentPlayer]);

  const bidCheck = useMemo(() => {
    if (!room || !myTeam) {
      return { allowed: false, maxAllowedBid: 0, reason: 'Join a room to bid.' };
    }
    return checkBidEligibility(
      myTeam,
      currentPlayer,
      nextBidAmount,
      room.highestBidderId,
      room.config
    );
  }, [room, myTeam, currentPlayer, nextBidAmount]);

  const rtmAvailable = useMemo(() => {
    if (!room || !myTeam) return false;
    return canUseRtm(
      myTeam,
      currentPlayer,
      room.currentBid,
      room.highestBidderId,
      room.config
    );
  }, [room, myTeam, currentPlayer]);

  const fairFloorInfo = useMemo(() => {
    if (!room || !currentPlayer) return { amount: 0, adjusted: false };
    return getFairOpeningBid(
      currentPlayer,
      room.participants,
      room.soldRecords,
      room.config,
      room.inUnsoldRound
    );
  }, [room, currentPlayer]);

  const hasPassed = useMemo(
    () => Boolean(room && myTeam && room.passedTeamIds.includes(myTeam.id)),
    [room, myTeam]
  );

  const isHomeFranchiseRtm = useMemo(
    () =>
      Boolean(
        currentPlayer &&
          myTeam &&
          room &&
          room.config.rtmPerTeam > 0 &&
          myTeam.rtmRemaining > 0 &&
          currentPlayer.homeFranchise === myTeam.franchiseId
      ),
    [currentPlayer, myTeam, room]
  );

  const saveSession = useCallback((session: SavedSession) => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore storage quota / private mode errors
    }
  }, []);

  const clearSession = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Preload next 2 players' optional images
  useEffect(() => {
    if (!room || room.phase !== 'AUCTION') return;
    const list = room.inUnsoldRound ? room.unsoldQueue : room.queue;
    for (let offset = 1; offset <= 2; offset++) {
      const pid = list[room.currentIndex + offset];
      const p = pid ? PLAYER_MAP[pid] : undefined;
      if (p?.imageUrl) {
        const img = new window.Image();
        img.src = p.imageUrl;
      }
    }
  }, [room]);

  // Push emoji burst
  const pushReaction = useCallback((emoji: string) => {
    const id = generateId('r');
    setReactions((prev) => [...prev.slice(-6), { id, emoji }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((item) => item.id !== id));
    }, 1150);
  }, []);

  // Load room from Supabase (multiplayer mode)
  const fetchSupabaseRoom = useCallback(async (code: string) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    const [{ data: roomRow }, { data: partRows }, { data: bidRows }] = await Promise.all([
      sb.from('auction_rooms').select('*').eq('code', code).single(),
      sb.from('room_participants').select('*').eq('room_code', code).order('joined_at', { ascending: true }),
      sb
        .from('room_bids')
        .select('*')
        .eq('room_code', code)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

    if (!roomRow) return;

    const mappedParticipants: TeamParticipant[] = (partRows ?? []).map((p) => ({
      id: p.id,
      displayName: p.display_name,
      franchiseId: p.franchise_id,
      isHost: Boolean(p.is_host),
      isBot: Boolean(p.is_bot),
      purseRemaining: Number(p.purse_remaining),
      rtmRemaining: Number(p.rtm_remaining),
      boughtPlayers: Array.isArray(p.bought_players) ? p.bought_players : [],
    }));

    const mappedBids: BidEntry[] = (bidRows ?? []).map((b) => ({
      id: b.id,
      playerId: b.player_id,
      teamId: b.team_id,
      teamFranchise: b.team_franchise,
      bidderName: b.bidder_name,
      amount: Number(b.amount),
      timestamp: new Date(b.created_at).getTime(),
      isRtm: Boolean(b.is_rtm),
    }));

    setRoom({
      code: roomRow.code,
      phase: roomRow.phase,
      mode: 'MULTIPLAYER',
      config: roomRow.config as RoomConfig,
      participants: mappedParticipants,
      queue: Array.isArray(roomRow.queue) ? roomRow.queue : buildDefaultQueue(),
      unsoldQueue: Array.isArray(roomRow.unsold_queue) ? roomRow.unsold_queue : [],
      inUnsoldRound: Boolean(roomRow.in_unsold_round),
      currentIndex: Number(roomRow.current_index ?? 0),
      currentBid: Number(roomRow.current_bid ?? 0),
      highestBidderId: roomRow.highest_bidder_id ?? null,
      passedTeamIds: Array.isArray(roomRow.passed_team_ids) ? roomRow.passed_team_ids : [],
      timerEndsAt: roomRow.timer_ends_at ? new Date(roomRow.timer_ends_at).getTime() : null,
      bidHistory: mappedBids,
      soldRecords: Array.isArray(roomRow.sold_records) ? roomRow.sold_records : [],
    });
  }, []);

  // Subscribe to Supabase Realtime when in a multiplayer room
  useEffect(() => {
    if (!room || room.mode !== 'MULTIPLAYER') return;
    const sb = getSupabaseClient();
    if (!sb) return;

    const channel = sb
      .channel(`room:${room.code}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'auction_rooms', filter: `code=eq.${room.code}` },
        () => fetchSupabaseRoom(room.code)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_participants', filter: `room_code=eq.${room.code}` },
        () => fetchSupabaseRoom(room.code)
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'room_bids', filter: `room_code=eq.${room.code}` },
        () => fetchSupabaseRoom(room.code)
      )
      .on('broadcast', { event: 'reaction' }, (payload) => {
        if (typeof payload?.payload?.emoji === 'string') {
          pushReaction(payload.payload.emoji);
        }
      })
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, [room?.code, room?.mode, fetchSupabaseRoom, pushReaction]);

  // Move tab automatically when room transitions to AUCTION or FINISHED
  useEffect(() => {
    if (!room) return;
    if (room.phase === 'FINISHED') {
      setActiveTab('results');
      setLockedToast(false);
    } else if (room.phase === 'AUCTION' && activeTab === 'lobby') {
      setActiveTab('auction');
    }
  }, [room?.phase, activeTab]);

  // Multiplayer safety: silently skip any player nobody can legally buy (e.g. all teams hit Marquee cap)
  useEffect(() => {
    if (!room || room.mode !== 'MULTIPLAYER' || room.phase !== 'AUCTION' || !currentPlayer) return;
    if (!myTeam?.isHost || room.highestBidderId !== null) return;
    if (!shouldAutoSkipPlayer(currentPlayer, room.participants, room.config)) return;

    const sb = getSupabaseClient();
    if (!sb) return;
    const key = `skip:${room.inUnsoldRound ? 'u' : 'm'}:${room.currentIndex}:${currentPlayer.id}`;
    if (finalizedKeyRef.current === key) return;
    finalizedKeyRef.current = key;

    const list = room.inUnsoldRound ? room.unsoldQueue : room.queue;
    const nextPid = list[room.currentIndex + 1];
    const nextPlayer = nextPid ? PLAYER_MAP[nextPid] : undefined;
    const nextFairBid = nextPlayer
      ? getFairOpeningBid(
          nextPlayer,
          room.participants,
          room.soldRecords,
          room.config,
          room.inUnsoldRound
        ).amount
      : 0;

    sb.rpc('finalize_current_player', {
      p_room_code: room.code,
      p_player_id: currentPlayer.id,
      p_next_base_price: nextFairBid,
      p_force: true,
    }).then(() => fetchSupabaseRoom(room.code));
  }, [room, currentPlayer, myTeam?.isHost, fetchSupabaseRoom]);

  // Finalize current player (hammer SOLD! or UNSOLD)
  const finalizePlayer = useCallback(
    async (force = false) => {
      if (!room || room.phase !== 'AUCTION' || !currentPlayer) return;
      const key = `${room.inUnsoldRound ? 'u' : 'm'}:${room.currentIndex}:${currentPlayer.id}`;
      if (finalizedKeyRef.current === key && !force) return;
      finalizedKeyRef.current = key;

      const winnerTeam = room.participants.find((p) => p.id === room.highestBidderId) ?? null;
      const via: SoldBannerState['via'] = winnerTeam ? 'BID' : 'UNSOLD';

      // Preview post-sale state to determine fair opening price for next player
      const projectedParticipants = room.participants.map((t) =>
        winnerTeam && t.id === winnerTeam.id
          ? {
              ...t,
              purseRemaining: roundCr(Math.max(0, t.purseRemaining - room.currentBid)),
              boughtPlayers: [
                ...t.boughtPlayers,
                { playerId: currentPlayer.id, pricePaid: room.currentBid, acquiredVia: 'BID' as const },
              ],
            }
          : t
      );
      const projectedSold: SoldRecord[] = [
        ...room.soldRecords,
        {
          playerId: currentPlayer.id,
          winnerTeamId: winnerTeam?.id ?? null,
          pricePaid: winnerTeam ? room.currentBid : 0,
          via,
        },
      ];

      const list = room.inUnsoldRound ? room.unsoldQueue : room.queue;
      const nextPid = list[room.currentIndex + 1];
      const nextPlayer = nextPid ? PLAYER_MAP[nextPid] : undefined;
      const nextFairBid = nextPlayer
        ? getFairOpeningBid(
            nextPlayer,
            projectedParticipants,
            projectedSold,
            room.config,
            room.inUnsoldRound
          ).amount
        : 0;

      if (soundOnRef.current) {
        if (via === 'UNSOLD') playUnsoldSound();
        else playSoldSound();
      }
      setSoldBanner({
        player: currentPlayer,
        winnerLabel: winnerTeam ? `${winnerTeam.franchiseId} (${winnerTeam.displayName})` : null,
        pricePaid: winnerTeam ? room.currentBid : 0,
        via,
      });

      if (room.mode === 'MULTIPLAYER') {
        const sb = getSupabaseClient();
        if (!sb) return;
        await sb.rpc('finalize_current_player', {
          p_room_code: room.code,
          p_player_id: currentPlayer.id,
          p_next_base_price: nextFairBid,
          p_force: force,
        });
        await fetchSupabaseRoom(room.code);
        return;
      }

      // Local demo mode state transition (with auto-skip when all teams hit Marquee cap)
      setRoom((prev) => {
        if (!prev || prev.phase !== 'AUCTION') return prev;
        const participants = prev.participants.map((t) => {
          if (winnerTeam && t.id === winnerTeam.id) {
            return {
              ...t,
              purseRemaining: roundCr(Math.max(0, t.purseRemaining - prev.currentBid)),
              boughtPlayers: [
                ...t.boughtPlayers,
                { playerId: currentPlayer.id, pricePaid: prev.currentBid, acquiredVia: 'BID' as const },
              ],
            };
          }
          return t;
        });

        const soldRecords: SoldRecord[] = [
          ...prev.soldRecords,
          {
            playerId: currentPlayer.id,
            winnerTeamId: winnerTeam?.id ?? null,
            pricePaid: winnerTeam ? prev.currentBid : 0,
            via,
          },
        ];

        const unsoldQueue =
          !winnerTeam && !prev.inUnsoldRound && prev.config.unsoldRound
            ? [...prev.unsoldQueue, currentPlayer.id]
            : prev.unsoldQueue;

        let nextIndex = prev.currentIndex + 1;
        let inUnsoldRound = prev.inUnsoldRound;
        let phase: AuctionRoomState['phase'] = 'AUCTION';

        // Advance past any player nobody in the room can legally buy (e.g. all teams at Marquee cap)
        while (phase === 'AUCTION') {
          const activeList = inUnsoldRound ? unsoldQueue : prev.queue;
          if (nextIndex >= activeList.length) {
            if (!inUnsoldRound && unsoldQueue.length > 0) {
              inUnsoldRound = true;
              nextIndex = 0;
              continue;
            }
            phase = 'FINISHED';
            break;
          }
          const candidateId = activeList[nextIndex];
          const candidate = candidateId ? PLAYER_MAP[candidateId] : undefined;
          if (!candidate || shouldAutoSkipPlayer(candidate, participants, prev.config)) {
            nextIndex++;
            continue;
          }
          break;
        }

        const upcomingId =
          phase === 'AUCTION' ? (inUnsoldRound ? unsoldQueue : prev.queue)[nextIndex] : undefined;
        const upcomingPlayer = upcomingId ? PLAYER_MAP[upcomingId] : undefined;
        const upcomingBase = upcomingPlayer
          ? getFairOpeningBid(upcomingPlayer, participants, soldRecords, prev.config, inUnsoldRound)
              .amount
          : 0;

        return {
          ...prev,
          phase,
          participants,
          soldRecords,
          unsoldQueue,
          inUnsoldRound,
          currentIndex: nextIndex,
          currentBid: upcomingBase,
          highestBidderId: null,
          passedTeamIds: [],
          timerEndsAt:
            phase === 'AUCTION' ? Date.now() + prev.config.timerSeconds * 1000 : null,
        };
      });
    },
    [room, currentPlayer, fetchSupabaseRoom]
  );

  // Smooth countdown timer loop driven by server/room timestamp
  useEffect(() => {
    if (!room || room.phase !== 'AUCTION' || !room.timerEndsAt || soldBanner) {
      return;
    }

    const tick = () => {
      const remaining = Math.max(0, (room.timerEndsAt ?? 0) - Date.now());
      setTimeLeftMs(remaining);
      const secLeft = Math.ceil(remaining / 1000);
      if (secLeft >= 1 && secLeft <= 3 && secLeft !== lastTickSecRef.current) {
        lastTickSecRef.current = secLeft;
        if (soundOnRef.current) playTickSound(secLeft === 1);
      } else if (secLeft > 3) {
        lastTickSecRef.current = -1;
      }
      if (remaining === 0 && (room.mode === 'DEMO' || myTeam?.isHost)) {
        finalizePlayer(false);
      }
    };

    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
  }, [room?.timerEndsAt, room?.phase, room?.mode, myTeam?.isHost, soldBanner, finalizePlayer]);

  // Smart bot bidding in Demo mode (follows the exact same rules engine!)
  useEffect(() => {
    if (!room || room.mode !== 'DEMO' || room.phase !== 'AUCTION' || !currentPlayer || soldBanner) {
      return;
    }

    const bots = room.participants.filter((p) => p.isBot);
    if (bots.length === 0) return;

    const timeout = setTimeout(() => {
      const candidateBots = bots.filter((bot) => {
        if (bot.id === room.highestBidderId) return false;
        if (room.passedTeamIds.includes(bot.id)) return false;
        const proposed = getNextBidAmount(
          room.currentBid,
          room.highestBidderId !== null,
          currentPlayer,
          room.config
        );
        const check = checkBidEligibility(
          bot,
          currentPlayer,
          proposed,
          room.highestBidderId,
          room.config
        );
        if (!check.allowed) return false;

        // Bot valuation: slightly noisy around true marketValue, never absurd purse dumps
        const willingness = currentPlayer.marketValue * (0.85 + Math.random() * 0.3);
        return proposed <= willingness;
      });

      if (candidateBots.length === 0) return;
      const bot = candidateBots[Math.floor(Math.random() * candidateBots.length)];
      const proposed = getNextBidAmount(
        room.currentBid,
        room.highestBidderId !== null,
        currentPlayer,
        room.config
      );

      setRoom((prev) => {
        if (!prev || prev.phase !== 'AUCTION') return prev;
        const entry: BidEntry = {
          id: generateId('b'),
          playerId: currentPlayer.id,
          teamId: bot.id,
          teamFranchise: bot.franchiseId,
          bidderName: bot.displayName,
          amount: proposed,
          timestamp: Date.now(),
        };
        return {
          ...prev,
          currentBid: proposed,
          highestBidderId: bot.id,
          timerEndsAt: Date.now() + prev.config.timerSeconds * 1000,
          bidHistory: [entry, ...prev.bidHistory].slice(0, 30),
        };
      });
    }, 1800 + Math.floor(Math.random() * 2100));

    return () => clearTimeout(timeout);
  }, [room, currentPlayer, soldBanner]);

  // Create Demo Room vs 3 Bots (works zero-config!)
  const startDemoRoom = () => {
    const cleanName = displayName.trim() || 'You';
    const hostId = generateId('you');
    const availableBots = FRANCHISES.filter((f) => f.id !== selectedFranchise).slice(0, 3);
    const botNames = ['Rahul (Bot)', 'Ananya (Bot)', 'Vikram (Bot)'];

    const participants: TeamParticipant[] = [
      {
        id: hostId,
        displayName: cleanName,
        franchiseId: selectedFranchise,
        isHost: true,
        purseRemaining: DEFAULT_CONFIG.startingPurse,
        rtmRemaining: DEFAULT_CONFIG.rtmPerTeam,
        boughtPlayers: [],
      },
      ...availableBots.map((f, i) => ({
        id: `bot_${f.id}`,
        displayName: botNames[i],
        franchiseId: f.id,
        isHost: false,
        isBot: true,
        purseRemaining: DEFAULT_CONFIG.startingPurse,
        rtmRemaining: DEFAULT_CONFIG.rtmPerTeam,
        boughtPlayers: [],
      })),
    ];

    setErrorMsg(null);
    setMyTeamId(hostId);
    setRoom({
      code: generateRoomCode(),
      phase: 'LOBBY',
      mode: 'DEMO',
      config: { ...DEFAULT_CONFIG },
      participants,
      queue: buildDefaultQueue(),
      unsoldQueue: [],
      inUnsoldRound: false,
      currentIndex: 0,
      currentBid: PLAYERS[0].basePrice,
      highestBidderId: null,
      passedTeamIds: [],
      timerEndsAt: null,
      bidHistory: [],
      soldRecords: [],
    });
    setActiveTab('lobby');
  };

  // Create Multiplayer Room in Supabase
  const createMultiplayerRoom = async () => {
    setErrorMsg(null);
    const sb = getSupabaseClient();
    if (!sb) {
      startDemoRoom();
      return;
    }
    const cleanName = displayName.trim();
    if (!cleanName) {
      setErrorMsg('Enter your name first.');
      return;
    }
    setBusy(true);
    try {
      const code = generateRoomCode();
      const hostId = generateId('p');
      const queue = buildDefaultQueue();

      const { error: roomErr } = await sb.from('auction_rooms').insert({
        code,
        host_id: hostId,
        phase: 'LOBBY',
        config: DEFAULT_CONFIG,
        queue,
        unsold_queue: [],
        in_unsold_round: false,
        current_index: 0,
        current_bid: PLAYERS[0].basePrice,
      });
      if (roomErr) throw roomErr;

      const { error: partErr } = await sb.from('room_participants').insert({
        id: hostId,
        room_code: code,
        display_name: cleanName,
        franchise_id: selectedFranchise,
        is_host: true,
        is_bot: false,
        purse_remaining: DEFAULT_CONFIG.startingPurse,
        rtm_remaining: DEFAULT_CONFIG.rtmPerTeam,
        bought_players: [],
      });
      if (partErr) throw partErr;

      setMyTeamId(hostId);
      await fetchSupabaseRoom(code);
      setActiveTab('lobby');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setBusy(false);
    }
  };

  // Join Multiplayer Room in Supabase
  const joinMultiplayerRoom = async () => {
    setErrorMsg(null);
    const sb = getSupabaseClient();
    if (!sb) {
      setErrorMsg('Add Supabase env vars in .env.local for online rooms, or try Solo vs Bots.');
      return;
    }
    const cleanName = displayName.trim();
    const code = joinCode.trim().toUpperCase();
    if (!cleanName || code.length < 4) {
      setErrorMsg('Enter your name and a valid room code.');
      return;
    }

    setBusy(true);
    try {
      const { data: roomRow, error: roomErr } = await sb
        .from('auction_rooms')
        .select('*')
        .eq('code', code)
        .single();
      if (roomErr || !roomRow) throw new Error('Room not found.');

      const { data: existing } = await sb
        .from('room_participants')
        .select('franchise_id')
        .eq('room_code', code);

      const taken = new Set((existing ?? []).map((x) => x.franchise_id));
      let chosen = selectedFranchise;
      if (taken.has(chosen)) {
        const free = FRANCHISES.find((f) => !taken.has(f.id));
        if (!free) throw new Error('Room is full (all 10 franchises taken).');
        chosen = free.id;
      }

      const teamId = generateId('p');
      const cfg = roomRow.config as RoomConfig;
      const { error: partErr } = await sb.from('room_participants').insert({
        id: teamId,
        room_code: code,
        display_name: cleanName,
        franchise_id: chosen,
        is_host: false,
        is_bot: false,
        purse_remaining: cfg.startingPurse,
        rtm_remaining: cfg.rtmPerTeam,
        bought_players: [],
      });
      if (partErr) throw partErr;

      setMyTeamId(teamId);
      setSelectedFranchise(chosen);
      saveSession({
        roomCode: code,
        myTeamId: teamId,
        displayName: cleanName,
        franchiseId: chosen,
      });
      await fetchSupabaseRoom(code);
      setActiveTab(roomRow.phase === 'AUCTION' ? 'auction' : roomRow.phase === 'FINISHED' ? 'results' : 'lobby');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  // Update config in lobby
  const updateRoomConfig = async (patch: Partial<RoomConfig>) => {
    if (!room) return;
    const nextConfig: RoomConfig = { ...room.config, ...patch };
    const nextParticipants = room.participants.map((p) => ({
      ...p,
      purseRemaining: nextConfig.startingPurse,
      rtmRemaining: nextConfig.rtmPerTeam,
    }));

    setRoom({ ...room, config: nextConfig, participants: nextParticipants });

    if (room.mode === 'MULTIPLAYER') {
      const sb = getSupabaseClient();
      if (!sb) return;
      await sb.from('auction_rooms').update({ config: nextConfig }).eq('code', room.code);
      await sb
        .from('room_participants')
        .update({
          purse_remaining: nextConfig.startingPurse,
          rtm_remaining: nextConfig.rtmPerTeam,
        })
        .eq('room_code', room.code);
    }
  };

  // Change franchise in lobby
  const changeMyFranchise = async (franchiseId: string) => {
    if (!room || !myTeam) return;
    const taken = room.participants.some((p) => p.id !== myTeam.id && p.franchiseId === franchiseId);
    if (taken) return;

    setSelectedFranchise(franchiseId);
    setRoom({
      ...room,
      participants: room.participants.map((p) =>
        p.id === myTeam.id ? { ...p, franchiseId } : p
      ),
    });

    if (room.mode === 'MULTIPLAYER') {
      const sb = getSupabaseClient();
      if (!sb) return;
      await sb
        .from('room_participants')
        .update({ franchise_id: franchiseId })
        .eq('id', myTeam.id);
    }
  };

  // Start Auction (shuffled queue mixing all sets + Marquee pool capped to teamCount * maxMarquee)
  const startAuction = async () => {
    if (!room) return;
    const marqueePoolCap = room.participants.length * room.config.maxMarquee;
    const shuffledQueue = buildDefaultQueue(marqueePoolCap);
    const firstPlayer = PLAYER_MAP[shuffledQueue[0]];
    const timerEndsAt = Date.now() + room.config.timerSeconds * 1000;
    finalizedKeyRef.current = '';

    setRoom({
      ...room,
      phase: 'AUCTION',
      queue: shuffledQueue,
      currentIndex: 0,
      currentBid: firstPlayer?.basePrice ?? 0.5,
      highestBidderId: null,
      passedTeamIds: [],
      timerEndsAt,
    });
    setActiveTab('auction');

    if (room.mode === 'MULTIPLAYER') {
      const sb = getSupabaseClient();
      if (!sb) return;
      await sb
        .from('auction_rooms')
        .update({
          phase: 'AUCTION',
          queue: shuffledQueue,
          current_index: 0,
          current_bid: firstPlayer?.basePrice ?? 0.5,
          highest_bidder_id: null,
          timer_ends_at: new Date(timerEndsAt).toISOString(),
        })
        .eq('code', room.code);
    }
  };

  // Place Bid / RTM
  const handleBid = async (isRtm = false) => {
    if (!room || !myTeam || !currentPlayer) return;
    if (!isRtm && (hasPassed || !bidCheck.allowed)) return;
    if (isRtm && !rtmAvailable) return;
    const amount = isRtm ? room.currentBid : nextBidAmount;

    if (room.mode === 'MULTIPLAYER') {
      const sb = getSupabaseClient();
      if (!sb) return;
      const { data } = await sb.rpc('place_bid', {
        p_room_code: room.code,
        p_team_id: myTeam.id,
        p_player_id: currentPlayer.id,
        p_amount: amount,
        p_is_rtm: isRtm,
      });
      if (data && data.ok === false) {
        setErrorMsg(data.error ?? 'Bid rejected.');
        setTimeout(() => setErrorMsg(null), 2200);
      } else if (soundOnRef.current) {
        if (isRtm) playRtmSound();
        else playBidSound();
      }
      await fetchSupabaseRoom(room.code);
      return;
    }

    if (soundOnRef.current) {
      if (isRtm) playRtmSound();
      else playBidSound();
    }

    const entry: BidEntry = {
      id: generateId('b'),
      playerId: currentPlayer.id,
      teamId: myTeam.id,
      teamFranchise: myTeam.franchiseId,
      bidderName: myTeam.displayName,
      amount,
      timestamp: Date.now(),
      isRtm,
    };

    setRoom((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        currentBid: amount,
        highestBidderId: myTeam.id,
        timerEndsAt: Date.now() + prev.config.timerSeconds * 1000,
        bidHistory: [entry, ...prev.bidHistory].slice(0, 30),
        participants: isRtm
          ? prev.participants.map((p) =>
              p.id === myTeam.id
                ? { ...p, rtmRemaining: Math.max(0, p.rtmRemaining - 1) }
                : p
            )
          : prev.participants,
      };
    });
  };

  // Pass current player (locks BID for this player & syncs to Supabase)
  const handlePass = async () => {
    if (!room || !myTeam) return;
    if (room.highestBidderId === myTeam.id) return;
    if (room.passedTeamIds.includes(myTeam.id)) return;

    if (soundOnRef.current) playPassSound();
    const updatedPassed = [...room.passedTeamIds, myTeam.id];

    setRoom((prev) => {
      if (!prev || prev.passedTeamIds.includes(myTeam.id)) return prev;
      return { ...prev, passedTeamIds: [...prev.passedTeamIds, myTeam.id] };
    });

    if (room.mode === 'MULTIPLAYER') {
      const sb = getSupabaseClient();
      if (!sb) return;
      await sb
        .from('auction_rooms')
        .update({ passed_team_ids: updatedPassed })
        .eq('code', room.code);
    }
  };

  // Send emoji reaction
  const handleSendReaction = async (emoji: string) => {
    pushReaction(emoji);
    if (room?.mode === 'MULTIPLAYER') {
      const sb = getSupabaseClient();
      if (!sb) return;
      await sb.channel(`room:${room.code}`).send({
        type: 'broadcast',
        event: 'reaction',
        payload: { emoji },
      });
    }
  };

  // End Auction early (synced to Supabase so ALL participants see Final Reveal!)
  const endAuctionNow = async () => {
    if (!room) return;
    setSoldBanner(null);
    setRoom({ ...room, phase: 'FINISHED', timerEndsAt: null });
    setActiveTab('results');
    setLockedToast(false);
    if (soundOnRef.current) playFanfareSound();

    if (room.mode === 'MULTIPLAYER') {
      const sb = getSupabaseClient();
      if (!sb) return;
      await sb
        .from('auction_rooms')
        .update({ phase: 'FINISHED', timer_ends_at: null })
        .eq('code', room.code);
    }
  };

  const tryOpenResults = () => {
    if (room?.phase !== 'FINISHED') {
      setLockedToast(true);
      setLockShake(false);
      setTimeout(() => setLockShake(true), 10);
      return;
    }
    setActiveTab('results');
  };

  const handleCopyRoomCode = () => {
    if (!room) return;
    const url = typeof window !== 'undefined' ? `${window.location.origin}?room=${room.code}` : room.code;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const evaluation = useMemo(() => {
    if (!room || room.phase !== 'FINISHED') return null;
    return evaluateAuction(room.participants, room.config);
  }, [room]);

  // Pre-fill room code from URL query param (?room=XXXXXX) & auto-rejoin saved session
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get('room')?.toUpperCase() ?? null;
    if (urlCode) setJoinCode(urlCode);

    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedSession;
      if (!saved?.roomCode || !saved?.myTeamId) return;
      if (saved.displayName) setDisplayName(saved.displayName);
      if (saved.franchiseId) setSelectedFranchise(saved.franchiseId);

      // If user opened a different room invite link, let them join that instead
      if (urlCode && urlCode !== saved.roomCode) return;

      const sb = getSupabaseClient();
      if (!sb) return;

      setRestoringSession(true);
      (async () => {
        try {
          const { data: partRow } = await sb
            .from('room_participants')
            .select('id, room_code, franchise_id')
            .eq('id', saved.myTeamId)
            .eq('room_code', saved.roomCode)
            .single();
          if (!partRow) {
            clearSession();
            return;
          }
          const { data: roomRow } = await sb
            .from('auction_rooms')
            .select('phase')
            .eq('code', saved.roomCode)
            .single();
          if (!roomRow) {
            clearSession();
            return;
          }
          setMyTeamId(saved.myTeamId);
          setSelectedFranchise(partRow.franchise_id);
          await fetchSupabaseRoom(saved.roomCode);
          setActiveTab(
            roomRow.phase === 'AUCTION'
              ? 'auction'
              : roomRow.phase === 'FINISHED'
                ? 'results'
                : 'lobby'
          );
        } catch {
          clearSession();
        } finally {
          setRestoringSession(false);
        }
      })();
    } catch {
      clearSession();
    }
  }, [clearSession, fetchSupabaseRoom]);

  const timerDurationMs = (room?.config.timerSeconds ?? 10) * 1000;
  const timerRatio = Math.max(0, Math.min(1, timeLeftMs / timerDurationMs));
  const timerSecDisplay = Math.ceil(timeLeftMs / 1000);
  const timerColor =
    timerSecDisplay <= 3 ? '#e11d48' : timerSecDisplay <= 5 ? '#f59e0b' : '#059669';

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="topbar">
        <button
          className="brand"
          onClick={() => {
            if (!room) return;
            if (confirm('Leave this auction room and return home?')) {
              clearSession();
              setRoom(null);
              setSoldBanner(null);
            }
          }}
        >
          <div className="crest">
            <svg viewBox="0 0 40 40" width="28" height="28" fill="none">
              <path d="M12 29L24 17" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
              <rect
                x="20"
                y="9"
                width="12"
                height="6.5"
                rx="2"
                transform="rotate(45 20 9)"
                fill="#fde047"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <circle cx="13" cy="14" r="5" fill="#ffffff" />
              <path d="M9.5 11.5C11.5 13 13.5 15 15.5 17" stroke="#e11d48" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M8 31H21" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <h1>T20 Auction Arena</h1>
            <p>135 Players · Guardrail Rules · Hidden Scoreboard</p>
          </div>
        </button>

        <div className="meta-pills">
          <button
            type="button"
            className="btn-chip"
            onClick={() => setSoundOn((prev) => !prev)}
            title={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
          >
            {soundOn ? '🔊 SFX On' : '🔇 SFX Off'}
          </button>
          {room ? (
            <>
              <span className="pill">
                Room <strong className="mono">{room.code}</strong>
              </span>
              <span className={`pill ${room.phase === 'AUCTION' ? 'pill-live' : ''}`}>
                {room.phase === 'LOBBY'
                  ? 'Lobby'
                  : room.phase === 'AUCTION'
                    ? 'Live Auction'
                    : 'Finished'}
              </span>
            </>
          ) : (
            <span className={`pill ${isSupabaseConfigured ? 'pill-live' : 'pill-demo'}`}>
              {isSupabaseConfigured ? 'Supabase Live' : 'Ready (Demo + Supabase)'}
            </span>
          )}
        </div>
      </header>

      {restoringSession && !room && (
        <div className="toast pop-in">
          <span>Rejoining your previous auction room…</span>
        </div>
      )}

      {/* ==================== LANDING PAGE ==================== */}
      {!room && (
        <main className="stack" style={{ gap: 16 }}>
          <section className="landing-hero">
            <h2>
              Build the ultimate T20 squad — without anyone ruining the auction.
            </h2>
            <p>
              Real-time multiplayer IPL-style auctions with smart bid increments, dynamic purse
              reserves, Marquee caps, role slot protection, and a hidden 100-point scorecard
              revealed only after the final hammer drops.
            </p>
            <div className="feature-strip">
              <div className="feature-item">🛡️ Dynamic Max Bid Guardrail</div>
              <div className="feature-item">🏏 135 Players · 6 Auction Sets</div>
              <div className="feature-item">🎆 Live SOLD! Animations</div>
              <div className="feature-item">🔒 Hidden Score &amp; Awards</div>
            </div>
          </section>

          {errorMsg && (
            <div className="toast pop-in">
              <span>⚠ {errorMsg}</span>
            </div>
          )}

          <div className="grid-landing">
            {/* Create / Solo */}
            <div className="card stack">
              <h2 className="section-title">Start a New Auction Room</h2>
              <div>
                <label className="label" htmlFor="displayName">Your Display Name</label>
                <input
                  id="displayName"
                  className="input"
                  placeholder="e.g. Ilyas"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div>
                <span className="label">Pick Your Franchise</span>
                <div className="team-grid">
                  {FRANCHISES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`team-btn ${selectedFranchise === f.id ? 'selected' : ''}`}
                      style={selectedFranchise === f.id ? { background: f.gradient } : undefined}
                      onClick={() => setSelectedFranchise(f.id)}
                    >
                      {f.id}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button
                  id="createRoomBtn"
                  onClick={createMultiplayerRoom}
                  disabled={busy}
                  className="btn btn-bid"
                  style={{ flex: 1 }}
                >
                  {isSupabaseConfigured ? 'Create Online Room →' : 'Create Room (Solo + Bots) →'}
                </button>
                {isSupabaseConfigured && (
                  <button
                    onClick={startDemoRoom}
                    disabled={busy}
                    className="btn btn-pass"
                  >
                    Practice vs Bots
                  </button>
                )}
              </div>
            </div>

            {/* Join Existing Room */}
            <div className="card stack" style={{ justifyContent: 'space-between' }}>
              <div className="stack">
                <h2 className="section-title">Join a Friend’s Room</h2>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-soft)' }}>
                  Enter the 6-letter room code shared by the host to jump straight into their lobby.
                </p>
                <div>
                  <label className="label" htmlFor="joinCode">Room Code</label>
                  <input
                    id="joinCode"
                    className="input mono"
                    placeholder="e.g. IPL84K"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    maxLength={8}
                    style={{ textTransform: 'uppercase', letterSpacing: '0.12em', fontWeight: 800 }}
                  />
                </div>
              </div>
              <div className="stack" style={{ gap: 8 }}>
                <button
                  id="joinRoomBtn"
                  onClick={joinMultiplayerRoom}
                  disabled={busy}
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                >
                  Join Room
                </button>
                {!isSupabaseConfigured && (
                  <p style={{ margin: 0, fontSize: 11.5, color: 'var(--ink-muted)' }}>
                    Online rooms activate automatically when you add{' '}
                    <code className="mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                    <code className="mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> on Vercel.
                  </p>
                )}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ==================== ACTIVE ROOM ==================== */}
      {room && myTeam && (
        <>
          <nav className="tabs" role="tablist" aria-label="Auction views">
            <button
              onClick={() => setActiveTab('lobby')}
              className={`tab-btn ${activeTab === 'lobby' ? 'active' : ''}`}
            >
              1. Lobby &amp; Rules
            </button>
            <button
              onClick={() => setActiveTab('auction')}
              className={`tab-btn ${activeTab === 'auction' ? 'active' : ''}`}
            >
              2. Live Auction
            </button>
            <button
              onClick={() => setActiveTab('squad')}
              className={`tab-btn ${activeTab === 'squad' ? 'active' : ''}`}
            >
              3. My Squad ({myTeam.boughtPlayers.length}/{room.config.squadSize})
            </button>
            <button
              onClick={tryOpenResults}
              className={`tab-btn ${activeTab === 'results' ? 'active' : ''} ${
                room.phase !== 'FINISHED' ? 'locked' : ''
              } ${lockShake ? 'lock-shake' : ''}`}
            >
              {room.phase === 'FINISHED' ? '🏆 4. Final Reveal' : '🔒 4. Final Reveal'}
            </button>
          </nav>

          {lockedToast && room.phase !== 'FINISHED' && (
            <div className="toast pop-in">
              <span>
                <strong>🔒 Scoreboard hidden:</strong> Rankings stay locked until the final player
                is hammered so nobody games the formula.
              </span>
              <button onClick={() => setLockedToast(false)} className="btn-chip">
                Dismiss
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="toast pop-in">
              <span>⚠ {errorMsg}</span>
            </div>
          )}

          {/* ---------- TAB 1: LOBBY & RULES ---------- */}
          {activeTab === 'lobby' && (
            <div className="grid-lobby">
              <div className="stack">
                <div className="card">
                  <div className="rule-row" style={{ marginBottom: 10 }}>
                    <h2 className="section-title" style={{ margin: 0 }}>Invite Friends</h2>
                    <span style={{ fontSize: 12, color: 'var(--emerald)', fontWeight: 700 }}>
                      {room.participants.length} / 10 teams
                    </span>
                  </div>
                  <div className="code-box" style={{ marginBottom: 10 }}>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--blue)', fontWeight: 700 }}>
                        ROOM CODE
                      </div>
                      <div className="code-val mono">{room.code}</div>
                    </div>
                    <button onClick={handleCopyRoomCode} className="btn btn-primary">
                      {copied ? 'Copied!' : 'Copy Link'}
                    </button>
                  </div>
                  {room.participants.map((p) => (
                    <div key={p.id} className="roster-row">
                      <span>
                        <strong>{p.displayName}</strong>{' '}
                        {p.isHost && <span style={{ color: 'var(--ink-muted)', fontSize: 12 }}>(Host)</span>}
                      </span>
                      <span
                        className="badge mono"
                        style={{
                          background: FRANCHISE_MAP[p.franchiseId]?.gradient,
                          color: '#fff',
                          border: 'none',
                        }}
                      >
                        {p.franchiseId}
                      </span>
                    </div>
                  ))}
                </div>

                {room.phase === 'LOBBY' && (
                  <div className="card">
                    <h2 className="section-title">Switch Your Franchise</h2>
                    <div className="team-grid">
                      {FRANCHISES.map((f) => {
                        const taken = room.participants.some(
                          (p) => p.id !== myTeam.id && p.franchiseId === f.id
                        );
                        const isMine = myTeam.franchiseId === f.id;
                        return (
                          <button
                            key={f.id}
                            disabled={taken}
                            onClick={() => changeMyFranchise(f.id)}
                            className={`team-btn ${isMine ? 'selected' : ''}`}
                            style={isMine ? { background: f.gradient } : undefined}
                          >
                            {f.id}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="card stack">
                <div className="rule-row" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <h2 className="section-title" style={{ margin: 0 }}>
                      Auction Rules &amp; Guardrails
                    </h2>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--ink-soft)' }}>
                      {PLAYERS.length} players across 6 sets · Scores hidden until end
                    </p>
                  </div>
                  {myTeam.isHost && room.phase === 'LOBBY' && (
                    <div className="btn-group">
                      {(Object.keys(RULE_PRESETS) as Array<keyof typeof RULE_PRESETS>).map((key) => (
                        <button
                          key={key}
                          onClick={() => updateRoomConfig(RULE_PRESETS[key].config)}
                          className="btn-chip"
                        >
                          {RULE_PRESETS[key].label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rules-grid">
                  <div className="rule-tile">
                    <div className="rule-row">
                      <span>Starting Purse</span>
                      <strong className="tabular">₹{room.config.startingPurse} Cr</strong>
                    </div>
                    {myTeam.isHost && room.phase === 'LOBBY' && (
                      <input
                        type="range"
                        min={80}
                        max={150}
                        step={10}
                        value={room.config.startingPurse}
                        onChange={(e) =>
                          updateRoomConfig({ startingPurse: Number(e.target.value) })
                        }
                      />
                    )}
                  </div>

                  <div className="rule-tile">
                    <div className="rule-row">
                      <span>Countdown Timer</span>
                      <strong className="tabular">{room.config.timerSeconds} sec</strong>
                    </div>
                    {myTeam.isHost && room.phase === 'LOBBY' && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        {([5, 8, 10] as const).map((sec) => (
                          <button
                            key={sec}
                            onClick={() => updateRoomConfig({ timerSeconds: sec })}
                            className={`btn-chip ${
                              room.config.timerSeconds === sec ? 'active' : ''
                            }`}
                            style={{ flex: 1 }}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rule-tile">
                    <div className="rule-row">
                      <strong>Squad Size</strong>
                      <span className="mono" style={{ fontSize: 15, fontWeight: 900 }}>
                        {room.config.minSquadSize ?? room.config.squadSize}–{room.config.squadSize}
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      Min {room.config.minSquadSize ?? room.config.squadSize} required · Max {room.config.squadSize}
                    </span>
                  </div>

                  <div className="rule-tile">
                    <div className="rule-row">
                      <strong>Max Marquee</strong>
                      <span className="mono" style={{ fontSize: 15, fontWeight: 900 }}>
                        {room.config.maxMarquee}
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      Hard-locks bid button at limit
                    </span>
                  </div>

                  <div className="rule-tile">
                    <div className="rule-row">
                      <strong>Max Overseas</strong>
                      <span className="mono" style={{ fontSize: 15, fontWeight: 900 }}>
                        {room.config.maxOverseas}
                      </span>
                    </div>
                    {myTeam.isHost && room.phase === 'LOBBY' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[6, 7].map((n) => (
                          <button
                            key={n}
                            onClick={() => updateRoomConfig({ maxOverseas: n })}
                            className={`btn-chip ${
                              room.config.maxOverseas === n ? 'active' : ''
                            }`}
                            style={{ flex: 1 }}
                          >
                            Max {n}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        Max {room.config.maxOverseas} overseas per squad
                      </span>
                    )}
                  </div>

                  <div className="rule-tile">
                    <div className="rule-row">
                      <strong>Per-Player Cap</strong>
                      <span className="mono val-gold" style={{ fontSize: 15, fontWeight: 900 }}>
                        {room.config.perPlayerCap > 0 ? `₹${room.config.perPlayerCap} Cr` : 'Off'}
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      Stops ₹60 Cr purse dumps
                    </span>
                  </div>
                </div>

                <div className="rule-tile">
                  <strong>Mandatory Role Minimums (Checked at Final Reveal)</strong>
                  <div className="role-min-grid">
                    <div className="role-box">
                      <span>BAT</span>
                      <span>≥ {room.config.minBat}</span>
                    </div>
                    <div className="role-box">
                      <span>BOWL</span>
                      <span>≥ {room.config.minBowl}</span>
                    </div>
                    <div className="role-box">
                      <span>AR</span>
                      <span>≥ {room.config.minAr}</span>
                    </div>
                    <div className="role-box">
                      <span>WK</span>
                      <span>≥ {room.config.minWk}</span>
                    </div>
                  </div>
                </div>

                {myTeam.isHost && room.phase === 'LOBBY' ? (
                  <button onClick={startAuction} className="btn btn-bid" style={{ width: '100%' }}>
                    Start Live Auction →
                  </button>
                ) : (
                  <button
                    onClick={() => setActiveTab('auction')}
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                  >
                    {room.phase === 'LOBBY'
                      ? 'Waiting for host to start…'
                      : 'Go to Live Auction →'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ---------- TAB 2: LIVE AUCTION ---------- */}
          {activeTab === 'auction' && (
            <div className="stack">
              {room.phase !== 'AUCTION' || !currentPlayer ? (
                <div className="card" style={{ textAlign: 'center', padding: 36 }}>
                  <h2 className="section-title" style={{ justifyContent: 'center' }}>
                    {room.phase === 'LOBBY' ? 'Auction hasn’t started yet' : 'Auction Complete!'}
                  </h2>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-soft)' }}>
                    {room.phase === 'LOBBY'
                      ? 'Head back to Lobby & Rules to configure and start the auction.'
                      : 'All players have been hammered. Open Final Reveal to see who built the best team!'}
                  </p>
                  <button
                    onClick={() =>
                      setActiveTab(room.phase === 'FINISHED' ? 'results' : 'lobby')
                    }
                    className="btn btn-primary"
                  >
                    {room.phase === 'FINISHED' ? 'View Final Reveal 🏆' : 'Back to Lobby'}
                  </button>
                </div>
              ) : (
                <>
                  {/* Top Mini Status Strip */}
                  <div className="status-strip">
                    <div className="stat-tile">
                      <div className="lbl">
                        {room.inUnsoldRound ? 'Accelerated Round' : currentPlayer.setLabel}
                      </div>
                      <div className="val val-blue tabular">
                        #{room.currentIndex + 1} /{' '}
                        {(room.inUnsoldRound ? room.unsoldQueue : room.queue).length}
                      </div>
                    </div>
                    <div className="stat-tile">
                      <div className="lbl">Your Purse</div>
                      <div className="val val-green tabular">
                        ₹{myTeam.purseRemaining.toFixed(1)} Cr
                      </div>
                    </div>
                    <div className="stat-tile">
                      <div className="lbl">Max Safe Bid</div>
                      <div className="val val-gold tabular">
                        ₹{getMaxAllowedBid(myTeam, room.config).toFixed(1)} Cr
                      </div>
                    </div>
                    <div className="stat-tile">
                      <div className="lbl">Squad · Marquee · OS · RTM</div>
                      <div className="val tabular">
                        {myTeam.boughtPlayers.length}/{room.config.squadSize} · M:
                        {getTeamMarqueeCount(myTeam)}/{room.config.maxMarquee} · OS:
                        {getTeamOverseasCount(myTeam)}/{room.config.maxOverseas} · RTM:
                        {myTeam.rtmRemaining}
                      </div>
                    </div>
                  </div>

                  <div className="grid-auction">
                    {/* Main Stage */}
                    <div className="card stage">
                      {soldBanner && (
                        <SoldOverlay
                          player={soldBanner.player}
                          winnerLabel={soldBanner.winnerLabel}
                          pricePaid={soldBanner.pricePaid}
                          via={soldBanner.via}
                          isHost={myTeam.isHost}
                          onContinue={() => setSoldBanner(null)}
                        />
                      )}

                      <div className="reaction-layer">
                        {reactions.map((r) => (
                          <span key={r.id} className="reaction-float">
                            {r.emoji}
                          </span>
                        ))}
                      </div>

                      {/* Player Head + Timer Ring */}
                      <div className="hero-row">
                        <div className="player-head">
                          <PlayerAvatarCard player={currentPlayer} />
                          <div>
                            <div className="badges">
                              <span
                                className={`badge ${
                                  currentPlayer.tier === 'MARQUEE' ? 'badge-marquee' : 'badge-tier'
                                }`}
                              >
                                {currentPlayer.tier}
                              </span>
                              <span className="badge badge-tier">{currentPlayer.role}</span>
                              <span className="badge">
                                {currentPlayer.country}
                                {currentPlayer.isOverseas ? ' (OS)' : ''}
                              </span>
                            </div>
                            <h2 className="player-name">{currentPlayer.name}</h2>
                            <p className="player-meta">
                              {currentPlayer.subRole} · Base ₹
                              {(room.inUnsoldRound
                                ? roundCr(Math.max(0.5, currentPlayer.basePrice * 0.5))
                                : currentPlayer.basePrice
                              ).toFixed(1)}{' '}
                              Cr
                            </p>
                            <p
                              style={{
                                margin: '4px 0 0',
                                fontSize: 11.5,
                                color: 'var(--ink-muted)',
                                fontStyle: 'italic',
                              }}
                            >
                              No market-value hint shown — bid on instinct!
                            </p>
                          </div>
                        </div>

                        <div className="timer-box">
                          <svg viewBox="0 0 64 64" width="68" height="68">
                            <circle
                              cx="32"
                              cy="32"
                              r="27"
                              fill="none"
                              stroke="#e2e8f0"
                              strokeWidth="6"
                            />
                            <circle
                              className="ring-progress"
                              cx="32"
                              cy="32"
                              r="27"
                              fill="none"
                              stroke={timerColor}
                              strokeWidth="6"
                              strokeDasharray="169.65"
                              strokeDashoffset={169.65 * (1 - timerRatio)}
                              strokeLinecap="round"
                            />
                          </svg>
                          <div className="timer-label">
                            <span className="sec tabular">{timerSecDisplay}</span>
                            <span className="unit">sec</span>
                          </div>
                        </div>
                      </div>

                      {/* Career Stats */}
                      <div className="stats-grid">
                        {formatStats(currentPlayer).map((s) => (
                          <div key={s.label} className="stat-cell">
                            <div className="k">{s.label}</div>
                            <div className="v tabular">{s.value}</div>
                          </div>
                        ))}
                      </div>

                      {fairFloorInfo.adjusted && fairFloorInfo.reason && (
                        <div className="lock-banner">⚖ {fairFloorInfo.reason}</div>
                      )}

                      {/* Current Bid Banner */}
                      <div className="bid-banner">
                        <div>
                          <div className="lbl">
                            {highestBidder ? 'Current Highest Bid' : 'Opening Base Price'}
                          </div>
                          <div className="amt tabular">₹{room.currentBid.toFixed(1)} Cr</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="lbl" style={{ marginBottom: 4 }}>
                            Leading Team
                          </div>
                          <span className="leader-chip">
                            {highestBidder
                              ? `${highestBidder.franchiseId} (${highestBidder.displayName})`
                              : 'No Bids Yet'}
                          </span>
                        </div>
                      </div>

                      {/* Smart Increment & Guardrail Hint */}
                      <div className="helper-row">
                        <span>
                          Smart increment:{' '}
                          <strong style={{ color: 'var(--ink)' }}>
                            {highestBidder
                              ? `+₹${getSmartIncrement(
                                  room.currentBid,
                                  room.config.smartIncrements
                                ).toFixed(1)} Cr`
                              : 'Opening bid'}
                          </strong>
                        </span>
                        <span
                          style={{
                            fontWeight: 700,
                            color: bidCheck.allowed ? 'var(--emerald)' : 'var(--gold)',
                          }}
                        >
                          {bidCheck.allowed
                            ? `Eligible (max ₹${bidCheck.maxAllowedBid.toFixed(1)} Cr)`
                            : bidCheck.code === 'ALREADY_LEADING'
                              ? 'You hold the highest bid'
                              : 'Guardrail Active'}
                        </span>
                      </div>

                      {!bidCheck.allowed && bidCheck.code !== 'ALREADY_LEADING' && bidCheck.reason && (
                        <div className="lock-banner">⚠ {bidCheck.reason}</div>
                      )}

                      {/* Primary Bid Controls */}
                      <div className="cta-row">
                        <button
                          id="placeBidBtn"
                          onClick={() => handleBid(false)}
                          disabled={!bidCheck.allowed}
                          className="btn btn-bid"
                        >
                          {bidCheck.allowed
                            ? `BID ₹${nextBidAmount.toFixed(1)} Cr`
                            : bidCheck.code === 'ALREADY_LEADING'
                              ? 'LEADING ✓'
                              : 'LOCKED'}
                        </button>
                        <button onClick={handlePass} className="btn btn-pass">
                          {room.passedTeamIds.includes(myTeam.id) ? 'PASSED' : 'PASS / SKIP'}
                        </button>
                      </div>

                      {rtmAvailable && (
                        <button
                          onClick={() => handleBid(true)}
                          className="btn btn-emerald"
                          style={{ width: '100%' }}
                        >
                          ⚡ Use RTM Card (Match ₹{room.currentBid.toFixed(1)} Cr ·{' '}
                          {myTeam.rtmRemaining} left)
                        </button>
                      )}

                      {/* Controls + Reactions */}
                      <div className="controls-bar">
                        <div className="btn-group">
                          {myTeam.isHost && (
                            <button
                              onClick={() => finalizePlayer(true)}
                              className="btn-chip btn-gold"
                            >
                              🔨 Hammer Now
                            </button>
                          )}
                          {myTeam.isHost && (
                            <button onClick={endAuctionNow} className="btn-chip">
                              End &amp; Reveal Scores
                            </button>
                          )}
                        </div>
                        <div className="btn-group">
                          {['🔥', '💸', '🏏', '👑'].map((emoji) => (
                            <button
                              key={emoji}
                              onClick={() => handleSendReaction(emoji)}
                              className="btn-chip"
                              style={{ fontSize: 15 }}
                              aria-label={`Send ${emoji} reaction`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Bid Log */}
                      <div>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: 'var(--ink-muted)',
                            marginBottom: 6,
                          }}
                        >
                          Live Bid Log
                        </div>
                        <div className="feed-list">
                          {room.bidHistory.length === 0 ? (
                            <div className="feed-item" style={{ color: 'var(--ink-muted)' }}>
                              Waiting for the opening bid on {currentPlayer.name}…
                            </div>
                          ) : (
                            room.bidHistory.slice(0, 8).map((entry) => (
                              <div key={entry.id} className="feed-item pop-in">
                                <span>
                                  <strong>{entry.teamFranchise}</strong> ({entry.bidderName}){' '}
                                  {entry.isRtm ? 'used RTM at' : 'bid'}{' '}
                                  <strong>₹{entry.amount.toFixed(1)} Cr</strong>
                                </span>
                                <span className="mono" style={{ color: 'var(--ink-muted)' }}>
                                  {PLAYER_MAP[entry.playerId]?.initials ?? ''}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Sidebar: Opponents */}
                    <aside className="stack">
                      <div className="card">
                        <h3 className="section-title">All Teams Live Purse</h3>
                        <div className="stack" style={{ gap: 8 }}>
                          {room.participants.map((p) => {
                            const missing = getMissingRoleCounts(p, room.config);
                            const mCount = getTeamMarqueeCount(p);
                            const osCount = getTeamOverseasCount(p);
                            const needsLabel = (['BAT', 'BOWL', 'AR', 'WK'] as const)
                              .filter((r) => missing[r] > 0)
                              .map((r) => `${missing[r]} ${r}`)
                              .slice(0, 2)
                              .join(', ');
                            return (
                              <div key={p.id} className="opp-card">
                                <div className="opp-top">
                                  <span>
                                    {p.franchiseId} · {p.displayName}
                                    {p.id === myTeam.id ? ' (You)' : ''}
                                  </span>
                                  <span
                                    className={`tabular ${
                                      p.purseRemaining < 20 ? 'val-red' : 'val-green'
                                    }`}
                                  >
                                    ₹{p.purseRemaining.toFixed(1)} Cr
                                  </span>
                                </div>
                                <div className="opp-sub">
                                  <span>
                                    {p.boughtPlayers.length}/{room.config.squadSize} · M:{mCount}/
                                    {room.config.maxMarquee} · OS:{osCount}/
                                    {room.config.maxOverseas}
                                  </span>
                                  <span>{needsLabel ? `Needs: ${needsLabel}` : 'Roles OK ✓'}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="card" style={{ fontSize: 12.5 }}>
                        <h3 className="section-title">🔒 Scoreboard Hidden</h3>
                        <p style={{ margin: 0, color: 'var(--ink-soft)' }}>
                          Ratings, market values, steals, and leaderboard stay hidden until the
                          auction concludes.
                        </p>
                      </div>
                    </aside>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ---------- TAB 3: MY SQUAD ---------- */}
          {activeTab === 'squad' && (
            <div className="stack">
              <div className="grid-squad">
                <div className="card">
                  <h2 className="section-title">Live Rule Compliance</h2>
                  <div className="prog-wrap">
                    <div className="top">
                      <span>Purse Remaining</span>
                      <span className="tabular">
                        ₹{myTeam.purseRemaining.toFixed(1)} / ₹{room.config.startingPurse} Cr
                      </span>
                    </div>
                    <div className="prog-track">
                      <div
                        className="prog-fill"
                        style={{
                          width: `${Math.min(
                            100,
                            (myTeam.purseRemaining / room.config.startingPurse) * 100
                          )}%`,
                          background: 'var(--emerald)',
                        }}
                      />
                    </div>
                  </div>
                  <div className="prog-wrap">
                    <div className="top">
                      <span>Squad Slots Filled</span>
                      <span className="tabular">
                        {myTeam.boughtPlayers.length} / {room.config.squadSize}
                      </span>
                    </div>
                    <div className="prog-track">
                      <div
                        className="prog-fill"
                        style={{
                          width: `${Math.min(
                            100,
                            (myTeam.boughtPlayers.length / room.config.squadSize) * 100
                          )}%`,
                          background: 'var(--blue)',
                        }}
                      />
                    </div>
                  </div>
                  <div className="prog-wrap">
                    <div className="top">
                      <span>Marquee Cap</span>
                      <span className="tabular">
                        {getTeamMarqueeCount(myTeam)} / {room.config.maxMarquee} max
                      </span>
                    </div>
                    <div className="prog-track">
                      <div
                        className="prog-fill"
                        style={{
                          width: `${Math.min(
                            100,
                            (getTeamMarqueeCount(myTeam) / room.config.maxMarquee) * 100
                          )}%`,
                          background: 'var(--gold-bright)',
                        }}
                      />
                    </div>
                  </div>
                  <div className="prog-wrap" style={{ marginBottom: 0 }}>
                    <div className="top">
                      <span>Overseas Limit</span>
                      <span className="tabular">
                        {getTeamOverseasCount(myTeam)} / {room.config.maxOverseas} max
                      </span>
                    </div>
                    <div className="prog-track">
                      <div
                        className="prog-fill"
                        style={{
                          width: `${Math.min(
                            100,
                            (getTeamOverseasCount(myTeam) / room.config.maxOverseas) * 100
                          )}%`,
                          background: 'var(--crimson)',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="card">
                  <h2 className="section-title">Mandatory Role Checklist</h2>
                  {(() => {
                    const rc = getTeamRoleCounts(myTeam);
                    const items: Array<{ role: 'BAT' | 'BOWL' | 'AR' | 'WK'; min: number }> = [
                      { role: 'BAT', min: room.config.minBat },
                      { role: 'BOWL', min: room.config.minBowl },
                      { role: 'AR', min: room.config.minAr },
                      { role: 'WK', min: room.config.minWk },
                    ];
                    return (
                      <div className="rules-grid">
                        {items.map((it) => {
                          const need = Math.max(0, it.min - rc[it.role]);
                          return (
                            <div key={it.role} className="rule-tile">
                              <div className="rule-row">
                                <strong>{it.role}</strong>
                                <span className={need === 0 ? 'val-green' : 'val-gold'}>
                                  <strong>
                                    {rc[it.role]} / {it.min} min
                                  </strong>
                                </span>
                              </div>
                              <span style={{ color: 'var(--ink-soft)' }}>
                                {need === 0 ? 'Requirement met ✓' : `Need ${need} more`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>

              <div className="card">
                <h2 className="section-title">
                  Players Bought ({myTeam.boughtPlayers.length})
                  {room.phase !== 'FINISHED' && ' — Ratings Hidden Until End'}
                </h2>
                {myTeam.boughtPlayers.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
                    No players bought yet. Win a bid in the Live Auction tab!
                  </p>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Player</th>
                          <th>Role / Tier</th>
                          <th>Country</th>
                          <th style={{ textAlign: 'right' }}>Paid</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myTeam.boughtPlayers.map((bp) => {
                          const p = PLAYER_MAP[bp.playerId];
                          if (!p) return null;
                          return (
                            <tr key={bp.playerId}>
                              <td>
                                <strong>{p.name}</strong>
                              </td>
                              <td>
                                {p.role} · {p.tier}
                              </td>
                              <td>
                                {p.flag} {p.country}
                              </td>
                              <td style={{ textAlign: 'right', fontWeight: 800 }} className="tabular">
                                ₹{bp.pricePaid.toFixed(1)} Cr
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------- TAB 4: FINAL REVEAL ---------- */}
          {activeTab === 'results' && room.phase === 'FINISHED' && evaluation && (
            <div className="stack">
              {evaluation.leaderboard[0] && (
                <div className="reveal-hero">
                  <div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        opacity: 0.9,
                      }}
                    >
                      Final Reveal · Auction Complete
                    </div>
                    <h2 style={{ margin: '4px 0', fontSize: 25, fontWeight: 900 }}>
                      🏆 Winner: {evaluation.leaderboard[0].franchiseId} (
                      {evaluation.leaderboard[0].displayName}) —{' '}
                      {evaluation.leaderboard[0].finalScore} / 100
                    </h2>
                    <p style={{ margin: 0, fontSize: 13, opacity: 0.92 }}>
                      {evaluation.leaderboard[0].isValid
                        ? 'All mandatory squad rules met + top overall balance!'
                        : 'Highest score (with rule-violation penalties applied).'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      clearSession();
                      setRoom(null);
                      setSoldBanner(null);
                    }}
                    className="btn"
                    style={{
                      background: '#ffffff',
                      color: 'var(--blue-deep)',
                      padding: '10px 16px',
                      fontSize: 13,
                    }}
                  >
                    New Auction
                  </button>
                </div>
              )}

              <div className="grid-awards">
                {evaluation.awards.map((a) => (
                  <div key={a.key} className="award-card">
                    <div className="k">
                      {a.emoji} {a.title}
                    </div>
                    <div className="t">{a.headline}</div>
                    <div className="s">{a.subtitle}</div>
                  </div>
                ))}
              </div>

              <div className="card">
                <h3 className="section-title">Team Evaluation Breakdown (100 Points)</h3>
                {evaluation.leaderboard.map((ev, idx) => (
                  <div key={ev.teamId} className="score-row">
                    <div className="rule-row">
                      <strong>
                        #{idx + 1} {ev.franchiseId} ({ev.displayName}){' '}
                        <span
                          className={ev.isValid ? 'val-green' : 'val-red'}
                          style={{ fontSize: 12, marginLeft: 6 }}
                        >
                          {ev.isValid ? '✓ Valid Squad' : `✕ Invalid (-${ev.penalty} pen)`}
                        </span>
                      </strong>
                      <strong className="tabular">{ev.finalScore} pts</strong>
                    </div>
                    <div className="score-breakdown">
                      <div>
                        XI: <strong>{ev.xiStrength}/45</strong>
                      </div>
                      <div>
                        Depth: <strong>{ev.depthScore}/15</strong>
                      </div>
                      <div>
                        Balance: <strong>{ev.balanceScore}/15</strong>
                      </div>
                      <div>
                        Steals: <strong>{ev.valueScore}/15</strong>
                      </div>
                      <div>
                        Chem: <strong>{ev.chemistryScore}/10</strong>
                      </div>
                    </div>
                    {!ev.isValid && ev.violations.length > 0 && (
                      <div
                        style={{
                          fontSize: 12,
                          color: 'var(--crimson)',
                          marginTop: 6,
                          fontWeight: 600,
                        }}
                      >
                        Missing: {ev.violations.join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
