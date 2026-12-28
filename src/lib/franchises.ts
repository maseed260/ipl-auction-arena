import type { Franchise, RoomConfig } from './types';

export const FRANCHISES: Franchise[] = [
  {
    id: 'CSK',
    name: 'Chennai Super Kings',
    shortName: 'CSK',
    primaryColor: '#eab308',
    secondaryColor: '#1d4ed8',
    gradient: 'linear-gradient(145deg, #facc15 0%, #ca8a04 100%)',
  },
  {
    id: 'MI',
    name: 'Mumbai Indians',
    shortName: 'MI',
    primaryColor: '#1d4ed8',
    secondaryColor: '#f59e0b',
    gradient: 'linear-gradient(145deg, #2563eb 0%, #1e3a8a 100%)',
  },
  {
    id: 'RCB',
    name: 'Royal Challengers',
    shortName: 'RCB',
    primaryColor: '#dc2626',
    secondaryColor: '#1e293b',
    gradient: 'linear-gradient(145deg, #ef4444 0%, #991b1b 100%)',
  },
  {
    id: 'KKR',
    name: 'Kolkata Knight Riders',
    shortName: 'KKR',
    primaryColor: '#6d28d9',
    secondaryColor: '#f59e0b',
    gradient: 'linear-gradient(145deg, #7c3aed 0%, #4c1d95 100%)',
  },
  {
    id: 'SRH',
    name: 'Sunrisers Hyderabad',
    shortName: 'SRH',
    primaryColor: '#f97316',
    secondaryColor: '#1e293b',
    gradient: 'linear-gradient(145deg, #fb923c 0%, #c2410c 100%)',
  },
  {
    id: 'RR',
    name: 'Rajasthan Royals',
    shortName: 'RR',
    primaryColor: '#db2777',
    secondaryColor: '#1d4ed8',
    gradient: 'linear-gradient(145deg, #ec4899 0%, #be185d 100%)',
  },
  {
    id: 'DC',
    name: 'Delhi Capitals',
    shortName: 'DC',
    primaryColor: '#2563eb',
    secondaryColor: '#dc2626',
    gradient: 'linear-gradient(145deg, #3b82f6 0%, #1d4ed8 100%)',
  },
  {
    id: 'PBKS',
    name: 'Punjab Kings',
    shortName: 'PBKS',
    primaryColor: '#e11d48',
    secondaryColor: '#cbd5e1',
    gradient: 'linear-gradient(145deg, #f43f5e 0%, #9f1239 100%)',
  },
  {
    id: 'LSG',
    name: 'Lucknow Super Giants',
    shortName: 'LSG',
    primaryColor: '#0284c7',
    secondaryColor: '#f97316',
    gradient: 'linear-gradient(145deg, #0ea5e9 0%, #0369a1 100%)',
  },
  {
    id: 'GT',
    name: 'Gujarat Titans',
    shortName: 'GT',
    primaryColor: '#0f766e',
    secondaryColor: '#eab308',
    gradient: 'linear-gradient(145deg, #0d9488 0%, #1e293b 100%)',
  },
];

export const FRANCHISE_MAP: Record<string, Franchise> = Object.fromEntries(
  FRANCHISES.map((f) => [f.id, f])
);

export const DEFAULT_CONFIG: RoomConfig = {
  startingPurse: 120,
  timerSeconds: 10,
  minSquadSize: 18,
  squadSize: 25,
  maxMarquee: 2,
  maxOverseas: 7,
  perPlayerCap: 30,
  minBat: 4,
  minBowl: 5,
  minAr: 2,
  minWk: 2,
  minBasePrice: 0.5,
  smartIncrements: true,
  rtmPerTeam: 1,
  unsoldRound: true,
};

export const RULE_PRESETS: Record<
  'classic' | 'blitz' | 'strict',
  { label: string; desc: string; config: Partial<RoomConfig> }
> = {
  classic: {
    label: 'Classic IPL',
    desc: '₹120 Cr · 10s timer · 18–25 squad · Max 7 OS',
    config: {
      startingPurse: 120,
      timerSeconds: 10,
      minSquadSize: 18,
      squadSize: 25,
      maxMarquee: 2,
      maxOverseas: 7,
      perPlayerCap: 30,
      minBat: 4,
      minBowl: 5,
      minAr: 2,
      minWk: 2,
    },
  },
  blitz: {
    label: 'Fast Blitz',
    desc: '₹100 Cr · 5s timer · 15–20 squad · Max 6 OS',
    config: {
      startingPurse: 100,
      timerSeconds: 5,
      minSquadSize: 15,
      squadSize: 20,
      maxMarquee: 2,
      maxOverseas: 6,
      perPlayerCap: 25,
      minBat: 3,
      minBowl: 4,
      minAr: 2,
      minWk: 1,
    },
  },
  strict: {
    label: 'Strict Cap',
    desc: '₹120 Cr · 8s timer · 18–25 squad · Max 1 Marquee · ₹22 Cr cap',
    config: {
      startingPurse: 120,
      timerSeconds: 8,
      minSquadSize: 18,
      squadSize: 25,
      maxMarquee: 1,
      maxOverseas: 6,
      perPlayerCap: 22,
      minBat: 4,
      minBowl: 5,
      minAr: 2,
      minWk: 2,
    },
  },
};
