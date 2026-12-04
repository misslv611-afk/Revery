import { useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { AvatarMesh } from '../avatar/components/AvatarScene3D';
import { EcosystemIsland3D } from '../ecosystem/components/EcosystemIsland3D';
import { FriendHangout } from './FriendHangout';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Search,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, SectionTitle } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import {
  claimChallengeReward,
  getCommunityData,
  getWalletAndTransactions,
  respondFriendRequest,
  sendFriendRequest,
  getEcosystemBattles,
  getFriendEcosystem,
  getEcosystemBattleScores,
  inviteEcosystemBattle,
  respondEcosystemBattle,
  DEFAULT_AVATAR_LOADOUT,
} from '../sustainability/sustainabilityService';
import type {
  CommunityChallenge,
  FriendshipRecord,
  LeaderboardEntry,
  EcosystemBattle,
  PlacedEcosystemItem,
} from '../sustainability/types';

function FriendCharacter({ loadout }: { loadout?: typeof DEFAULT_AVATAR_LOADOUT }) {
  return <div className="h-24 w-24 overflow-hidden rounded-2xl border border-emerald-300/20 bg-gradient-to-b from-emerald-900/50 to-slate-950/80">
    <Canvas camera={{ position: [0, 1.65, 3.7], fov: 34 }} dpr={[1, 1.4]}>
      <ambientLight intensity={1.15} /><directionalLight position={[2, 4, 3]} intensity={1.8} />
      <group position={[0, -0.9, 0]} scale={0.72}><AvatarMesh loadout={loadout ?? DEFAULT_AVATAR_LOADOUT} /></group>
    </Canvas>
  </div>;
}

export function CommunityView() {
  const { activeUserId, activeProfile } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [directory, setDirectory] = useState<
    Array<{
      id: string;
      full_name: string;
      university_email: string;
      vehicle_model: string;
      total_co2_saved_kg: number;
      completed_rides_count: number;
    }>
  >([]);
  const [challenges, setChallenges] = useState<CommunityChallenge[]>([]);
  const [groveBattles, setGroveBattles] = useState<EcosystemBattle[]>([]);
  const [groveScores, setGroveScores] = useState<Record<string, number>>({});
  const [viewingGrove, setViewingGrove] = useState<{ name: string; island_theme: string; items: PlacedEcosystemItem[] } | null>(null);
  const [hangingOutWith, setHangingOutWith] = useState<{ id: string; name: string; loadout?: typeof DEFAULT_AVATAR_LOADOUT } | null>(null);
  const [myCo2, setMyCo2] = useState<number>(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    if (!activeUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [comm, walletRes, battleRows] = await Promise.all([
        getCommunityData(activeUserId),
        getWalletAndTransactions(activeUserId),
        getEcosystemBattles(activeUserId).catch(() => []),
      ]);
      setLeaderboard(comm.leaderboard);
      setFriendships(comm.friendships);
      setDirectory(comm.directory);
      setChallenges(comm.challenges);
      setGroveBattles(battleRows as EcosystemBattle[]);
      setGroveScores(await getEcosystemBattleScores(battleRows as EcosystemBattle[]).catch(() => ({})));
      setMyCo2(walletRes.stats.co2_kg);
    } finally {
      setLoading(false);
    }
  }, [activeUserId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const incomingPending = friendships.filter(
    (f) => f.status === 'pending' && f.addressee_id === activeUserId
  );
  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');
  const connectedIds = new Set(
    friendships.flatMap((f) => [f.requester_id, f.addressee_id])
  );

  const filteredDirectory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return directory.filter((u) => {
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.university_email.toLowerCase().includes(q) ||
        u.vehicle_model.toLowerCase().includes(q)
      );
    });
  }, [directory, searchTerm]);

  const impactComparisonData = useMemo(() => {
    const rows = [
      {
        name: activeProfile?.full_name.split(' ')[0] || 'You',
        co2Kg: Number(myCo2.toFixed(2)),
      },
      ...acceptedFriends.slice(0, 4).map((f) => ({
        name: (f.other_user?.full_name || 'Friend').split(' ')[0],
        co2Kg: Number((f.other_user?.total_co2_saved_kg ?? 0).toFixed(2)),
      })),
    ];
    return rows;
  }, [activeProfile, myCo2, acceptedFriends]);

  const handleSendFriend = async (targetId: string, name: string) => {
    if (!activeUserId) return;
    setBusyId(targetId);
    setBanner(null);
    try {
      await sendFriendRequest(activeUserId, targetId);
      setBanner({ type: 'success', text: `Friend request sent to ${name}.` });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Request failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (id: string, decision: 'accepted' | 'rejected') => {
    if (!activeUserId) return;
    setBusyId(id);
    setBanner(null);
    try {
      await respondFriendRequest(activeUserId, id, decision);
      setBanner({
        type: 'success',
        text: decision === 'accepted' ? 'Friend request accepted!' : 'Friend request declined.',
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleVisitGrove = async (friendId: string, friendName: string) => {
    try {
      const grove = await getFriendEcosystem(friendId);
      setViewingGrove({ name: friendName, ...grove });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Could not load this grove.' });
    }
  };

  const handleGroveInvite = async (friendId: string, friendName: string) => {
    if (!activeUserId) return;
    setBusyId(`grove-${friendId}`); setBanner(null);
    try {
      await inviteEcosystemBattle(activeUserId, friendId);
      setBanner({ type: 'success', text: `Grove Duel invitation sent to ${friendName}.` });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Grove invite failed.' });
    } finally { setBusyId(null); }
  };

  const handleGroveResponse = async (battleId: string, accept: boolean) => {
    if (!activeUserId) return;
    setBusyId(battleId); setBanner(null);
    try {
      await respondEcosystemBattle(activeUserId, battleId, accept);
      setBanner({ type: 'success', text: accept ? 'Grove Duel accepted. Grow your biodiversity collection!' : 'Grove Duel declined.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Could not update Grove Duel.' });
    } finally { setBusyId(null); }
  };

  const handleClaimChallenge = async (ch: CommunityChallenge) => {
    if (!activeUserId) return;
    setBusyId(ch.id);
    setBanner(null);
    try {
      const coins = await claimChallengeReward(activeUserId, ch.id);
      setBanner({
        type: 'success',
        text: `Claimed +${coins} Revery demo coins for "${ch.title}"!`,
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Claim failed.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
          <Users className="h-3.5 w-3.5" />
          Member 4 • Community &amp; Eco Impact
        </span>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Revery Commuter Community
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Connect with campus riders, compare CO₂ savings, climb the sustainability leaderboard, and complete collaborative missions.
        </p>
      </div>

      {banner && (
        <div
          className={`mb-5 flex items-start gap-2 rounded-2xl border p-3.5 text-xs ${
            banner.type === 'success'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-100'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {loading ? (
        <Card>
          <p className="text-xs text-slate-400">Loading community data...</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Friends & Search */}
          <div className="space-y-6 lg:col-span-6">
            <Card>
              <SectionTitle
                title="Find Campus Commuters"
                subtitle="Search users and send friend requests"
              />
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name, campus email, or EV model..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-2.5">
                {filteredDirectory.map((person) => {
                  const connected = connectedIds.has(person.id);
                  return (
                    <div
                      key={person.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-white">{person.full_name}</div>
                        <div className="text-[11px] text-slate-400">
                          {person.vehicle_model} • {person.total_co2_saved_kg.toFixed(1)} kg CO₂ saved
                        </div>
                      </div>
                      {connected ? (
                        <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300">
                          Connected / Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === person.id}
                          onClick={() => handleSendFriend(person.id, person.full_name)}
                          className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Add Friend
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Incoming Requests & Friends List */}
            <Card>
              <SectionTitle
                title={`Friends (${acceptedFriends.length})`}
                subtitle={`${incomingPending.length} pending incoming request(s)`}
              />

              {incomingPending.length > 0 && (
                <div className="mb-4 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    Incoming Requests
                  </div>
                  {incomingPending.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs"
                    >
                      <span className="font-semibold text-white">
                        {req.other_user?.full_name || 'Commuter'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleRespond(req.id, 'rejected')}
                          className="rounded-lg border border-rose-500/40 p-1.5 text-rose-200 hover:bg-rose-500/20"
                          aria-label="Reject friend request"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleRespond(req.id, 'accepted')}
                          className="rounded-lg bg-emerald-500 p-1.5 text-slate-950 hover:bg-emerald-400"
                          aria-label="Accept friend request"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {acceptedFriends.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No friends connected yet. Send a request above to compare environmental impact!
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {acceptedFriends.map((f) => (
                    <div key={f.id} className="friend-grove-card rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-950/55 to-slate-950/80 p-3 text-xs">
                      <div className="flex items-center gap-3">
                        <FriendCharacter loadout={f.other_user?.avatar_loadout} />
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">{f.other_user?.full_name}</div>
                          <div className="mt-1 text-[11px] text-slate-400">{f.other_user?.completed_rides_count ?? 0} shared rides</div>
                          <div className="mt-1 font-semibold text-emerald-300">{(f.other_user?.total_co2_saved_kg ?? 0).toFixed(1)} kg CO₂ saved</div>
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <button type="button" disabled={!f.other_user?.id} onClick={() => setHangingOutWith({ id: f.other_user?.id || '', name: f.other_user?.full_name || 'Friend', loadout: f.other_user?.avatar_loadout })} className="rounded-xl border border-fuchsia-300/25 bg-fuchsia-400/10 px-2 py-2 font-bold text-fuchsia-100 hover:bg-fuchsia-400/20 disabled:opacity-50">Hang out</button>
                        <button type="button" onClick={() => handleVisitGrove(f.other_user?.id || '', f.other_user?.full_name || 'Friend')} className="rounded-xl border border-sky-300/25 bg-sky-400/10 px-2 py-2 font-bold text-sky-100 hover:bg-sky-400/20">Visit Grove</button>
                        <button type="button" disabled={busyId === `grove-${f.other_user?.id}`} onClick={() => handleGroveInvite(f.other_user?.id || '', f.other_user?.full_name || 'friend')} className="rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-2 py-2 font-bold text-emerald-100 hover:bg-emerald-400/20 disabled:opacity-50">Grove Duel</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <SectionTitle title="Grove Duels" subtitle="Friendly biodiversity challenges between connected ecosystems" action={<Trophy className="h-4 w-4 text-amber-300" />} />
              {groveBattles.length === 0 ? <p className="text-xs text-slate-400">No grove battles yet. Challenge a connected friend to unlock five different plant species over seven days.</p> : <div className="space-y-2">{groveBattles.map((battle) => {
                const incoming = battle.opponent_id === activeUserId && battle.status === 'pending';
                const otherId = battle.challenger_id === activeUserId ? battle.opponent_id : battle.challenger_id;
                const otherName = acceptedFriends.find((f) => f.other_user?.id === otherId)?.other_user?.full_name || 'Friend';
                return <div key={battle.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-slate-900/70 p-3 text-xs"><div><strong className="text-white">{incoming ? `${otherName} challenged your grove` : `Grove Duel with ${otherName}`}</strong><div className="mt-1 text-slate-400">Grove species: {(activeUserId ? groveScores[activeUserId] ?? 0 : 0)} / {groveScores[otherId] ?? 0} · goal {battle.target_species} · ends {new Date(battle.ends_at).toLocaleDateString()}</div></div>{incoming ? <div className="flex gap-2"><button onClick={() => handleGroveResponse(battle.id,false)} className="rounded-lg border border-rose-400/30 px-3 py-1.5 text-rose-200">Decline</button><button onClick={() => handleGroveResponse(battle.id,true)} className="rounded-lg bg-emerald-400 px-3 py-1.5 font-bold text-slate-950">Accept</button></div> : <span className="rounded-full bg-emerald-400/10 px-3 py-1 font-bold capitalize text-emerald-200">{battle.status}</span>}</div>;
              })}</div>}
            </Card>

            {/* Friends Impact Comparison Chart */}
            <Card>
              <SectionTitle
                title="Environmental Impact Comparison"
                subtitle="Estimated CO₂ saved (kg) vs connected friends"
              />
              <div className="h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={impactComparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#1e293b',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="co2Kg" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Right Column: Leaderboard & Weekly Challenges */}
          <div className="space-y-6 lg:col-span-6">
            <Card>
              <SectionTitle
                title="Sustainability Leaderboard"
                subtitle="Ranked by Eco Points & estimated CO₂ saved"
                action={<Trophy className="h-4 w-4 text-amber-400" />}
              />
              <div className="space-y-2.5">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.user_id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs ${
                      entry.user_id === activeUserId
                        ? 'border-emerald-500/45 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-900/75'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg font-bold ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                              ? 'bg-slate-300 text-slate-950'
                              : idx === 2
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-white">
                          {entry.full_name}
                          {entry.user_id === activeUserId ? ' (You)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {entry.completed_rides_count} rides • {entry.total_co2_saved_kg.toFixed(1)} kg CO₂
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono font-bold text-emerald-300">
                      {entry.eco_points} pts
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <SectionTitle
                title="Weekly Challenges & Collaborative Missions"
                subtitle="Claim Member 3 bonus coins when targets are met"
              />
              <div className="space-y-3">
                {challenges.map((ch) => {
                  const prog = ch.user_progress ?? 0;
                  const pct = Math.min(100, Math.round((prog / ch.target_value) * 100));
                  const canClaim = prog >= ch.target_value && !ch.reward_claimed;
                  return (
                    <div
                      key={ch.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">{ch.title}</span>
                            {ch.is_collaborative && (
                              <span className="rounded bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300">
                                Collaborative
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">{ch.description}</p>
                        </div>
                        <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-300">
                          +{ch.reward_coins} coins
                        </span>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          Progress: {prog.toFixed(1)} / {ch.target_value} ({pct}%)
                        </span>
                        {ch.reward_claimed ? (
                          <span className="font-semibold text-emerald-300">Reward Claimed ✓</span>
                        ) : canClaim ? (
                          <button
                            type="button"
                            disabled={busyId === ch.id}
                            onClick={() => handleClaimChallenge(ch)}
                            className="rounded-lg bg-emerald-500 px-3 py-1 font-semibold text-slate-950 hover:bg-emerald-400"
                          >
                            Claim +{ch.reward_coins}c
                          </button>
                        ) : (
                          <span className="text-slate-500">Keep riding to unlock</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}
      {hangingOutWith && activeUserId && (
        <FriendHangout friendId={hangingOutWith.id} friendName={hangingOutWith.name} friendLoadout={hangingOutWith.loadout} myId={activeUserId} onClose={() => setHangingOutWith(null)} />
      )}
      {viewingGrove && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={`${viewingGrove.name}'s ecosystem`}>
          <div className="w-full max-w-3xl rounded-3xl border border-emerald-300/25 bg-slate-950 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between"><div><div className="text-[10px] font-bold uppercase tracking-[.2em] text-emerald-300">Friend ecosystem</div><h2 className="text-lg font-bold text-white">{viewingGrove.name}&apos;s Grove</h2></div><button onClick={() => setViewingGrove(null)} className="rounded-xl border border-white/15 px-3 py-2 text-sm text-white">Close</button></div>
            <EcosystemIsland3D items={viewingGrove.items} islandTheme={viewingGrove.island_theme} heightClassName="h-[55vh]" />
            <p className="mt-2 text-[11px] text-slate-400">A live view of the friend&apos;s saved virtual ecosystem. Plant counts and physical-world planting are separate.</p>
          </div>
        </div>
      )}
    </div>
  );
}
