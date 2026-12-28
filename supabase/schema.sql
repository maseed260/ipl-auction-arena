-- ============================================================
-- T20 Auction Arena — Supabase Schema & Atomic Auction RPCs
-- Paste this entire script into your Supabase SQL Editor and run.
-- ============================================================

create table if not exists public.auction_rooms (
  code text primary key,
  host_id text not null,
  phase text not null default 'LOBBY' check (phase in ('LOBBY', 'AUCTION', 'FINISHED')),
  config jsonb not null,
  queue jsonb not null default '[]'::jsonb,
  unsold_queue jsonb not null default '[]'::jsonb,
  in_unsold_round boolean not null default false,
  current_index integer not null default 0,
  current_bid numeric(6,1) not null default 0,
  highest_bidder_id text,
  passed_team_ids jsonb not null default '[]'::jsonb,
  timer_ends_at timestamptz,
  sold_records jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_participants (
  id text primary key,
  room_code text not null references public.auction_rooms(code) on delete cascade,
  display_name text not null,
  franchise_id text not null,
  is_host boolean not null default false,
  is_bot boolean not null default false,
  purse_remaining numeric(6,1) not null,
  rtm_remaining integer not null default 1,
  bought_players jsonb not null default '[]'::jsonb,
  joined_at timestamptz not null default now(),
  unique (room_code, franchise_id)
);

create table if not exists public.room_bids (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.auction_rooms(code) on delete cascade,
  player_id text not null,
  team_id text not null,
  team_franchise text not null,
  bidder_name text not null,
  amount numeric(6,1) not null,
  is_rtm boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable Realtime on live tables
alter publication supabase_realtime add table public.auction_rooms;
alter publication supabase_realtime add table public.room_participants;
alter publication supabase_realtime add table public.room_bids;

-- Row Level Security (open room-code access for friend groups without mandatory auth)
alter table public.auction_rooms enable row level security;
alter table public.room_participants enable row level security;
alter table public.room_bids enable row level security;

create policy "rooms_read_write" on public.auction_rooms for all using (true) with check (true);
create policy "participants_read_write" on public.room_participants for all using (true) with check (true);
create policy "bids_read_write" on public.room_bids for all using (true) with check (true);

-- Atomic Bid Placement RPC: prevents simultaneous double-bids & resets server timestamp
create or replace function public.place_bid(
  p_room_code text,
  p_team_id text,
  p_player_id text,
  p_amount numeric,
  p_is_rtm boolean default false
)
returns jsonb
language plpgsql
as $$
declare
  v_room public.auction_rooms%rowtype;
  v_team public.room_participants%rowtype;
  v_timer_secs integer;
  v_new_end timestamptz;
begin
  select * into v_room
  from public.auction_rooms
  where code = p_room_code
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Room not found.');
  end if;

  if v_room.phase <> 'AUCTION' then
    return jsonb_build_object('ok', false, 'error', 'Auction is not live.');
  end if;

  if v_room.timer_ends_at is not null and now() > v_room.timer_ends_at + interval '1 second' then
    return jsonb_build_object('ok', false, 'error', 'Timer expired for this player.');
  end if;

  if v_room.highest_bidder_id = p_team_id and not p_is_rtm then
    return jsonb_build_object('ok', false, 'error', 'You are already leading.');
  end if;

  if p_is_rtm then
    if p_amount < v_room.current_bid then
      return jsonb_build_object('ok', false, 'error', 'RTM must match current bid.');
    end if;
  else
    if v_room.highest_bidder_id is not null and p_amount <= v_room.current_bid then
      return jsonb_build_object('ok', false, 'error', 'Price moved! Bid higher.');
    end if;
  end if;

  select * into v_team
  from public.room_participants
  where id = p_team_id and room_code = p_room_code
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Team not found.');
  end if;

  if p_amount > v_team.purse_remaining then
    return jsonb_build_object('ok', false, 'error', 'Insufficient purse.');
  end if;

  v_timer_secs := coalesce((v_room.config->>'timerSeconds')::integer, 10);
  v_new_end := now() + make_interval(secs => v_timer_secs);

  update public.auction_rooms
  set
    current_bid = p_amount,
    highest_bidder_id = p_team_id,
    timer_ends_at = v_new_end,
    updated_at = now()
  where code = p_room_code;

  if p_is_rtm then
    update public.room_participants
    set rtm_remaining = greatest(0, rtm_remaining - 1)
    where id = p_team_id;
  end if;

  insert into public.room_bids (
    room_code, player_id, team_id, team_franchise, bidder_name, amount, is_rtm
  ) values (
    p_room_code, p_player_id, p_team_id, v_team.franchise_id, v_team.display_name, p_amount, p_is_rtm
  );

  return jsonb_build_object(
    'ok', true,
    'amount', p_amount,
    'timer_ends_at', v_new_end
  );
end;
$$;

-- Atomic Finalize Player RPC: server verifies timer expired before hammering SOLD/UNSOLD
create or replace function public.finalize_current_player(
  p_room_code text,
  p_player_id text,
  p_next_base_price numeric,
  p_force boolean default false
)
returns jsonb
language plpgsql
as $$
declare
  v_room public.auction_rooms%rowtype;
  v_winner public.room_participants%rowtype;
  v_sold_records jsonb;
  v_unsold_queue jsonb;
  v_next_index integer;
  v_queue_len integer;
  v_in_unsold boolean;
  v_next_phase text;
  v_next_timer timestamptz;
  v_timer_secs integer;
  v_via text;
begin
  select * into v_room
  from public.auction_rooms
  where code = p_room_code
  for update;

  if not found or v_room.phase <> 'AUCTION' then
    return jsonb_build_object('ok', false, 'error', 'Auction not active.');
  end if;

  if not p_force and v_room.timer_ends_at is not null and now() < v_room.timer_ends_at then
    return jsonb_build_object('ok', false, 'error', 'Timer still running.');
  end if;

  v_sold_records := v_room.sold_records;
  v_unsold_queue := v_room.unsold_queue;

  if v_room.highest_bidder_id is not null then
    select * into v_winner
    from public.room_participants
    where id = v_room.highest_bidder_id and room_code = p_room_code
    for update;

    v_via := 'BID';
    update public.room_participants
    set
      purse_remaining = greatest(0, purse_remaining - v_room.current_bid),
      bought_players = bought_players || jsonb_build_array(
        jsonb_build_object(
          'playerId', p_player_id,
          'pricePaid', v_room.current_bid,
          'acquiredVia', v_via
        )
      )
    where id = v_winner.id;

    v_sold_records := v_sold_records || jsonb_build_array(
      jsonb_build_object(
        'playerId', p_player_id,
        'winnerTeamId', v_winner.id,
        'pricePaid', v_room.current_bid,
        'via', v_via
      )
    );
  else
    v_sold_records := v_sold_records || jsonb_build_array(
      jsonb_build_object(
        'playerId', p_player_id,
        'winnerTeamId', null,
        'pricePaid', 0,
        'via', 'UNSOLD'
      )
    );
    if not v_room.in_unsold_round and coalesce((v_room.config->>'unsoldRound')::boolean, true) then
      v_unsold_queue := v_unsold_queue || to_jsonb(p_player_id);
    end if;
  end if;

  v_next_index := v_room.current_index + 1;
  v_in_unsold := v_room.in_unsold_round;
  v_queue_len := case when v_in_unsold then jsonb_array_length(v_unsold_queue) else jsonb_array_length(v_room.queue) end;
  v_next_phase := 'AUCTION';
  v_timer_secs := coalesce((v_room.config->>'timerSeconds')::integer, 10);

  if v_next_index >= v_queue_len then
    if not v_in_unsold and jsonb_array_length(v_unsold_queue) > 0 then
      v_in_unsold := true;
      v_next_index := 0;
    else
      v_next_phase := 'FINISHED';
    end if;
  end if;

  v_next_timer := case when v_next_phase = 'AUCTION' then now() + make_interval(secs => v_timer_secs) else null end;

  update public.auction_rooms
  set
    phase = v_next_phase,
    sold_records = v_sold_records,
    unsold_queue = v_unsold_queue,
    in_unsold_round = v_in_unsold,
    current_index = v_next_index,
    current_bid = p_next_base_price,
    highest_bidder_id = null,
    passed_team_ids = '[]'::jsonb,
    timer_ends_at = v_next_timer,
    updated_at = now()
  where code = p_room_code;

  return jsonb_build_object(
    'ok', true,
    'phase', v_next_phase,
    'winner_team_id', v_room.highest_bidder_id,
    'price_paid', v_room.current_bid
  );
end;
$$;
