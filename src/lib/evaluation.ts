import { PLAYER_MAP } from '@/data/players';
import {
  getTeamMarqueeCount,
  getTeamOverseasCount,
  getTeamRoleCounts,
  roundCr,
} from './rules';
import type {
  AuctionAward,
  Player,
  RoomConfig,
  TeamEvaluation,
  TeamParticipant,
} from './types';

function pickBestPlayingXI(players: Player[], maxOverseas: number): Player[] {
  // Prioritize balanced valid XI: 1 WK, 3 BAT, 1 AR, 3 BOWL + 3 best flex (max 4 overseas)
  const chosen: Player[] = [];
  const usedIds = new Set<string>();
  let osCount = 0;

  const canAdd = (p: Player) => {
    if (usedIds.has(p.id)) return false;
    if (p.isOverseas && osCount >= maxOverseas) return false;
    return true;
  };

  const add = (p: Player) => {
    chosen.push(p);
    usedIds.add(p.id);
    if (p.isOverseas) osCount++;
  };

  const sorted = [...players].sort((a, b) => b.rating - a.rating);
  const quotas: Array<[Player['role'], number]> = [
    ['WK', 1],
    ['BOWL', 3],
    ['AR', 1],
    ['BAT', 3],
  ];

  for (const [role, need] of quotas) {
    let added = 0;
    for (const p of sorted) {
      if (added >= need) break;
      if (p.role === role && canAdd(p)) {
        add(p);
        added++;
      }
    }
  }

  for (const p of sorted) {
    if (chosen.length >= 11) break;
    if (canAdd(p)) add(p);
  }

  return chosen;
}

/**
 * Post-auction evaluation (strictly hidden until phase === 'FINISHED').
 * Stage 1: Eligibility check (squad size, role minimums, overseas & marquee caps)
 * Stage 2: 100-point breakdown (XI 45, Depth 15, Balance 15, Value/Steals 15, Chemistry 10)
 */
export function evaluateTeam(
  team: TeamParticipant,
  config: RoomConfig
): TeamEvaluation {
  const players = team.boughtPlayers
    .map((bp) => ({ ...bp, player: PLAYER_MAP[bp.playerId] }))
    .filter((x): x is { playerId: string; pricePaid: number; acquiredVia: 'BID' | 'RTM'; player: Player } => Boolean(x.player));

  const violations: string[] = [];
  const roleCounts = getTeamRoleCounts(team);
  const marqueeCount = getTeamMarqueeCount(team);
  const osCount = getTeamOverseasCount(team);

  const minSquad = config.minSquadSize ?? config.squadSize;
  if (players.length < minSquad) {
    violations.push(`Squad incomplete (${players.length}/${minSquad} min players)`);
  }
  if (players.length > config.squadSize) {
    violations.push(`Exceeded max squad size (${players.length}/${config.squadSize})`);
  }
  if (roleCounts.BAT < config.minBat) {
    violations.push(`Only ${roleCounts.BAT} BAT (min ${config.minBat})`);
  }
  if (roleCounts.BOWL < config.minBowl) {
    violations.push(`Only ${roleCounts.BOWL} BOWL (min ${config.minBowl})`);
  }
  if (roleCounts.AR < config.minAr) {
    violations.push(`Only ${roleCounts.AR} AR (min ${config.minAr})`);
  }
  if (roleCounts.WK < config.minWk) {
    violations.push(`Only ${roleCounts.WK} WK (min ${config.minWk})`);
  }
  if (marqueeCount > config.maxMarquee) {
    violations.push(`Exceeded Marquee cap (${marqueeCount}/${config.maxMarquee})`);
  }
  if (osCount > config.maxOverseas) {
    violations.push(`Exceeded Overseas cap (${osCount}/${config.maxOverseas})`);
  }

  const isValid = violations.length === 0;
  const penalty = violations.length * 8;

  const xi = pickBestPlayingXI(
    players.map((x) => x.player),
    Math.min(4, config.maxOverseas)
  );
  const xiIds = new Set(xi.map((p) => p.id));
  const bench = players.map((x) => x.player).filter((p) => !xiIds.has(p.id));

  // 1. Playing XI Strength (/45)
  const avgXiRating = xi.length ? xi.reduce((s, p) => s + p.rating, 0) / xi.length : 0;
  const xiCompleteness = Math.min(1, xi.length / 11);
  const xiStrength = roundCr(((Math.max(0, avgXiRating - 60) / 35) * 45) * xiCompleteness);

  // 2. Squad Depth & Bench (/15)
  const avgBench = bench.length ? bench.reduce((s, p) => s + p.rating, 0) / bench.length : 0;
  const backupWkBonus = bench.some((p) => p.role === 'WK') ? 2.5 : 0;
  const backupBowlBonus = bench.some((p) => p.role === 'BOWL') ? 2.5 : 0;
  const depthBase = bench.length ? (Math.max(0, avgBench - 60) / 30) * 10 : 0;
  const depthScore = roundCr(Math.min(15, depthBase + backupWkBonus + backupBowlBonus));

  // 3. Role & Bowling Variety Balance (/15)
  const pacers = xi.filter((p) => p.bowlStyle === 'PACE').length;
  const spinners = xi.filter((p) => p.bowlStyle === 'SPIN').length;
  const allRounders = xi.filter((p) => p.role === 'AR').length;
  const batPower = xi.reduce((s, p) => s + p.batRating, 0) / Math.max(1, xi.length);
  const bowlPower = xi.reduce((s, p) => s + p.bowlRating, 0) / Math.max(1, xi.length);

  let balanceRaw = 0;
  if (pacers >= 2) balanceRaw += 4;
  else if (pacers === 1) balanceRaw += 2;
  if (spinners >= 1) balanceRaw += 3.5;
  if (allRounders >= 2) balanceRaw += 3;
  else if (allRounders === 1) balanceRaw += 1.5;
  if (batPower >= 52 && bowlPower >= 42) balanceRaw += 4.5;
  else balanceRaw += 2;
  const balanceScore = roundCr(Math.min(15, balanceRaw));

  // 4. Value for Money / Steals (/15)
  let totalValueRatio = 0;
  let bestSteal: TeamEvaluation['bestSteal'] | undefined;
  for (const entry of players) {
    const savings = roundCr(entry.player.marketValue - entry.pricePaid);
    if (savings > 0 && (!bestSteal || savings > bestSteal.savings)) {
      bestSteal = { player: entry.player, pricePaid: entry.pricePaid, savings };
    }
    const ratio = entry.player.marketValue / Math.max(0.5, entry.pricePaid);
    totalValueRatio += Math.min(2.0, ratio);
  }
  const avgRatio = players.length ? totalValueRatio / players.length : 0;
  const valueScore = roundCr(Math.min(15, Math.max(0, (avgRatio - 0.5) * 15)));

  // 5. Franchise Chemistry (/10)
  const homeCount = players.filter((x) => x.player.homeFranchise === team.franchiseId).length;
  const chemistryScore = roundCr(Math.min(10, homeCount * 2.5 + (isValid ? 2 : 0)));

  const rawScore = roundCr(
    Math.min(100, xiStrength + depthScore + balanceScore + valueScore + chemistryScore)
  );
  const finalScore = roundCr(Math.max(0, rawScore - penalty));
  const totalSpent = roundCr(players.reduce((s, x) => s + x.pricePaid, 0));
  const efficiency = totalSpent > 0 ? Math.round((finalScore / totalSpent) * 100) / 100 : 0;

  return {
    teamId: team.id,
    displayName: team.displayName,
    franchiseId: team.franchiseId,
    isValid,
    violations,
    penalty,
    xiStrength,
    depthScore,
    balanceScore,
    valueScore,
    chemistryScore,
    rawScore,
    finalScore,
    totalSpent,
    efficiency,
    bestSteal,
  };
}

export function evaluateAuction(
  participants: TeamParticipant[],
  config: RoomConfig
): { leaderboard: TeamEvaluation[]; awards: AuctionAward[] } {
  const evaluations = participants.map((t) => evaluateTeam(t, config));
  const leaderboard = [...evaluations].sort((a, b) => {
    if (a.isValid !== b.isValid) return a.isValid ? -1 : 1;
    return b.finalScore - a.finalScore;
  });

  const awards: AuctionAward[] = [];
  if (leaderboard[0]) {
    awards.push({
      key: 'champion',
      emoji: '🏆',
      title: 'Champion',
      headline: `${leaderboard[0].franchiseId} (${leaderboard[0].displayName})`,
      subtitle: `${leaderboard[0].finalScore} pts · ${leaderboard[0].isValid ? 'Valid Squad' : 'Highest Score'}`,
    });
  }

  let biggestSteal: { team: TeamEvaluation; player: Player; pricePaid: number; savings: number } | null = null;
  for (const ev of leaderboard) {
    if (ev.bestSteal && (!biggestSteal || ev.bestSteal.savings > biggestSteal.savings)) {
      biggestSteal = { team: ev, ...ev.bestSteal };
    }
  }
  if (biggestSteal) {
    awards.push({
      key: 'steal',
      emoji: '💎',
      title: 'Biggest Steal',
      headline: biggestSteal.player.name,
      subtitle: `${biggestSteal.team.franchiseId} · ₹${biggestSteal.pricePaid} Cr (val ₹${biggestSteal.player.marketValue} Cr)`,
    });
  }

  let mostExpensive: { player: Player; pricePaid: number; franchiseId: string } | null = null;
  for (const t of participants) {
    for (const bp of t.boughtPlayers) {
      const p = PLAYER_MAP[bp.playerId];
      if (p && (!mostExpensive || bp.pricePaid > mostExpensive.pricePaid)) {
        mostExpensive = { player: p, pricePaid: bp.pricePaid, franchiseId: t.franchiseId };
      }
    }
  }
  if (mostExpensive) {
    awards.push({
      key: 'bidding-war',
      emoji: '🔥',
      title: 'Bidding War King',
      headline: mostExpensive.player.name,
      subtitle: `${mostExpensive.franchiseId} · ₹${mostExpensive.pricePaid.toFixed(1)} Cr`,
    });
  }

  const smartest = [...leaderboard].filter((e) => e.totalSpent > 0).sort((a, b) => b.efficiency - a.efficiency)[0];
  if (smartest) {
    awards.push({
      key: 'smartest',
      emoji: '🧠',
      title: 'Smartest Purse',
      headline: `${smartest.franchiseId} (${smartest.displayName})`,
      subtitle: `${smartest.efficiency} pts / ₹ Cr spent`,
    });
  }

  return { leaderboard, awards };
}
