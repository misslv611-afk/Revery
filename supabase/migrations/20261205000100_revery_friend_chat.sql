-- Revery private one-to-one friend messaging.
-- Apply this migration in the Supabase SQL editor or through Supabase CLI.
create table if not exists public.friend_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  constraint friend_messages_no_self_message check (sender_id <> recipient_id)
);

create index if not exists friend_messages_conversation_created_idx
  on public.friend_messages (sender_id, recipient_id, created_at desc);
create index if not exists friend_messages_recipient_created_idx
  on public.friend_messages (recipient_id, created_at desc);

alter table public.friend_messages enable row level security;

drop policy if exists "Friends can read their messages" on public.friend_messages;
create policy "Friends can read their messages"
  on public.friend_messages for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "Users can send messages to accepted friends" on public.friend_messages;
create policy "Users can send messages to accepted friends"
  on public.friend_messages for insert to authenticated
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = auth.uid() and f.addressee_id = recipient_id)
          or (f.addressee_id = auth.uid() and f.requester_id = recipient_id)
        )
    )
  );

grant select, insert on public.friend_messages to authenticated;
