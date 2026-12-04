import { useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { AvatarMesh } from '../avatar/components/AvatarScene3D';
import { DEFAULT_AVATAR_LOADOUT, getAvatarLoadout, type AvatarLoadout } from '../sustainability/sustainabilityService';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

type MessageRow = { id: string; sender_id: string; recipient_id: string; body: string; created_at: string };
type Props = { friendId: string; friendName: string; friendLoadout?: AvatarLoadout; myId: string; onClose: () => void };

const EMOTES = [
  { id: 'wave', label: 'Wave', icon: '👋', line: 'sends you a friendly wave' },
  { id: 'celebrate', label: 'Celebrate', icon: '🎉', line: 'celebrates with you' },
  { id: 'walk', label: 'Walk', icon: '🚶', line: 'starts exploring with you' },
  { id: 'idle', label: 'Relax', icon: '🌿', line: 'takes a relaxing moment' },
] as const;

export function FriendHangout({ friendId, friendName, friendLoadout, myId, onClose }: Props) {
  const [myLoadout, setMyLoadout] = useState<AvatarLoadout>(DEFAULT_AVATAR_LOADOUT);
  const [friendMotion, setFriendMotion] = useState('wave');
  const [myMotion, setMyMotion] = useState('wave');
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const friendAvatar = useMemo(() => ({ ...(friendLoadout ?? DEFAULT_AVATAR_LOADOUT), animation: friendMotion }), [friendLoadout, friendMotion]);
  const myAvatar = useMemo(() => ({ ...myLoadout, animation: myMotion }), [myLoadout, myMotion]);

  const loadMessages = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoadingMessages(false); return; }
    const { data, error } = await supabase.from('friend_messages').select('id,sender_id,recipient_id,body,created_at')
      .or(`and(sender_id.eq.${myId},recipient_id.eq.${friendId}),and(sender_id.eq.${friendId},recipient_id.eq.${myId})`)
      .order('created_at', { ascending: true }).limit(100);
    if (error) { setNotice(error.message.includes('friend_messages') ? 'Apply the friend chat migration to enable persistent messages.' : error.message); }
    else setMessages((data ?? []) as MessageRow[]);
    setLoadingMessages(false);
  }, [friendId, myId]);

  useEffect(() => {
    let alive = true;
    getAvatarLoadout(myId).then((loadout) => { if (alive) setMyLoadout(loadout); }).catch(() => undefined);
    void loadMessages();
    const timer = window.setInterval(() => { void loadMessages(); }, 5000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [myId, loadMessages]);

  const sendMessage = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    if (!isSupabaseConfigured || !supabase) {
      const previewMessage: MessageRow = { id: `preview-${Date.now()}`, sender_id: myId, recipient_id: friendId, body, created_at: new Date().toISOString() };
      setMessages((current) => [...current, previewMessage]);
      setNotice('Preview chat: this message is visible only in this browser session. Connect Supabase for delivery to your friend.');
      setDraft('');
      return;
    }
    setSending(true);
    const { error } = await supabase.from('friend_messages').insert({ sender_id: myId, recipient_id: friendId, body });
    if (error) setNotice(error.message);
    else { setDraft(''); await loadMessages(); }
    setSending(false);
  };

  const triggerEmote = (id: typeof EMOTES[number]['id']) => {
    setMyMotion(id); setFriendMotion(id);
    const emote = EMOTES.find((item) => item.id === id);
    setNotice(`Your avatars ${emote?.line ?? 'interact'}.`);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={`Hang out with ${friendName}`}>
      <section className="w-full max-w-5xl overflow-hidden rounded-3xl border border-emerald-300/25 bg-[#07150f] shadow-2xl">
        <header className="flex items-center justify-between border-b border-emerald-300/15 px-5 py-4">
          <div><div className="text-[10px] font-bold uppercase tracking-[.22em] text-emerald-300">REVERY SOCIAL SPACE</div><h2 className="mt-1 text-xl font-extrabold text-white">Hang out with {friendName}</h2><p className="text-xs text-slate-400">Meet as your saved 3D avatars, send emotes and chat</p></div>
          <button onClick={onClose} className="rounded-xl border border-white/15 p-2 text-slate-200 hover:bg-white/10" aria-label="Close hangout"><X size={18} /></button>
        </header>
        <div className="grid gap-4 p-4 lg:grid-cols-[1.35fr_.85fr]">
          <div className="overflow-hidden rounded-2xl border border-emerald-400/15 bg-[radial-gradient(ellipse_at_50%_15%,#24533b,#0b2118_58%,#07120e)]">
            <div className="flex items-center justify-between px-4 pt-3"><span className="text-[10px] font-bold uppercase tracking-widest text-emerald-200">Avatar meetup</span><span className="rounded-full bg-emerald-300/10 px-2 py-1 text-[10px] text-emerald-200">Private friend space</span></div>
            <div className="grid grid-cols-2 gap-2 px-3 pt-3">
              <div className="text-center"><div className="text-xs font-bold text-white">You</div><div className="text-[10px] text-emerald-200">Your saved avatar</div></div>
              <div className="text-center"><div className="text-xs font-bold text-white">{friendName}</div><div className="text-[10px] text-emerald-200">Friend avatar</div></div>
            </div>
            <div className="grid h-[310px] grid-cols-2">
              {[myAvatar, friendAvatar].map((loadout, index) => <div key={index} className="min-w-0"><Canvas camera={{ position: [0, 1.5, 3.9], fov: 36 }} dpr={[1, 1.5]}><ambientLight intensity={1.25} /><directionalLight position={[2, 4, 3]} intensity={2} /><directionalLight position={[-3, 2, -2]} intensity={0.65} color="#8df5bf" /><group position={[0, -1.05, 0]} scale={0.82}><AvatarMesh loadout={loadout} /></group></Canvas></div>)}
            </div>
            <div className="border-t border-emerald-300/10 p-3"><div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white"><Sparkles size={14} className="text-emerald-300" /> Avatar interactions</div><div className="grid grid-cols-4 gap-2">{EMOTES.map((emote) => <button key={emote.id} onClick={() => triggerEmote(emote.id)} className="rounded-xl border border-emerald-300/20 bg-emerald-300/5 px-2 py-2 text-center text-[11px] text-emerald-100 hover:bg-emerald-300/15"><span className="block text-lg">{emote.icon}</span>{emote.label}</button>)}</div></div>
          </div>
          <div className="flex min-h-[420px] flex-col rounded-2xl border border-slate-700/80 bg-slate-950/70">
            <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3"><MessageCircle size={16} className="text-emerald-300" /><div><div className="text-sm font-bold text-white">Friend chat</div><div className="text-[10px] text-slate-400">Direct messages with {friendName}</div></div></div>
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {!isSupabaseConfigured && <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-[11px] text-amber-100">Preview mode. Messages in this preview stay in this browser session. Connect Supabase to send and receive messages with another account.</div>}
              {loadingMessages ? <p className="text-xs text-slate-500">Loading conversation…</p> : messages.length === 0 ? <div className="py-8 text-center"><div className="text-3xl">💬</div><p className="mt-2 text-xs text-slate-400">Say hello and start your friendship conversation.</p></div> : messages.map((message) => <div key={message.id} className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs ${message.sender_id === myId ? 'ml-auto bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-100'}`}><p>{message.body}</p><div className={`mt-1 text-[9px] ${message.sender_id === myId ? 'text-emerald-950/70' : 'text-slate-400'}`}>{new Date(message.created_at).toLocaleString()}</div></div>)}
            </div>
            {notice && <div className="border-t border-slate-800 px-3 py-2 text-[10px] text-amber-200">{notice}</div>}
            <form className="flex gap-2 border-t border-slate-800 p-3" onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}><input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} placeholder="Write a message…" className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400" /><button type="submit" disabled={!draft.trim() || sending} className="rounded-xl bg-emerald-400 px-3 text-slate-950 disabled:opacity-40" aria-label="Send message"><Send size={15} /></button></form>
          </div>
        </div>
      </section>
    </div>
  );
}
