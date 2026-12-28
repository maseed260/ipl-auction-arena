export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK';
export type PlayerTier = 'MARQUEE' | 'TIER1' | 'TIER2' | 'UNCAPPED';
export type AuctionSetKey =
  | 'SET1_MARQUEE'
  | 'SET2_BATTERS'
  | 'SET3_BOWLERS'
  | 'SET4_ALLROUNDERS'
  | 'SET5_KEEPERS'
  | 'SET6_UNCAPPED';

export type BowlStyle = 'PACE' | 'SPIN' | 'NONE';

export interface PlayerStats {
  matches: number;
  runs?: number;
  wickets?: number;
  strikeRate?: number;
  average?: number;
  economy?: number;
  best?: string;
  dismissals?: number;
}

export interface Player {
  id: string;
  name: string;
  initials: string;
  jersey: number;
  country: string;
  flag: string;
  isOverseas: boolean;
  role: PlayerRole;
  subRole: string;
  bowlStyle: BowlStyle;
  tier: PlayerTier;
  set: AuctionSetKey;
  setLabel: string;
  basePrice: number; // in Cr
  /** Hidden during live bidding; revealed strictly post-auction */
  marketValue: number;
  /** Hidden during live bidding; revealed strictly post-auction */
  rating: number;
  batRating: number;
  bowlRating: number;
  homeFranchise: string;
  /** Optional photo URL (Wikimedia Commons or Supabase Storage). Falls back to stylized jersey card. */
  imageUrl?: string;
  stats: PlayerStats;
}

export interface Franchise {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  gradient: string;
}

export interface RoomConfig {
  startingPurse: number; // Cr
  timerSeconds: 5 | 8 | 10;
  minSquadSize?: number; // e.g., 18 (defaults to 18)
  squadSize: number; // max squad size, e.g., 25
  maxMarquee: number; // e.g., 2
  maxOverseas: number; // e.g., 7
  perPlayerCap: number; // e.g., 30 (0 = no cap)
  minBat: number; // e.g., 4
  minBowl: number; // e.g., 5
  minAr: number; // e.g., 2
  minWk: number; // e.g., 2
  minBasePrice: number; // e.g., 0.5
  smartIncrements: boolean;
  rtmPerTeam: number; // e.g., 1
  unsoldRound: boolean;
}

export interface BoughtPlayer {
  playerId: string;
  pricePaid: number;
  acquiredVia: 'BID' | 'RTM';
}

export interface TeamParticipant {
  id: string;
  displayName: string;
  franchiseId: string;
  isHost: boolean;
  isBot?: boolean;
  purseRemaining: number;
  rtmRemaining: number;
  boughtPlayers: BoughtPlayer[];
}

export interface BidEntry {
  id: string;
  playerId: string;
  teamId: string;
  teamFranchise: string;
  bidderName: string;
  amount: number;
  timestamp: number;
  isRtm?: boolean;
}

export interface SoldRecord {
  playerId: string;
  winnerTeamId: string | null; // null = unsold
  pricePaid: number;
  via: 'BID' | 'RTM' | 'UNSOLD';
}

export type RoomPhase = 'LOBBY' | 'AUCTION' | 'FINISHED';

export interface AuctionRoomState {
  code: string;
  phase: RoomPhase;
  mode: 'DEMO' | 'MULTIPLAYER';
  config: RoomConfig;
  participants: TeamParticipant[];
  queue: string[]; // player IDs in order
  unsoldQueue: string[]; // players queued for accelerated round
  inUnsoldRound: boolean;
  currentIndex: number;
  currentBid: number;
  highestBidderId: string | null;
  passedTeamIds: string[];
  timerEndsAt: number | null; // epoch ms
  bidHistory: BidEntry[];
  soldRecords: SoldRecord[];
}

export interface BidEligibility {
  allowed: boolean;
  reason?: string;
  maxAllowedBid: number;
  code?:
    | 'SQUAD_FULL'
    | 'MARQUEE_CAP'
    | 'OVERSEAS_CAP'
    | 'SLOT_PROTECT'
    | 'PRICE_CAP'
    | 'INSUFFICIENT_PURSE'
    | 'ALREADY_LEADING'
    | 'AUCTION_IDLE';
}

export interface MissingRoles {
  BAT: number;
  BOWL: number;
  AR: number;
  WK: number;
  totalNeeded: number;
}

export interface TeamEvaluation {
  teamId: string;
  displayName: string;
  franchiseId: string;
  isValid: boolean;
  violations: string[];
  penalty: number;
  xiStrength: number; // /45
  depthScore: number; // /15
  balanceScore: number; // /15
  valueScore: number; // /15
  chemistryScore: number; // /10
  rawScore: number; // /100
  finalScore: number; // after penalty
  totalSpent: number;
  efficiency: number; // score per Cr spent
  bestSteal?: { player: Player; pricePaid: number; savings: number };
}

export interface AuctionAward {
  key: string;
  emoji: string;
  title: string;
  headline: string;
  subtitle: string;
}
