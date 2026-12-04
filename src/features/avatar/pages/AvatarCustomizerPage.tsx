import { useEffect, useState } from 'react';
import { CheckCircle2, Palette, Save, Shuffle, Sparkles, User } from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import {
  ACCESSORIES,
  ANIMATIONS,
  HAIR_COLORS,
  HAIRSTYLES,
  OUTFIT_COLORS,
  OUTFITS,
  SHOES,
  SKIN_TONES,
} from '../avatarCatalog';
import { useAvatarStore } from '../avatarStore';
import { AvatarScene3D } from '../components/AvatarScene3D';

type CustomizerTab = 'identity' | 'style' | 'accessories' | 'animation';

export function AvatarCustomizerPage() {
  const { activeUserId } = useAuth();
  const { loadout, loading, saving, dirty, loadForUser, updateField, randomize, saveForUser } =
    useAvatarStore();

  const [tab, setTab] = useState<CustomizerTab>('identity');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (activeUserId) {
      loadForUser(activeUserId);
    }
  }, [activeUserId, loadForUser]);

  const handleSave = async () => {
    if (!activeUserId) return;
    setStatusMsg(null);
    await saveForUser(activeUserId);
    setStatusMsg('3D Avatar loadout saved to your Revery profile.');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Member 2 • 3D Avatar Studio
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Customize Your Revery Avatar
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Style male or female silhouettes, campus outfits, hairstyles, shoes, accessories, and real-time 3D animations.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={randomize}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
          >
            <Shuffle className="h-3.5 w-3.5 text-teal-400" />
            Randomize
          </button>
          <button
            type="button"
            disabled={saving || !activeUserId}
            onClick={handleSave}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : dirty ? 'Save Avatar' : 'Saved'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <AvatarScene3D loadout={loadout} heightClassName="h-[460px] lg:h-[560px]" />
        </div>

        <div className="revery-card rounded-2xl p-5 lg:col-span-6">
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-900/90 p-1 sm:grid-cols-4">
            {[
              { id: 'identity', label: 'Body & Hair', icon: User },
              { id: 'style', label: 'Outfits', icon: Palette },
              { id: 'accessories', label: 'Gear & Shoes', icon: Sparkles },
              { id: 'animation', label: 'Animation', icon: Sparkles },
            ].map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as CustomizerTab)}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  tab === id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="text-xs text-slate-400">Loading avatar loadout...</p>
          ) : (
            <div className="space-y-5">
              {tab === 'identity' && (
                <>
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-200">
                      Avatar Base Silhouette
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {(['female', 'male'] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => updateField('gender', g)}
                          className={`rounded-xl border px-4 py-3 text-xs font-semibold capitalize transition ${
                            loadout.gender === g
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {g} Avatar
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-200">
                      Skin Tone
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                      {SKIN_TONES.map((tone) => (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => updateField('skin_tone', tone.hex)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                            loadout.skin_tone === tone.hex
                              ? 'border-emerald-400 bg-emerald-500/10 text-white'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300'
                          }`}
                        >
                          <span
                            className="h-4 w-4 rounded-full border border-white/30"
                            style={{ backgroundColor: tone.hex }}
                          />
                          {tone.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-200">
                      Hairstyle
                    </label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {HAIRSTYLES.map((hs) => (
                        <button
                          key={hs.id}
                          type="button"
                          onClick={() => updateField('hairstyle', hs.id)}
                          className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                            loadout.hairstyle === hs.id
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300'
                          }`}
                        >
                          {hs.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-200">
                      Hair Color
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_COLORS.map((hc) => (
                        <button
                          key={hc.id}
                          type="button"
                          onClick={() => updateField('hair_color', hc.hex)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                            loadout.hair_color === hc.hex
                              ? 'border-emerald-400 bg-emerald-500/10 text-white'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/20"
                            style={{ backgroundColor: hc.hex }}
                          />
                          {hc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {tab === 'style' && (
                <>
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-200">
                      Team Sketch &amp; Reference Outfits
                    </label>
                    <div className="space-y-2">
                      {OUTFITS.map((outfit) => (
                        <button
                          key={outfit.id}
                          type="button"
                          onClick={() => updateField('outfit', outfit.id)}
                          className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-xs transition ${
                            loadout.outfit === outfit.id
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span className="font-semibold">{outfit.label}</span>
                          <span className="text-[11px] text-slate-400">{outfit.refNote}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-200">
                      Outfit Palette
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {OUTFIT_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => updateField('outfit_color', c.hex)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                            loadout.outfit_color === c.hex
                              ? 'border-emerald-400 bg-emerald-500/10 text-white'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300'
                          }`}
                        >
                          <span
                            className="h-4 w-4 rounded-full border border-white/25"
                            style={{ backgroundColor: c.hex }}
                          />
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {tab === 'accessories' && (
                <>
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-200">
                      Footwear
                    </label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {SHOES.map((shoe) => (
                        <button
                          key={shoe.id}
                          type="button"
                          onClick={() => updateField('shoes', shoe.id)}
                          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                            loadout.shoes === shoe.id
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-sm border border-white/25"
                            style={{ backgroundColor: shoe.color }}
                          />
                          {shoe.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-200">
                      Commuter Accessories
                    </label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {ACCESSORIES.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => updateField('accessory', acc.id)}
                          className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium ${
                            loadout.accessory === acc.id
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-700 bg-slate-900/70 text-slate-300'
                          }`}
                        >
                          {acc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {tab === 'animation' && (
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-200">
                    Character Animation Preview (Mixamo-Compatible States)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {ANIMATIONS.map((anim) => (
                      <button
                        key={anim.id}
                        type="button"
                        onClick={() => updateField('animation', anim.id)}
                        className={`rounded-xl border px-4 py-3 text-xs font-semibold transition ${
                          loadout.animation === anim.id
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                            : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {anim.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
