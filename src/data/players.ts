import type { AuctionSetKey, BowlStyle, Player, PlayerRole, PlayerTier } from '@/lib/types';
import { PLAYER_IMAGE_URLS } from './playerImages';

type RawTuple = [
  name: string,
  jersey: number,
  country: string,
  role: PlayerRole,
  subRole: string,
  bowlStyle: BowlStyle,
  tier: PlayerTier,
  set: AuctionSetKey,
  basePrice: number,
  marketValue: number,
  rating: number,
  batRating: number,
  bowlRating: number,
  homeFranchise: string,
  matches: number,
  statA: number, // runs for BAT/WK/AR, wickets for BOWL
  statB: number, // SR for BAT/WK/AR, economy for BOWL
  statC: number | string, // avg for BAT/WK, wickets for AR, best for BOWL
];

const SET_LABELS: Record<AuctionSetKey, string> = {
  SET1_MARQUEE: 'Set 1 · Marquee Stars',
  SET2_BATTERS: 'Set 2 · Capped Batters',
  SET3_BOWLERS: 'Set 3 · Pace & Spin',
  SET4_ALLROUNDERS: 'Set 4 · All-Rounders',
  SET5_KEEPERS: 'Set 5 · Wicketkeepers',
  SET6_UNCAPPED: 'Set 6 · Uncapped Gems',
};

const FLAGS: Record<string, string> = {
  IND: '🇮🇳',
  AUS: '🇦🇺',
  ENG: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  SA: '🇿🇦',
  WI: '🇯🇲',
  NZ: '🇳🇿',
  AFG: '🇦🇫',
  SL: '🇱🇰',
  BAN: '🇧🇩',
  IRE: '🇮🇪',
  NEP: '🇳🇵',
  ZIM: '🇿🇼',
};

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function makeSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const RAW_PLAYERS: RawTuple[] = [
  // ==================== SET 1: MARQUEE STARS (12) ====================
  ['Virat Kohli', 18, 'IND', 'BAT', 'Top-Order Anchor', 'NONE', 'MARQUEE', 'SET1_MARQUEE', 2, 22, 96, 97, 15, 'RCB', 252, 8004, 131.9, 38.7],
  ['Jasprit Bumrah', 93, 'IND', 'BOWL', 'Right-Arm Fast · Death', 'PACE', 'MARQUEE', 'SET1_MARQUEE', 2, 23, 97, 18, 98, 'MI', 133, 165, 7.30, '5/10'],
  ['Rohit Sharma', 45, 'IND', 'BAT', 'Explosive Opener', 'NONE', 'MARQUEE', 'SET1_MARQUEE', 2, 18, 92, 93, 20, 'MI', 257, 6628, 131.1, 29.7],
  ['Suryakumar Yadav', 63, 'IND', 'BAT', '360° Middle Order', 'NONE', 'MARQUEE', 'SET1_MARQUEE', 2, 20, 94, 96, 10, 'MI', 150, 3594, 145.3, 32.1],
  ['Hardik Pandya', 33, 'IND', 'AR', 'Power Finisher · Pace', 'PACE', 'MARQUEE', 'SET1_MARQUEE', 2, 19, 92, 88, 78, 'MI', 137, 2525, 145.6, 64],
  ['Rishabh Pant', 17, 'IND', 'WK', 'Aggressive Keeper-Bat', 'NONE', 'MARQUEE', 'SET1_MARQUEE', 2, 20, 93, 93, 10, 'DC', 111, 3284, 148.9, 95],
  ['Rashid Khan', 19, 'AFG', 'BOWL', 'Leg-Spin Wizard', 'SPIN', 'MARQUEE', 'SET1_MARQUEE', 2, 19, 94, 58, 95, 'GT', 121, 149, 6.82, '4/24'],
  ['Pat Cummins', 30, 'AUS', 'BOWL', 'Express Pace · Captain', 'PACE', 'MARQUEE', 'SET1_MARQUEE', 2, 18, 91, 48, 90, 'SRH', 58, 63, 8.75, '4/34'],
  ['Jos Buttler', 63, 'ENG', 'WK', 'Powerplay Destroyer', 'NONE', 'MARQUEE', 'SET1_MARQUEE', 2, 18, 92, 94, 10, 'RR', 107, 3582, 147.5, 62],
  ['Sunil Narine', 74, 'WI', 'AR', 'Mystery Spin · Opener', 'SPIN', 'MARQUEE', 'SET1_MARQUEE', 2, 18, 92, 82, 92, 'KKR', 177, 1534, 165.8, 180],
  ['Shubman Gill', 77, 'IND', 'BAT', 'Stylish Opener', 'NONE', 'MARQUEE', 'SET1_MARQUEE', 2, 18, 91, 92, 10, 'GT', 103, 3216, 135.7, 37.8],
  ['Heinrich Klaasen', 45, 'SA', 'WK', 'Spin-Basher · Finisher', 'NONE', 'MARQUEE', 'SET1_MARQUEE', 2, 19, 92, 95, 10, 'SRH', 35, 993, 168.3, 24],

  // ==================== SET 2: CAPPED BATTERS (25) ====================
  ['Yashasvi Jaiswal', 64, 'IND', 'BAT', 'Fearless Left-Hand Opener', 'NONE', 'TIER1', 'SET2_BATTERS', 1.5, 16, 90, 91, 15, 'RR', 52, 1607, 150.6, 32.1],
  ['Shreyas Iyer', 96, 'IND', 'BAT', 'Middle-Order Anchor', 'NONE', 'TIER1', 'SET2_BATTERS', 2, 15, 88, 89, 10, 'KKR', 115, 3127, 127.5, 32.2],
  ['Ruturaj Gaikwad', 31, 'IND', 'BAT', 'Classical Opener', 'NONE', 'TIER1', 'SET2_BATTERS', 1.5, 15, 89, 90, 10, 'CSK', 66, 2380, 136.9, 41.8],
  ['Rinku Singh', 35, 'IND', 'BAT', 'Ice-Cold Finisher', 'NONE', 'TIER1', 'SET2_BATTERS', 1, 13, 87, 89, 10, 'KKR', 45, 893, 143.3, 30.8],
  ['Travis Head', 62, 'AUS', 'BAT', 'Powerplay Blaster', 'NONE', 'TIER1', 'SET2_BATTERS', 2, 16, 90, 93, 25, 'SRH', 25, 772, 173.4, 36.8],
  ['Abhishek Sharma', 4, 'IND', 'BAT', 'Ultra-Aggressive Opener', 'SPIN', 'TIER1', 'SET2_BATTERS', 1, 13, 87, 89, 48, 'SRH', 63, 1377, 155.2, 25.5],
  ['Tilak Varma', 9, 'IND', 'BAT', 'Left-Hand Middle Order', 'NONE', 'TIER1', 'SET2_BATTERS', 1, 12, 86, 87, 25, 'MI', 38, 1156, 146.3, 39.9],
  ['Sai Sudharsan', 23, 'IND', 'BAT', 'Consistent Top Order', 'NONE', 'TIER1', 'SET2_BATTERS', 1, 11, 85, 86, 10, 'GT', 25, 1034, 139.2, 47.0],
  ['Rajat Patidar', 97, 'IND', 'BAT', 'Spin Destroyer', 'NONE', 'TIER1', 'SET2_BATTERS', 1, 11, 85, 87, 10, 'RCB', 27, 799, 158.8, 34.7],
  ['Shivam Dube', 25, 'IND', 'BAT', 'Six-Hitting Middle Order', 'PACE', 'TIER1', 'SET2_BATTERS', 1, 12, 85, 88, 35, 'CSK', 65, 1502, 146.7, 30.0],
  ['Faf du Plessis', 18, 'SA', 'BAT', 'Experienced Opener', 'NONE', 'TIER1', 'SET2_BATTERS', 1.5, 11, 86, 87, 10, 'RCB', 145, 4571, 136.4, 36.0],
  ['David Warner', 31, 'AUS', 'BAT', 'Veteran Run Machine', 'NONE', 'TIER2', 'SET2_BATTERS', 1.5, 8, 82, 83, 10, 'DC', 184, 6565, 139.8, 40.5],
  ['Devon Conway', 88, 'NZ', 'BAT', 'Steady Left-Hand Opener', 'NONE', 'TIER1', 'SET2_BATTERS', 1.5, 10, 84, 85, 10, 'CSK', 23, 924, 141.3, 48.6],
  ['Kane Williamson', 22, 'NZ', 'BAT', 'Anchor · Strategist', 'NONE', 'TIER2', 'SET2_BATTERS', 1.5, 6, 78, 80, 15, 'GT', 79, 2128, 125.6, 35.5],
  ['David Miller', 10, 'SA', 'BAT', 'Killer Finisher', 'NONE', 'TIER1', 'SET2_BATTERS', 1.5, 9, 84, 86, 10, 'GT', 130, 2924, 139.2, 36.1],
  ['Shimron Hetmyer', 2, 'WI', 'BAT', 'Lower-Order Hitter', 'NONE', 'TIER2', 'SET2_BATTERS', 1, 8, 82, 84, 10, 'RR', 72, 1243, 153.1, 31.1],
  ['Aiden Markram', 4, 'SA', 'BAT', 'Stylish Middle Order', 'SPIN', 'TIER2', 'SET2_BATTERS', 1.5, 7, 80, 81, 38, 'SRH', 44, 995, 129.7, 30.2],
  ['Jake Fraser-McGurk', 29, 'AUS', 'BAT', 'High-Risk Blaster', 'NONE', 'TIER2', 'SET2_BATTERS', 1, 8, 81, 84, 10, 'DC', 9, 330, 234.0, 36.7],
  ['Prithvi Shaw', 100, 'IND', 'BAT', 'Fast-Starting Opener', 'NONE', 'TIER2', 'SET2_BATTERS', 0.75, 5, 76, 78, 10, 'DC', 79, 1892, 147.5, 24.0],
  ['Devdutt Padikkal', 37, 'IND', 'BAT', 'Left-Hand Top Order', 'NONE', 'TIER2', 'SET2_BATTERS', 0.75, 5, 76, 77, 10, 'LSG', 64, 1559, 123.1, 25.6],
  ['Rahul Tripathi', 52, 'IND', 'BAT', 'Intent-Driven No. 3', 'NONE', 'TIER2', 'SET2_BATTERS', 0.75, 6, 79, 80, 10, 'SRH', 95, 2236, 139.3, 26.9],
  ['Nitish Rana', 27, 'IND', 'BAT', 'Left-Hand Middle Order', 'SPIN', 'TIER2', 'SET2_BATTERS', 1, 7, 80, 81, 36, 'KKR', 107, 2636, 135.0, 28.3],
  ['Ajinkya Rahane', 27, 'IND', 'BAT', 'Revived Stroke-Maker', 'NONE', 'TIER2', 'SET2_BATTERS', 1, 6, 78, 79, 10, 'CSK', 185, 4642, 123.4, 30.1],
  ['Shikhar Dhawan', 42, 'IND', 'BAT', 'Veteran Opener', 'NONE', 'TIER2', 'SET2_BATTERS', 1, 5, 77, 78, 10, 'PBKS', 222, 6769, 127.1, 35.3],
  ['Rovman Powell', 52, 'WI', 'BAT', 'Big-Hitting Finisher', 'PACE', 'TIER2', 'SET2_BATTERS', 1, 6, 78, 80, 28, 'RR', 27, 360, 146.9, 20.0],

  // ==================== SET 3: CAPPED BOWLERS (32) ====================
  ['Mohammed Shami', 11, 'IND', 'BOWL', 'Seam Movement · Powerplay', 'PACE', 'TIER1', 'SET3_BOWLERS', 2, 14, 89, 16, 90, 'GT', 110, 127, 8.44, '4/11'],
  ['Mohammed Siraj', 73, 'IND', 'BOWL', 'Hit-The-Deck Pacer', 'PACE', 'TIER1', 'SET3_BOWLERS', 1.5, 12, 86, 15, 87, 'RCB', 93, 93, 8.65, '4/21'],
  ['Arshdeep Singh', 2, 'IND', 'BOWL', 'Left-Arm Swing & Death', 'PACE', 'TIER1', 'SET3_BOWLERS', 1.5, 14, 88, 15, 89, 'PBKS', 65, 76, 9.03, '5/32'],
  ['Kuldeep Yadav', 23, 'IND', 'BOWL', 'Left-Arm Wrist Spin', 'SPIN', 'TIER1', 'SET3_BOWLERS', 1.5, 13, 88, 20, 89, 'DC', 84, 87, 8.21, '4/14'],
  ['Yuzvendra Chahal', 3, 'IND', 'BOWL', 'All-Time Wicket Taker', 'SPIN', 'TIER1', 'SET3_BOWLERS', 1.5, 13, 88, 12, 90, 'RR', 160, 205, 7.84, '5/40'],
  ['Trent Boult', 18, 'NZ', 'BOWL', 'First-Over Specialist', 'PACE', 'TIER1', 'SET3_BOWLERS', 1.5, 12, 87, 22, 88, 'RR', 104, 121, 8.29, '4/18'],
  ['Mitchell Starc', 56, 'AUS', 'BOWL', '150 kmph Left-Arm Quick', 'PACE', 'TIER1', 'SET3_BOWLERS', 2, 13, 88, 25, 89, 'KKR', 41, 51, 8.21, '4/15'],
  ['Kagiso Rabada', 25, 'SA', 'BOWL', 'Express Pace Strike', 'PACE', 'TIER1', 'SET3_BOWLERS', 1.5, 11, 86, 22, 87, 'PBKS', 80, 117, 8.48, '4/21'],
  ['Josh Hazlewood', 38, 'AUS', 'BOWL', 'Metronome Hard Length', 'PACE', 'TIER1', 'SET3_BOWLERS', 1.5, 11, 86, 15, 87, 'RCB', 27, 35, 8.06, '4/25'],
  ['Varun Chakravarthy', 29, 'IND', 'BOWL', 'Mystery Spin Ace', 'SPIN', 'TIER1', 'SET3_BOWLERS', 1.5, 12, 87, 12, 89, 'KKR', 71, 83, 7.56, '5/20'],
  ['Ravi Bishnoi', 56, 'IND', 'BOWL', 'Zippy Googly Spinner', 'SPIN', 'TIER1', 'SET3_BOWLERS', 1, 10, 84, 14, 86, 'LSG', 66, 63, 7.81, '3/24'],
  ['Matheesha Pathirana', 99, 'SL', 'BOWL', 'Slinging Death Yorker', 'PACE', 'TIER1', 'SET3_BOWLERS', 1.5, 12, 87, 12, 88, 'CSK', 20, 34, 7.88, '4/28'],
  ['Bhuvneshwar Kumar', 15, 'IND', 'BOWL', 'Swing Veteran', 'PACE', 'TIER2', 'SET3_BOWLERS', 1.5, 8, 82, 22, 83, 'SRH', 176, 181, 7.56, '5/19'],
  ['T Natarajan', 44, 'IND', 'BOWL', 'Left-Arm Yorker King', 'PACE', 'TIER2', 'SET3_BOWLERS', 1, 9, 83, 12, 84, 'SRH', 61, 67, 8.84, '4/19'],
  ['Avesh Khan', 6, 'IND', 'BOWL', 'Middle & Death Pacer', 'PACE', 'TIER2', 'SET3_BOWLERS', 1, 8, 81, 18, 82, 'RR', 63, 74, 8.89, '4/24'],
  ['Khaleel Ahmed', 71, 'IND', 'BOWL', 'Left-Arm Seam Opener', 'PACE', 'TIER2', 'SET3_BOWLERS', 1, 7, 80, 12, 81, 'DC', 57, 74, 8.98, '3/21'],
  ['Deepak Chahar', 90, 'IND', 'BOWL', 'Powerplay Swing', 'PACE', 'TIER2', 'SET3_BOWLERS', 1.5, 8, 81, 24, 82, 'CSK', 81, 77, 7.98, '4/13'],
  ['Harshal Patel', 23, 'IND', 'BOWL', 'Purple Cap Slower-Ball', 'PACE', 'TIER2', 'SET3_BOWLERS', 1.5, 9, 83, 30, 84, 'PBKS', 106, 135, 8.74, '5/27'],
  ['Sandeep Sharma', 25, 'IND', 'BOWL', 'Clutch Death Operator', 'PACE', 'TIER2', 'SET3_BOWLERS', 0.75, 7, 80, 15, 82, 'RR', 127, 137, 7.89, '5/18'],
  ['Prasidh Krishna', 24, 'IND', 'BOWL', 'Bounce & Seam Pacer', 'PACE', 'TIER2', 'SET3_BOWLERS', 1, 8, 81, 12, 82, 'RR', 51, 49, 8.92, '4/30'],
  ['Ravichandran Ashwin', 99, 'IND', 'BOWL', 'Tactical Off-Spinner', 'SPIN', 'TIER2', 'SET3_BOWLERS', 1.5, 8, 82, 48, 82, 'RR', 212, 180, 7.12, '4/34'],
  ['Mayank Yadav', 8, 'IND', 'BOWL', '156 kmph Express', 'PACE', 'TIER2', 'SET3_BOWLERS', 0.75, 9, 82, 12, 84, 'LSG', 4, 7, 6.98, '3/14'],
  ['Lockie Ferguson', 69, 'NZ', 'BOWL', 'Rapid Pace Enforcer', 'PACE', 'TIER2', 'SET3_BOWLERS', 1.5, 7, 80, 18, 81, 'RCB', 45, 46, 8.94, '4/28'],
  ['Anrich Nortje', 20, 'SA', 'BOWL', 'Raw Pace Strike', 'PACE', 'TIER2', 'SET3_BOWLERS', 1.5, 7, 79, 12, 80, 'DC', 46, 60, 8.96, '3/33'],
  ['Adam Zampa', 88, 'AUS', 'BOWL', 'T20 World Cup Leggie', 'SPIN', 'TIER2', 'SET3_BOWLERS', 1.5, 8, 81, 15, 83, 'RR', 20, 29, 7.73, '6/19'],
  ['Maheesh Theekshana', 61, 'SL', 'BOWL', 'Powerplay Mystery Spin', 'SPIN', 'TIER2', 'SET3_BOWLERS', 1, 7, 79, 12, 81, 'CSK', 27, 25, 7.60, '4/33'],
  ['Wanindu Hasaranga', 49, 'SL', 'BOWL', 'Wicket-Taking Leggie', 'SPIN', 'TIER2', 'SET3_BOWLERS', 1.5, 8, 81, 40, 83, 'SRH', 26, 35, 8.13, '5/18'],
  ['Noor Ahmad', 15, 'AFG', 'BOWL', 'Left-Arm Chinaman', 'SPIN', 'TIER2', 'SET3_BOWLERS', 1, 9, 83, 18, 84, 'GT', 23, 24, 8.04, '3/37'],
  ['Gerald Coetzee', 62, 'SA', 'BOWL', 'Aggressive Young Quick', 'PACE', 'TIER2', 'SET3_BOWLERS', 1, 7, 79, 25, 80, 'MI', 10, 13, 10.17, '4/34'],
  ['Shardul Thakur', 54, 'IND', 'BOWL', 'Partnership Breaker', 'PACE', 'TIER2', 'SET3_BOWLERS', 1, 6, 77, 42, 76, 'CSK', 95, 94, 9.23, '4/36'],
  ['Umesh Yadav', 19, 'IND', 'BOWL', 'Powerplay Hit-the-Deck', 'PACE', 'TIER2', 'SET3_BOWLERS', 1, 5, 75, 22, 76, 'GT', 148, 144, 8.45, '4/23'],
  ['Mukesh Kumar', 49, 'IND', 'BOWL', 'Reliable Line & Length', 'PACE', 'TIER2', 'SET3_BOWLERS', 0.75, 6, 78, 12, 79, 'DC', 20, 24, 10.44, '3/14'],

  // ==================== SET 4: ALL-ROUNDERS (24) ====================
  ['Ravindra Jadeja', 8, 'IND', 'AR', '3D Star · Left-Arm Spin', 'SPIN', 'TIER1', 'SET4_ALLROUNDERS', 2, 16, 90, 82, 86, 'CSK', 240, 2959, 129.7, 160],
  ['Andre Russell', 12, 'WI', 'AR', 'Muscle Power · Pace', 'PACE', 'TIER1', 'SET4_ALLROUNDERS', 2, 15, 89, 92, 78, 'KKR', 127, 2484, 174.9, 115],
  ['Axar Patel', 20, 'IND', 'AR', 'Economical Spin · Bat', 'SPIN', 'TIER1', 'SET4_ALLROUNDERS', 1.5, 14, 88, 79, 86, 'DC', 150, 1653, 130.9, 123],
  ['Glenn Maxwell', 32, 'AUS', 'AR', 'Big-Show Off-Spin', 'SPIN', 'TIER1', 'SET4_ALLROUNDERS', 1.5, 12, 85, 86, 62, 'RCB', 134, 2771, 156.7, 37],
  ['Cameron Green', 42, 'AUS', 'AR', 'Tall Pace All-Rounder', 'PACE', 'TIER1', 'SET4_ALLROUNDERS', 1.5, 12, 85, 85, 74, 'RCB', 29, 707, 153.7, 16],
  ['Marcus Stoinis', 17, 'AUS', 'AR', 'Power Finisher · Medium', 'PACE', 'TIER1', 'SET4_ALLROUNDERS', 1.5, 11, 84, 85, 68, 'LSG', 96, 1866, 142.0, 43],
  ['Sam Curran', 58, 'ENG', 'AR', 'Left-Arm Seam · Floater', 'PACE', 'TIER1', 'SET4_ALLROUNDERS', 1.5, 11, 84, 72, 80, 'PBKS', 59, 883, 136.5, 58],
  ['Liam Livingstone', 23, 'ENG', 'AR', 'Monster Sixes · Spin', 'SPIN', 'TIER1', 'SET4_ALLROUNDERS', 1.5, 10, 83, 84, 58, 'PBKS', 39, 939, 162.5, 11],
  ['Mitchell Marsh', 8, 'AUS', 'AR', 'Top-Order Power · Pace', 'PACE', 'TIER2', 'SET4_ALLROUNDERS', 1.5, 8, 80, 82, 65, 'DC', 42, 665, 130.4, 37],
  ['Venkatesh Iyer', 25, 'IND', 'AR', 'Left-Hand Top Order · Med', 'PACE', 'TIER1', 'SET4_ALLROUNDERS', 1, 11, 84, 85, 42, 'KKR', 51, 1326, 137.1, 3],
  ['Nitish Kumar Reddy', 7, 'IND', 'AR', 'Rising Seam All-Rounder', 'PACE', 'TIER1', 'SET4_ALLROUNDERS', 1, 11, 84, 82, 72, 'SRH', 15, 303, 142.9, 3],
  ['Washington Sundar', 5, 'IND', 'AR', 'Powerplay Off-Spin · Bat', 'SPIN', 'TIER2', 'SET4_ALLROUNDERS', 1, 8, 80, 68, 79, 'SRH', 60, 378, 116.3, 37],
  ['Krunal Pandya', 24, 'IND', 'AR', 'Tight Left-Arm Spin', 'SPIN', 'TIER2', 'SET4_ALLROUNDERS', 1, 7, 79, 68, 78, 'LSG', 127, 1647, 132.8, 76],
  ['Moeen Ali', 18, 'ENG', 'AR', 'Left-Hand Hitter · Off-Spin', 'SPIN', 'TIER2', 'SET4_ALLROUNDERS', 1.5, 6, 77, 78, 66, 'CSK', 67, 1162, 141.5, 35],
  ['Rachin Ravindra', 8, 'NZ', 'AR', 'Young Left-Hand Opener', 'SPIN', 'TIER2', 'SET4_ALLROUNDERS', 1, 8, 81, 82, 55, 'CSK', 10, 222, 160.9, 0],
  ['Marco Jansen', 70, 'SA', 'AR', '6’8” Bounce & Late Hitting', 'PACE', 'TIER2', 'SET4_ALLROUNDERS', 1, 8, 80, 64, 81, 'SRH', 21, 66, 115.8, 20],
  ['Will Jacks', 22, 'ENG', 'AR', 'Explosive Opener · Off-Spin', 'SPIN', 'TIER2', 'SET4_ALLROUNDERS', 1, 9, 82, 84, 58, 'RCB', 8, 230, 175.6, 2],
  ['Shahbaz Ahmed', 21, 'IND', 'AR', 'Left-Arm Spin · Finisher', 'SPIN', 'TIER2', 'SET4_ALLROUNDERS', 0.75, 5, 76, 68, 74, 'SRH', 55, 536, 121.5, 21],
  ['Rahul Tewatia', 9, 'IND', 'AR', 'Miracle Finisher · Leg-Spin', 'SPIN', 'TIER2', 'SET4_ALLROUNDERS', 1, 7, 79, 80, 52, 'GT', 93, 1013, 134.9, 32],
  ['Deepak Hooda', 57, 'IND', 'AR', 'Utility Middle Order', 'SPIN', 'TIER2', 'SET4_ALLROUNDERS', 0.75, 5, 74, 74, 48, 'LSG', 118, 1465, 129.5, 10],
  ['Romario Shepherd', 16, 'WI', 'AR', 'Death Hitter · Pace', 'PACE', 'TIER2', 'SET4_ALLROUNDERS', 1, 6, 76, 78, 64, 'MI', 10, 115, 182.5, 4],
  ['Azmatullah Omarzai', 9, 'AFG', 'AR', 'Seam Swing · Middle Order', 'PACE', 'TIER2', 'SET4_ALLROUNDERS', 0.75, 6, 77, 70, 74, 'GT', 7, 42, 127.3, 4],
  ['Vijay Shankar', 59, 'IND', 'AR', 'Middle-Order Medium Pace', 'PACE', 'TIER2', 'SET4_ALLROUNDERS', 0.75, 4, 73, 72, 48, 'GT', 72, 1115, 129.9, 9],
  ['Riyan Parag', 5, 'IND', 'AR', 'Breakout No. 4 · Leg-Spin', 'SPIN', 'TIER1', 'SET4_ALLROUNDERS', 1, 12, 86, 87, 50, 'RR', 70, 1173, 135.1, 4],

  // ==================== SET 5: WICKETKEEPERS (18) ====================
  ['MS Dhoni', 7, 'IND', 'WK', 'GOAT Finisher & Captain', 'NONE', 'TIER1', 'SET5_KEEPERS', 2, 12, 85, 84, 10, 'CSK', 264, 5243, 137.5, 190],
  ['KL Rahul', 1, 'IND', 'WK', 'Classy Anchor-Keeper', 'NONE', 'TIER1', 'SET5_KEEPERS', 2, 14, 88, 89, 10, 'LSG', 132, 4683, 134.6, 76],
  ['Sanju Samson', 11, 'IND', 'WK', 'Elegant Power-Hitter', 'NONE', 'TIER1', 'SET5_KEEPERS', 2, 14, 88, 89, 10, 'RR', 168, 4419, 138.9, 97],
  ['Ishan Kishan', 32, 'IND', 'WK', 'Left-Hand Opener-Keeper', 'NONE', 'TIER1', 'SET5_KEEPERS', 1.5, 12, 85, 86, 10, 'MI', 105, 2644, 135.9, 55],
  ['Nicholas Pooran', 29, 'WI', 'WK', 'Six-Machine · Keeper', 'NONE', 'TIER1', 'SET5_KEEPERS', 2, 15, 89, 92, 10, 'LSG', 76, 1769, 162.3, 44],
  ['Quinton de Kock', 12, 'SA', 'WK', 'Dynamic Opener-Keeper', 'NONE', 'TIER1', 'SET5_KEEPERS', 1.5, 10, 84, 85, 10, 'LSG', 107, 3157, 134.3, 81],
  ['Phil Salt', 28, 'ENG', 'WK', 'Explosive Powerplay WK', 'NONE', 'TIER1', 'SET5_KEEPERS', 1.5, 11, 86, 88, 10, 'KKR', 21, 653, 175.5, 20],
  ['Dinesh Karthik', 19, 'IND', 'WK', 'Veteran Death Finisher', 'NONE', 'TIER2', 'SET5_KEEPERS', 1, 7, 80, 82, 10, 'RCB', 257, 4842, 135.4, 174],
  ['Jitesh Sharma', 99, 'IND', 'WK', 'Fearless Finisher-WK', 'NONE', 'TIER2', 'SET5_KEEPERS', 0.75, 7, 80, 81, 10, 'PBKS', 40, 730, 151.1, 31],
  ['Dhruv Jurel', 21, 'IND', 'WK', 'Comped Young Finisher', 'NONE', 'TIER2', 'SET5_KEEPERS', 0.75, 8, 81, 82, 10, 'RR', 28, 347, 151.5, 22],
  ['Jonny Bairstow', 51, 'ENG', 'WK', 'Brutal Opening Keeper', 'NONE', 'TIER2', 'SET5_KEEPERS', 1.5, 8, 81, 83, 10, 'PBKS', 50, 1589, 144.5, 36],
  ['Wriddhiman Saha', 6, 'IND', 'WK', 'Safe Gloves · Opener', 'NONE', 'TIER2', 'SET5_KEEPERS', 0.75, 4, 74, 72, 10, 'GT', 170, 2934, 127.6, 113],
  ['Prabhsimran Singh', 84, 'IND', 'WK', 'Aggressive Young Opener', 'NONE', 'TIER2', 'SET5_KEEPERS', 0.5, 6, 78, 80, 10, 'PBKS', 34, 756, 146.2, 18],
  ['Tristan Stubbs', 30, 'SA', 'WK', 'Explosive Young Finisher', 'SPIN', 'TIER1', 'SET5_KEEPERS', 1, 11, 85, 87, 30, 'DC', 18, 405, 184.9, 11],
  ['Rahmanullah Gurbaz', 21, 'AFG', 'WK', 'Attacking Opener-WK', 'NONE', 'TIER2', 'SET5_KEEPERS', 1, 6, 78, 79, 10, 'KKR', 14, 289, 134.4, 14],
  ['Anuj Rawat', 42, 'IND', 'WK', 'Left-Hand Backup WK', 'NONE', 'TIER2', 'SET5_KEEPERS', 0.5, 4, 72, 73, 10, 'RCB', 24, 318, 119.1, 21],
  ['Josh Inglis', 48, 'AUS', 'WK', 'Sharp Middle-Order WK', 'NONE', 'TIER2', 'SET5_KEEPERS', 1, 7, 79, 80, 10, 'PBKS', 12, 240, 152.0, 12],
  ['Abishek Porel', 24, 'IND', 'WK', 'Dynamic Left-Hand WK', 'NONE', 'TIER2', 'SET5_KEEPERS', 0.5, 6, 78, 79, 10, 'DC', 18, 360, 156.5, 16],

  // ==================== SET 6: UNCAPPED / EMERGING GEMS (24) ====================
  ['Shashank Singh', 66, 'IND', 'BAT', 'Breakout Power Finisher', 'NONE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 7, 81, 83, 15, 'PBKS', 24, 423, 162.7, 35.3],
  ['Ashutosh Sharma', 29, 'IND', 'BAT', 'Lower-Order Six Hitter', 'NONE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 6, 78, 80, 10, 'PBKS', 11, 189, 167.3, 27.0],
  ['Harshit Rana', 22, 'IND', 'BOWL', 'Fiery Young Fast Bowler', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 8, 82, 22, 83, 'KKR', 21, 25, 9.51, '3/24'],
  ['Yash Dayal', 13, 'IND', 'BOWL', 'Left-Arm Death Improver', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 7, 80, 12, 81, 'RCB', 28, 28, 9.58, '3/20'],
  ['Tushar Deshpande', 96, 'IND', 'BOWL', 'Wicket-Taking Seamer', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 7, 79, 12, 80, 'CSK', 36, 42, 9.64, '4/27'],
  ['Sandeep Warrier', 47, 'IND', 'BOWL', 'New-Ball Seam Option', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 3, 71, 12, 72, 'GT', 10, 8, 8.95, '3/15'],
  ['Rasikh Salam', 17, 'IND', 'BOWL', 'Skiddy Death-Overs Pacer', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 5, 76, 12, 77, 'DC', 11, 9, 10.67, '3/34'],
  ['Mohit Sharma', 27, 'IND', 'BOWL', 'Back-of-Hand Specialist', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 6, 78, 12, 79, 'GT', 112, 132, 8.76, '5/10'],
  ['Sai Kishore', 5, 'IND', 'BOWL', 'Smart Left-Arm Spinner', 'SPIN', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 6, 78, 20, 79, 'GT', 10, 13, 8.32, '4/33'],
  ['Suyash Sharma', 19, 'IND', 'BOWL', 'Fearless Mystery Leggie', 'SPIN', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 5, 75, 10, 76, 'KKR', 13, 10, 8.59, '3/30'],
  ['Harpreet Brar', 95, 'IND', 'AR', 'Economical Left-Arm Spin', 'SPIN', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 6, 77, 56, 78, 'PBKS', 41, 217, 118.6, 25],
  ['Nehal Wadhera', 63, 'IND', 'BAT', 'Stylish Left-Hand Batter', 'NONE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 6, 77, 78, 15, 'MI', 20, 350, 140.0, 23.3],
  ['Angkrish Raghuvanshi', 18, 'IND', 'BAT', 'Teen Stroke-Maker', 'NONE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 5, 76, 77, 10, 'KKR', 10, 163, 155.2, 23.3],
  ['Sameer Rizvi', 14, 'IND', 'BAT', 'Big-Hitting Youngster', 'NONE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 4, 73, 74, 10, 'CSK', 8, 51, 118.6, 12.8],
  ['Abdul Samad', 1, 'IND', 'AR', 'Power Finisher · Leg-Spin', 'SPIN', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 5, 76, 77, 35, 'SRH', 50, 577, 146.1, 2],
  ['Ramandeep Singh', 6, 'IND', 'AR', 'Electric Fielder · Finisher', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 6, 77, 76, 48, 'KKR', 20, 170, 170.0, 6],
  ['Ayush Badoni', 3, 'IND', 'BAT', '360° Middle-Order Bat', 'SPIN', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 6, 77, 78, 30, 'LSG', 42, 634, 134.0, 24.4],
  ['Vaibhav Arora', 15, 'IND', 'BOWL', 'Swing & Bounce Right-Arm', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 6, 77, 12, 78, 'KKR', 20, 19, 9.21, '3/27'],
  ['Akash Madhwal', 47, 'IND', 'BOWL', 'Yorker Specialist', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 5, 76, 10, 77, 'MI', 13, 19, 9.67, '5/5'],
  ['Anshul Kamboj', 21, 'IND', 'BOWL', 'Rising Domestic Seamer', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 4, 74, 24, 75, 'MI', 3, 2, 11.40, '1/38'],
  ['Kartik Tyagi', 9, 'IND', 'BOWL', 'Raw Pace Prospect', 'PACE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 4, 73, 12, 74, 'GT', 20, 15, 10.02, '2/29'],
  ['Kumar Kartikeya', 16, 'IND', 'BOWL', 'Wrist-Spin Backup', 'SPIN', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 4, 73, 12, 74, 'MI', 12, 10, 8.21, '2/24'],
  ['Naman Dhir', 19, 'IND', 'AR', 'Clean Striker · Off-Spin', 'SPIN', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 5, 75, 76, 38, 'MI', 7, 140, 177.2, 0],
  ['Abhinav Manohar', 44, 'IND', 'BAT', 'Clean Lower-Order Hitter', 'NONE', 'UNCAPPED', 'SET6_UNCAPPED', 0.5, 5, 74, 76, 10, 'GT', 19, 231, 132.8, 16.5],
];

export const PLAYERS: Player[] = RAW_PLAYERS.map((row) => {
  const [
    name,
    jersey,
    country,
    role,
    subRole,
    bowlStyle,
    tier,
    set,
    basePrice,
    marketValue,
    rating,
    batRating,
    bowlRating,
    homeFranchise,
    matches,
    statA,
    statB,
    statC,
  ] = row;

  const isOverseas = country !== 'IND';
  const stats =
    role === 'BOWL'
      ? {
          matches,
          wickets: statA,
          economy: statB,
          best: String(statC),
        }
      : role === 'AR'
        ? {
            matches,
            runs: statA,
            strikeRate: statB,
            wickets: Number(statC),
          }
        : role === 'WK'
          ? {
              matches,
              runs: statA,
              strikeRate: statB,
              dismissals: Number(statC),
            }
          : {
              matches,
              runs: statA,
              strikeRate: statB,
              average: Number(statC),
            };

  return {
    id: makeSlug(name),
    name,
    initials: makeInitials(name),
    jersey,
    country,
    flag: FLAGS[country] ?? '🏏',
    isOverseas,
    role,
    subRole,
    bowlStyle,
    tier,
    set,
    setLabel: SET_LABELS[set],
    basePrice,
    marketValue,
    rating,
    batRating,
    bowlRating,
    homeFranchise,
    // Freely-licensed Wikimedia Commons thumbnails (falls back to jersey avatar if unavailable)
    imageUrl: PLAYER_IMAGE_URLS[makeSlug(name)],
    stats,
  };
});

export const PLAYER_MAP: Record<string, Player> = Object.fromEntries(
  PLAYERS.map((p) => [p.id, p])
);

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds a fully randomized auction queue mixing Marquee, Batters, Bowlers,
 * All-Rounders, Wicketkeepers, and Uncapped Gems together.
 * Optionally caps the total Marquee players included (e.g., teamCount * maxMarquee).
 */
export function buildDefaultQueue(maxMarqueeInPool?: number): string[] {
  const marquee = shuffleArray(PLAYERS.filter((p) => p.tier === 'MARQUEE'));
  const others = shuffleArray(PLAYERS.filter((p) => p.tier !== 'MARQUEE'));

  const selectedMarquee =
    typeof maxMarqueeInPool === 'number' && maxMarqueeInPool >= 0
      ? marquee.slice(0, maxMarqueeInPool)
      : marquee;

  return shuffleArray([...selectedMarquee, ...others]).map((p) => p.id);
}

