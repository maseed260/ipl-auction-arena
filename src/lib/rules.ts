import { PLAYER_MAP } from '@/data/players';
import type {
  BidEligibility,
  MissingRoles,
  Player,
  PlayerRole,
  RoomConfig,
  TeamParticipant,
} from './types';

export function roundCr(val: number): number {
  return Math.round(val * 10) / 10;
}

export function getSmartIncrement(currentBid: number, smartIncrements: boolean): number {
  if (!smartIncrements) return 0.5;
  if (currentBid < 2) return 0.2;
  if (currentBid < 10) return 0.5;
  return 1.0;
}

export function getNextBidAmount(
  currentBid: number,
  hasBidder: boolean,
  player: Player,
  config: RoomConfig
): number {
  if (!hasBidder) {
    return roundCr(Math.max(player.basePrice, currentBid));
  }
  return roundCr(currentBid + getSmartIncrement(currentBid, config.smartIncrements));
}

export function getTeamRoleCounts(team: TeamParticipant): Record<PlayerRole, number> {
  const counts: Record<PlayerRole, number> = { BAT: 0, BOWL: 0, AR: 0, WK: 0 };
  for (const bp of team.boughtPlayers) {
    const p = PLAYER_MAP[bp.playerId];
    if (p) counts[p.role]++;
  }
  return counts;
}

export function getTeamMarqueeCount(team: TeamParticipant): number {
  let count = 0;
  for (const bp of team.boughtPlayers) {
    const p = PLAYER_MAP[bp.playerId];
    if (p?.tier === 'MARQUEE') count++;
  }
  return count;
}

export function getTeamOverseasCount(team: TeamParticipant): number {
  let count = 0;
  for (const bp of team.boughtPlayers) {
    const p = PLAYER_MAP[bp.playerId];
    if (p?.isOverseas) count++;
  }
  return count;
}

export function getMissingRoleCounts(team: TeamParticipant, config: RoomConfig): MissingRoles {
  const counts = getTeamRoleCounts(team);
  const BAT = Math.max(0, config.minBat - counts.BAT);
  const BOWL = Math.max(0, config.minBowl - counts.BOWL);
  const AR = Math.max(0, config.minAr - counts.AR);
  const WK = Math.max(0, config.minWk - counts.WK);
  return {
    BAT,
    BOWL,
    AR,
    WK,
    totalNeeded: BAT + BOWL + AR + WK,
  };
}

/**
 * Dynamic max bid formula:
 * Always reserve enough purse to fill every remaining mandatory slot at minBasePrice.
 * Also applies the optional host per-player price cap.
 */
export function getMaxAllowedBid(
  team: TeamParticipant,
  config: RoomConfig
): number {
  const slotsRemaining = config.squadSize - team.boughtPlayers.length;
  if (slotsRemaining <= 0) return 0;

  const reserve = Math.max(0, slotsRemaining - 1) * config.minBasePrice;
  const purseSafeMax = Math.max(0, roundCr(team.purseRemaining - reserve));

  if (config.perPlayerCap > 0) {
    return Math.min(purseSafeMax, config.perPlayerCap);
  }
  return purseSafeMax;
}

export function checkBidEligibility(
  team: TeamParticipant,
  player: Player | undefined,
  nextBid: number,
  highestBidderId: string | null,
  config: RoomConfig
): BidEligibility {
  const maxAllowedBid = getMaxAllowedBid(team, config);

  if (!player) {
    return { allowed: false, code: 'AUCTION_IDLE', reason: 'No active player.', maxAllowedBid };
  }
  if (highestBidderId === team.id) {
    return {
      allowed: false,
      code: 'ALREADY_LEADING',
      reason: 'You are already the highest bidder.',
      maxAllowedBid,
    };
  }
  const slotsRemaining = config.squadSize - team.boughtPlayers.length;
  if (slotsRemaining <= 0) {
    return {
      allowed: false,
      code: 'SQUAD_FULL',
      reason: `Squad full (${config.squadSize}/${config.squadSize}).`,
      maxAllowedBid: 0,
    };
  }

  // Marquee cap
  if (player.tier === 'MARQUEE') {
    const marqueeCount = getTeamMarqueeCount(team);
    if (marqueeCount >= config.maxMarquee) {
      return {
        allowed: false,
        code: 'MARQUEE_CAP',
        reason: `Marquee quota full (${marqueeCount}/${config.maxMarquee} max).`,
        maxAllowedBid,
      };
    }
  }

  // Overseas cap
  if (player.isOverseas) {
    const osCount = getTeamOverseasCount(team);
    if (osCount >= config.maxOverseas) {
      return {
        allowed: false,
        code: 'OVERSEAS_CAP',
        reason: `Overseas limit reached (${osCount}/${config.maxOverseas} max).`,
        maxAllowedBid,
      };
    }
  }

  // Slot protection: if remaining slots == missing mandatory roles, only allow missing roles
  const missing = getMissingRoleCounts(team, config);
  if (slotsRemaining <= missing.totalNeeded && missing[player.role] === 0) {
    const neededLabels = (['BAT', 'BOWL', 'AR', 'WK'] as PlayerRole[])
      .filter((r) => missing[r] > 0)
      .map((r) => `${missing[r]} ${r}`)
      .join(', ');
    return {
      allowed: false,
      code: 'SLOT_PROTECT',
      reason: `Slot locked! Must fill: ${neededLabels}.`,
      maxAllowedBid,
    };
  }

  // Per-player cap
  if (config.perPlayerCap > 0 && nextBid > config.perPlayerCap) {
    return {
      allowed: false,
      code: 'PRICE_CAP',
      reason: `Per-player cap hit (max ₹${config.perPlayerCap.toFixed(1)} Cr).`,
      maxAllowedBid,
    };
  }

  // Dynamic purse reserve
  if (nextBid > maxAllowedBid) {
    return {
      allowed: false,
      code: 'INSUFFICIENT_PURSE',
      reason: `Max safe bid is ₹${maxAllowedBid.toFixed(1)} Cr (must reserve ₹${(
        Math.max(0, slotsRemaining - 1) * config.minBasePrice
      ).toFixed(1)} Cr for remaining slots).`,
      maxAllowedBid,
    };
  }

  return { allowed: true, maxAllowedBid };
}

export function canUseRtm(
  team: TeamParticipant,
  player: Player | undefined,
  currentBid: number,
  highestBidderId: string | null,
  config: RoomConfig
): boolean {
  if (!player || config.rtmPerTeam <= 0 || team.rtmRemaining <= 0) return false;
  if (highestBidderId === null || highestBidderId === team.id) return false;
  if (player.homeFranchise !== team.franchiseId) return false;
  const check = checkBidEligibility(team, player, currentBid, highestBidderId, config);
  return check.allowed;
}
