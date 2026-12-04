import { useRef } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles } from '@react-three/drei';
import type * as THREE from 'three';
import type { PlacedEcosystemItem } from '../../sustainability/types';

export const ISLAND_THEMES: Record<
  string,
  { label: string; grass: string; cliff: string; skyBg: string }
> = {
  emerald_terrace: {
    label: 'Emerald Terrace',
    grass: '#10b981',
    cliff: '#5c4033',
    skyBg: 'from-slate-900 via-[#092229] to-slate-950',
  },
  sunset_meadow: {
    label: 'Golden Meadow',
    grass: '#65a30d',
    cliff: '#78350f',
    skyBg: 'from-slate-900 via-[#1f192b] to-slate-950',
  },
  mist_sanctuary: {
    label: 'Highland Mist',
    grass: '#0d9488',
    cliff: '#334155',
    skyBg: 'from-slate-900 via-[#0f172a] to-slate-950',
  },
};

function KoiPondMesh() {
  const koiRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (koiRef.current) {
      koiRef.current.rotation.y = clock.getElapsedTime() * 0.7;
    }
  });
  return (
    <group>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[1.05, 1.15, 0.08, 24]} />
        <meshStandardMaterial color="#64748b" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.085, 0]}>
        <cylinderGeometry args={[0.88, 0.88, 0.03, 24]} />
        <meshStandardMaterial color="#0ea5e9" roughness={0.15} metalness={0.2} />
      </mesh>
      <group ref={koiRef} position={[0, 0.11, 0]}>
        <mesh position={[0.4, 0, 0]}>
          <capsuleGeometry args={[0.045, 0.12, 4, 8]} />
          <meshStandardMaterial color="#f97316" />
        </mesh>
        <mesh position={[-0.35, 0, 0.15]} rotation={[0, Math.PI, 0]}>
          <capsuleGeometry args={[0.04, 0.1, 4, 8]} />
          <meshStandardMaterial color="#fef08a" />
        </mesh>
      </group>
    </group>
  );
}

function EcosystemAssetMesh({
  item,
  selected,
  onSelect,
}: {
  item: PlacedEcosystemItem;
  selected: boolean;
  onSelect: () => void;
}) {
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect();
  };

  return (
    <group
      position={[item.x, 0.25, item.z]}
      rotation={[0, item.rotationY, 0]}
      scale={item.scale}
      onClick={handleClick}
    >
      {selected && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.76, 32]} />
          <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.6} />
        </mesh>
      )}

      {(item.modelKey === 'tree_neem' ||
        item.modelKey === 'tree_banyan' ||
        item.modelKey === 'special_shola') && (
        <group>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.14, 0.9, 10]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <dodecahedronGeometry
              args={[item.modelKey === 'tree_banyan' ? 0.68 : 0.56, 1]}
            />
            <meshStandardMaterial
              color={item.modelKey === 'special_shola' ? '#059669' : '#16a34a'}
              roughness={0.75}
            />
          </mesh>
          <mesh position={[0.28, 0.85, 0.16]} castShadow>
            <dodecahedronGeometry args={[0.35, 1]} />
            <meshStandardMaterial color="#22c55e" roughness={0.75} />
          </mesh>
        </group>
      )}

      {item.modelKey === 'tree_blossom' && (
        <group>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.13, 0.9, 10]} />
            <meshStandardMaterial color="#57534e" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.02, 0]} castShadow>
            <dodecahedronGeometry args={[0.58, 1]} />
            <meshStandardMaterial color="#f472b6" roughness={0.65} />
          </mesh>
          <mesh position={[-0.25, 0.88, 0.2]} castShadow>
            <dodecahedronGeometry args={[0.32, 1]} />
            <meshStandardMaterial color="#fbcfe8" roughness={0.65} />
          </mesh>
        </group>
      )}

      {item.modelKey === 'special_mangrove' && (
        <group>
          {[-0.14, 0.14].map((offset, idx) => (
            <mesh key={idx} position={[offset, 0.25, offset * 0.6]} rotation={[0, 0, -offset]} castShadow>
              <cylinderGeometry args={[0.04, 0.06, 0.55, 8]} />
              <meshStandardMaterial color="#713f12" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 0.85, 0]} castShadow>
            <dodecahedronGeometry args={[0.54, 1]} />
            <meshStandardMaterial color="#14b8a6" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.45, 0.55, 24]} />
            <meshStandardMaterial color="#2dd4bf" emissive="#14b8a6" emissiveIntensity={0.5} />
          </mesh>
        </group>
      )}

      {item.modelKey === 'special_miyawaki' && (
        <group>
          {[
            [0, 0, 0.62, '#10b981'],
            [-0.35, 0.2, 0.46, '#22c55e'],
            [0.34, -0.18, 0.5, '#0d9488'],
          ].map(([x, z, h, col], i) => (
            <group key={i} position={[x as number, 0, z as number]}>
              <mesh position={[0, (h as number) * 0.5, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.09, h as number, 8]} />
                <meshStandardMaterial color="#78350f" />
              </mesh>
              <mesh position={[0, (h as number) + 0.25, 0]} castShadow>
                <dodecahedronGeometry args={[0.34, 1]} />
                <meshStandardMaterial color={col as string} roughness={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {(item.modelKey === 'flower_sunflower' || item.modelKey === 'flower_lavender') && (
        <group>
          {[
            [0, 0],
            [0.18, 0.14],
            [-0.16, 0.12],
          ].map(([fx, fz], idx) => (
            <group key={idx} position={[fx, 0, fz]}>
              <mesh position={[0, 0.18, 0]}>
                <cylinderGeometry args={[0.02, 0.025, 0.36, 6]} />
                <meshStandardMaterial color="#15803d" />
              </mesh>
              <mesh position={[0, 0.38, 0]}>
                <dodecahedronGeometry
                  args={[item.modelKey === 'flower_sunflower' ? 0.11 : 0.09, 0]}
                />
                <meshStandardMaterial
                  color={item.modelKey === 'flower_sunflower' ? '#facc15' : '#a855f7'}
                  roughness={0.5}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {item.modelKey === 'bush_fern' && (
        <group>
          <mesh position={[0, 0.2, 0]} castShadow>
            <dodecahedronGeometry args={[0.32, 1]} />
            <meshStandardMaterial color="#15803d" roughness={0.8} />
          </mesh>
          <mesh position={[0.18, 0.14, 0.1]} castShadow>
            <dodecahedronGeometry args={[0.2, 1]} />
            <meshStandardMaterial color="#22c55e" roughness={0.8} />
          </mesh>
        </group>
      )}


      {(item.modelKey === 'tree_flame' || item.modelKey === 'tree_jacaranda') && (
        <group>
          <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.11, 0.16, 1.1, 9]} /><meshStandardMaterial color="#70452c" /></mesh>
          {[[0,1.22,0,0.64],[-0.38,1.05,0.12,0.42],[0.35,1.08,-0.12,0.45],[0.05,1.48,-0.18,0.4]].map(([x,y,z,r],i)=>(
            <mesh key={i} position={[x,y,z]} castShadow><icosahedronGeometry args={[r,1]} /><meshStandardMaterial color={item.modelKey === 'tree_flame' ? ['#f97316','#fb923c','#ea580c'][i%3] : ['#a78bfa','#c4b5fd','#8b5cf6'][i%3]} flatShading /></mesh>
          ))}
        </group>
      )}
      {(item.modelKey === 'shrub_hibiscus' || item.modelKey === 'shrub_bougainvillea') && (
        <group>
          {[-0.28,0,0.28].map((x,i)=>(
            <group key={i} position={[x,0, i%2 ? 0.12 : -0.12]}>
              <mesh position={[0,0.24,0]} castShadow><icosahedronGeometry args={[0.32,1]} /><meshStandardMaterial color={item.modelKey === 'shrub_hibiscus' ? '#23834b' : '#2f9852'} flatShading /></mesh>
              <mesh position={[0.08,0.48,0.02]}><dodecahedronGeometry args={[0.12,0]} /><meshStandardMaterial color={item.modelKey === 'shrub_hibiscus' ? '#ef4444' : '#f472b6'} emissive={item.modelKey === 'shrub_bougainvillea' ? '#be185d' : '#991b1b'} emissiveIntensity={0.25} /></mesh>
            </group>
          ))}
        </group>
      )}
      {item.modelKey === 'flower_bluebell' && (
        <group>{Array.from({length:7},(_,i)=>{const a=i*Math.PI*2/7;const x=Math.cos(a)*0.28;const z=Math.sin(a)*0.28;return <group key={i} position={[x,0,z]}><mesh position={[0,0.2,0]}><cylinderGeometry args={[0.018,0.025,0.4,5]} /><meshStandardMaterial color="#27834b" /></mesh><mesh position={[0,0.42,0]}><coneGeometry args={[0.1,0.2,6]} /><meshStandardMaterial color="#60a5fa" /></mesh></group>})}</group>
      )}
      {(item.modelKey === 'grass_meadow' || item.modelKey === 'grass_pampas') && (
        <group>{Array.from({length:9},(_,i)=>{const a=i*2.4;const radius=0.08+(i%3)*0.1;return <mesh key={i} position={[Math.cos(a)*radius,0.22+(i%3)*0.05,Math.sin(a)*radius]} rotation={[0,0,(i%2?1:-1)*0.24]}><coneGeometry args={[item.modelKey === 'grass_pampas' ? 0.055 : 0.035,item.modelKey === 'grass_pampas' ? 0.72 : 0.42,5]} /><meshStandardMaterial color={item.modelKey === 'grass_pampas' ? '#d6c49a' : '#65a30d'} /></mesh>})}</group>
      )}

      {item.modelKey === 'pond_koi' && <KoiPondMesh />}

      {item.modelKey === 'path_stones' && (
        <group>
          {[
            [-0.35, -0.18],
            [0, 0],
            [0.36, 0.18],
          ].map(([sx, sz], idx) => (
            <mesh key={idx} position={[sx, 0.03, sz]} receiveShadow>
              <cylinderGeometry args={[0.16, 0.19, 0.06, 8]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.9} />
            </mesh>
          ))}
        </group>
      )}

      {item.modelKey === 'deco_lantern' && (
        <group>
          <mesh position={[0, 0.28, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.06, 0.56, 8]} />
            <meshStandardMaterial color="#78350f" />
          </mesh>
          <mesh position={[0, 0.6, 0]}>
            <boxGeometry args={[0.22, 0.24, 0.22]} />
            <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={1.2} />
          </mesh>
          <pointLight position={[0, 0.62, 0]} intensity={1.2} distance={3} color="#fcd34d" />
        </group>
      )}

      {item.modelKey === 'deco_bench' && (
        <group>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[0.72, 0.08, 0.32]} />
            <meshStandardMaterial color="#b45309" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.38, -0.12]} castShadow>
            <boxGeometry args={[0.72, 0.24, 0.06]} />
            <meshStandardMaterial color="#92400e" roughness={0.75} />
          </mesh>
          {[-0.28, 0.28].map((lx, i) => (
            <mesh key={i} position={[lx, 0.11, 0]}>
              <boxGeometry args={[0.06, 0.22, 0.28]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

interface EcosystemIsland3DProps {
  items: PlacedEcosystemItem[];
  islandTheme: string;
  selectedInstanceId?: string | null;
  activePlacementName?: string | null;
  onSelectInstance?: (id: string | null) => void;
  onPlaceAt?: (x: number, z: number) => void;
  heightClassName?: string;
  compact?: boolean;
}

export function EcosystemIsland3D({
  items,
  islandTheme,
  selectedInstanceId = null,
  activePlacementName = null,
  onSelectInstance,
  onPlaceAt,
  heightClassName = 'h-[440px]',
  compact = false,
}: EcosystemIsland3DProps) {
  const theme = ISLAND_THEMES[islandTheme] ?? ISLAND_THEMES.emerald_terrace;

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (activePlacementName && onPlaceAt) {
      onPlaceAt(e.point.x, e.point.z);
    } else if (onSelectInstance) {
      onSelectInstance(null);
    }
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-b ${theme.skyBg} ${heightClassName}`}
    >
      <Canvas shadows camera={{ position: compact ? [6.5, 5.2, 6.5] : [7.2, 5.8, 7.2], fov: 42 }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[7, 10, 5]} intensity={1.4} castShadow />
        <directionalLight position={[-5, 4, -5]} intensity={0.45} color="#38bdf8" />

        <Sparkles count={28} scale={9} size={1.8} speed={0.35} color="#6ee7b7" />

        <Float speed={0.8} rotationIntensity={0.02} floatIntensity={0.08}>
          <group>
            {/* Island Grass Terrace */}
            <mesh position={[0, 0.05, 0]} receiveShadow onClick={handleGroundClick}>
              <cylinderGeometry args={[4.7, 4.5, 0.4, 48]} />
              <meshStandardMaterial color={theme.grass} roughness={0.85} />
            </mesh>

            {/* Tapered Floating Cliff Base */}
            <mesh position={[0, -0.78, 0]} castShadow>
              <coneGeometry args={[4.5, 1.4, 24]} />
              <meshStandardMaterial color={theme.cliff} roughness={0.92} />
            </mesh>

            {/* Ambient Water Aura Ring */}
            <mesh position={[0, -0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[4.8, 6.2, 48]} />
              <meshStandardMaterial
                color="#0284c7"
                transparent
                opacity={0.28}
                roughness={0.2}
              />
            </mesh>

            {/* Placed Plants & Decorations */}
            {items.map((item) => (
              <EcosystemAssetMesh
                key={item.instanceId}
                item={item}
                selected={selectedInstanceId === item.instanceId}
                onSelect={() => onSelectInstance?.(item.instanceId)}
              />
            ))}
          </group>
        </Float>

        <OrbitControls
          enablePan={false}
          minDistance={5}
          maxDistance={13}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.25}
        />
      </Canvas>

      {activePlacementName && (
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-emerald-400/50 bg-emerald-950/90 px-3 py-2 text-xs font-semibold text-emerald-200 shadow-lg">
          Click anywhere on the island terrace to place: {activePlacementName}
        </div>
      )}

      {!compact && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
          Drag to orbit • Click item to select &amp; move • {items.length} placed item(s)
        </div>
      )}
    </div>
  );
}
