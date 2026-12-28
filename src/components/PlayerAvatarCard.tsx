'use client';

import { useState } from 'react';
import { FRANCHISE_MAP } from '@/lib/franchises';
import type { Player } from '@/lib/types';

interface PlayerAvatarCardProps {
  player: Player;
}

export function PlayerAvatarCard({ player }: PlayerAvatarCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const franchise = FRANCHISE_MAP[player.homeFranchise];
  const bg =
    franchise?.gradient ?? 'linear-gradient(155deg, #1d4ed8 0%, #1e3a8a 100%)';

  const showImage = Boolean(player.imageUrl) && !imgFailed;

  return (
    <div className="avatar-card" style={{ background: bg }}>
      <span className="jnum mono">#{player.jersey}</span>
      <span className="flag">{player.flag}</span>

      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={player.imageUrl}
          alt={player.name}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <>
          <svg viewBox="0 0 80 86" width="70" height="72" aria-hidden="true">
            <circle cx="40" cy="24" r="14" fill="rgba(255,255,255,0.94)" />
            <path d="M14 82C14 57 25 46 40 46C55 46 66 57 66 82" fill="rgba(255,255,255,0.94)" />
          </svg>
          <span className="inits">{player.initials}</span>
        </>
      )}
    </div>
  );
}
