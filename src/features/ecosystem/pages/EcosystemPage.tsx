import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Coins,
  HeartHandshake,
  Plus,
  RotateCw,
  Save,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import { getWalletAndTransactions } from '../../sustainability/sustainabilityService';
import { EcosystemIsland3D, ISLAND_THEMES } from '../components/EcosystemIsland3D';
import { useEcosystemStore } from '../ecosystemStore';

export function EcosystemPage() {
  const { activeUserId } = useAuth();
  const {
    catalog,
    inventory,
    items,
    islandTheme,
    ledger,
    selectedInstanceId,
    activePlacementPlantId,
    loading,
    saving,
    dirty,
    loadForUser,
    setIslandTheme,
    selectInstance,
    setActivePlacementPlantId,
    placeItemAt,
    moveItem,
    rotateItem,
    scaleItem,
    removeItem,
    saveLayout,
    unlockWithCoins,
    buySpecialPlantSimulated,
  } = useEcosystemStore();

  const [coinBalance, setCoinBalance] = useState<number>(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const refreshWallet = async () => {
    if (!activeUserId) return;
    const w = await getWalletAndTransactions(activeUserId);
    setCoinBalance(w.wallet.balance);
  };

  useEffect(() => {
    if (activeUserId) {
      loadForUser(activeUserId, true);
      refreshWallet();
    }
  }, [activeUserId]);

  const unlockedSet = useMemo(() => new Set(inventory.map((i) => i.plant_id)), [inventory]);
  const selectedItem = items.find((i) => i.instanceId === selectedInstanceId) ?? null;
  const activePlacementPlant = catalog.find((p) => p.id === activePlacementPlantId) ?? null;

  const standardPlants = catalog.filter((p) => !p.is_special);
  const specialPlants = catalog.filter((p) => p.is_special);

  const handleUnlock = async (plantId: string, name: string) => {
    if (!activeUserId) return;
    setBusyId(plantId);
    setBanner(null);
    try {
      await unlockWithCoins(activeUserId, plantId);
      await refreshWallet();
      setBanner({
        type: 'success',
        text: `${name} unlocked with Revery coins! Click on the 3D island to place it.`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Unlock failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSimulatedPurchase = async (plantId: string, name: string) => {
    if (!activeUserId) return;
    setBusyId(plantId);
    setBanner(null);
    try {
      const record = await buySpecialPlantSimulated(activeUserId, plantId);
      setBanner({
        type: 'success',
        text: `Simulated purchase complete for ${name}: $${record.contribution_received_usd.toFixed(
          2
        )} (${record.contribution_percent}%) recorded in the Simulated Planting Fund. Click the island to place it!`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Purchase failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSave = async () => {
    if (!activeUserId) return;
    setBanner(null);
    await saveLayout(activeUserId);
    setBanner({ type: 'success', text: 'Your 3D island ecosystem design has been saved.' });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Member 2 • 3D Virtual Ecosystem
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            My Living Eco Island
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Unlock native trees, flowers, ponds, and decorations with earned Revery coins, arrange your 3D sanctuary, and support simulated real-world planting drives.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200">
            <Coins className="h-4 w-4 text-amber-400" />
            {coinBalance} Revery Coins
          </div>
          <button
            type="button"
            disabled={saving || !activeUserId}
            onClick={handleSave}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : dirty ? 'Save Island' : 'Saved'}
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`mb-5 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 3D Island Canvas & Repositioning Controls */}
        <div className="space-y-4 lg:col-span-7">
          <EcosystemIsland3D
            items={items}
            islandTheme={islandTheme}
            selectedInstanceId={selectedInstanceId}
            activePlacementName={activePlacementPlant?.name ?? null}
            onSelectInstance={selectInstance}
            onPlaceAt={placeItemAt}
            heightClassName="h-[440px] lg:h-[520px]"
          />

          <div className="revery-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div>
              <div className="text-xs font-semibold text-white">Island Biome Theme</div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {Object.entries(ISLAND_THEMES).map(([key, t]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIslandTheme(key)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                      islandTheme === key
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedItem ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-amber-300">
                  {selectedItem.name}
                </span>
                <button
                  type="button"
                  onClick={() => moveItem(selectedItem.instanceId, 0, -0.4)}
                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-emerald-400"
                  title="Move North"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(selectedItem.instanceId, 0, 0.4)}
                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-emerald-400"
                  title="Move South"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(selectedItem.instanceId, -0.4, 0)}
                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-emerald-400"
                  title="Move West"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(selectedItem.instanceId, 0.4, 0)}
                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-emerald-400"
                  title="Move East"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => rotateItem(selectedItem.instanceId, Math.PI / 6)}
                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-emerald-400"
                  title="Rotate"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scaleItem(selectedItem.instanceId, 0.15)}
                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-emerald-400"
                  title="Scale Up"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scaleItem(selectedItem.instanceId, -0.15)}
                  className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-emerald-400"
                  title="Scale Down"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(selectedItem.instanceId)}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                  title="Remove from Island"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Click any placed plant or prop on the 3D island to reposition, rotate, or resize it.
              </p>
            )}
          </div>
        </div>

        {/* Right: Unlockable Catalog & Special Contribution Collection */}
        <div className="space-y-5 lg:col-span-5">
          <div className="revery-card rounded-2xl p-4">
            <h2 className="text-sm font-bold text-white">
              Island Flora &amp; Props (Unlock with Revery Coins)
            </h2>
            <p className="mb-3 text-xs text-slate-400">
              {loading ? 'Loading catalog...' : 'Unlock items with coins, then click Place to drop on your island.'}
            </p>

            <div className="max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
              {standardPlants.map((plant) => {
                const isUnlocked = unlockedSet.has(plant.id);
                const isPlacing = activePlacementPlantId === plant.id;
                return (
                  <div
                    key={plant.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{plant.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] capitalize text-slate-300">
                          {plant.category}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{plant.description}</p>
                    </div>

                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={() =>
                          setActivePlacementPlantId(isPlacing ? null : plant.id)
                        }
                        className={`flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          isPlacing
                            ? 'bg-amber-400 text-slate-950'
                            : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {isPlacing ? 'Click Island' : 'Place'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === plant.id}
                        onClick={() => handleUnlock(plant.id, plant.name)}
                        className="flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                      >
                        <Coins className="h-3.5 w-3.5" />
                        {plant.coin_cost}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Special Real-Money Contribution Collection (Simulated) */}
          <div className="revery-card rounded-2xl border-emerald-500/25 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-white">
                <HeartHandshake className="h-4 w-4 text-emerald-400" />
                Special Real-World Planting Collection
              </h2>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                Simulated Checkout
              </span>
            </div>
            <p className="mt-1 mb-3 text-[11px] text-slate-400">
              Each special sapling displays its exact simulated contribution percentage allocated to real-world planting records in Member 3&apos;s ledger.
            </p>

            <div className="space-y-2.5">
              {specialPlants.map((sp) => {
                const isUnlocked = unlockedSet.has(sp.id);
                const contribUsd = ((sp.real_price_usd * sp.contribution_percent) / 100).toFixed(2);
                return (
                  <div
                    key={sp.id}
                    className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-white">{sp.name}</div>
                        <p className="mt-0.5 text-[11px] text-slate-300">{sp.description}</p>
                        <div className="mt-1.5 inline-flex items-center gap-2 rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                          {sp.contribution_percent}% goes to Planting Fund (${contribUsd})
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === sp.id}
                          onClick={() => handleSimulatedPurchase(sp.id, sp.name)}
                          className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
                        >
                          {busyId === sp.id ? 'Processing...' : `Sponsor $${sp.real_price_usd}`}
                        </button>
                        {isUnlocked && (
                          <button
                            type="button"
                            onClick={() => setActivePlacementPlantId(sp.id)}
                            className="text-[11px] font-medium text-emerald-300 hover:underline"
                          >
                            + Place on Island
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {ledger.length > 0 && (
              <div className="mt-3 border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
                Latest simulated planting record: <strong className="text-emerald-300">{ledger[0].plant_name}</strong> (${ledger[0].funds_allocated_usd.toFixed(2)} allocated)
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
