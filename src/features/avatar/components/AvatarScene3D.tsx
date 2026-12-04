import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Float, OrbitControls } from '@react-three/drei';
import type * as THREE from 'three';
import type { AvatarLoadout } from '../../sustainability/sustainabilityService';
import { SHOES } from '../avatarCatalog';

export function AvatarMesh({ loadout }: { loadout: AvatarLoadout }) {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const isFemale = loadout.gender === 'female';
  const shoulderWidth = isFemale ? 0.31 : 0.37;
  const torsoWidth = isFemale ? 0.42 : 0.5;
  const hipWidth = isFemale ? 0.24 : 0.22;
  const shoeSpec = SHOES.find((s) => s.id === loadout.shoes) ?? SHOES[0];

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const anim = loadout.animation;

    if (!rootRef.current || !leftArmRef.current || !rightArmRef.current || !leftLegRef.current || !rightLegRef.current || !headRef.current) {
      return;
    }

    // Reset baseline
    rootRef.current.position.y = 0;
    headRef.current.rotation.set(0, 0, 0);
    leftArmRef.current.rotation.set(0, 0, 0.08);
    rightArmRef.current.rotation.set(0, 0, -0.08);
    leftLegRef.current.rotation.set(0, 0, 0);
    rightLegRef.current.rotation.set(0, 0, 0);

    if (anim === 'idle') {
      rootRef.current.position.y = Math.sin(t * 2) * 0.02;
      headRef.current.rotation.y = Math.sin(t * 0.8) * 0.09;
      leftArmRef.current.rotation.x = Math.sin(t * 1.6) * 0.05;
      rightArmRef.current.rotation.x = -Math.sin(t * 1.6) * 0.05;
    } else if (anim === 'walk') {
      const stride = Math.sin(t * 5.2);
      rootRef.current.position.y = Math.abs(Math.cos(t * 5.2)) * 0.05;
      leftLegRef.current.rotation.x = stride * 0.55;
      rightLegRef.current.rotation.x = -stride * 0.55;
      leftArmRef.current.rotation.x = -stride * 0.45;
      rightArmRef.current.rotation.x = stride * 0.45;
    } else if (anim === 'ride') {
      // Seated driving/cycling pose: thighs angle forward and hands reach the controls.
      rootRef.current.position.y = -0.035 + Math.sin(t * 2.4) * 0.012;
      leftLegRef.current.rotation.x = -0.92;
      rightLegRef.current.rotation.x = -0.92;
      leftArmRef.current.rotation.x = -0.72;
      rightArmRef.current.rotation.x = -0.72;
      headRef.current.rotation.x = -0.035;
    } else if (anim === 'wave') {
      rootRef.current.position.y = Math.sin(t * 2.2) * 0.02;
      rightArmRef.current.rotation.z = -2.35;
      rightArmRef.current.rotation.x = Math.sin(t * 6.5) * 0.28;
      headRef.current.rotation.z = -0.08;
    } else if (anim === 'celebrate') {
      rootRef.current.position.y = Math.abs(Math.sin(t * 5)) * 0.18;
      leftArmRef.current.rotation.z = 2.45 + Math.sin(t * 6) * 0.18;
      rightArmRef.current.rotation.z = -2.45 - Math.sin(t * 6) * 0.18;
      leftLegRef.current.rotation.z = 0.12;
      rightLegRef.current.rotation.z = -0.12;
    }
  });

  const pantsColor =
    loadout.outfit === 'denim_jacket'
      ? '#1e3a5f'
      : loadout.outfit === 'linen_kurta'
        ? '#e2e8f0'
        : '#1e293b';

  return (
    <group ref={rootRef} position={[0, 0, 0]}>
      {/* Head & Hair */}
      <group ref={headRef} position={[0, 1.58, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.23, 28, 28]} />
          <meshStandardMaterial color={loadout.skin_tone} roughness={0.55} />
        </mesh>

        {/* Eyes */}
        <mesh position={[-0.08, 0.03, 0.2]}>
          <sphereGeometry args={[0.023, 12, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.08, 0.03, 0.2]}>
          <sphereGeometry args={[0.023, 12, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        {/* Hairstyles */}
        {loadout.hairstyle === 'wavy_bob' && (
          <group>
            <mesh position={[0, 0.06, -0.03]} castShadow>
              <sphereGeometry args={[0.245, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
              <meshStandardMaterial color={loadout.hair_color} roughness={0.65} />
            </mesh>
            <mesh position={[-0.18, -0.08, -0.05]} castShadow>
              <capsuleGeometry args={[0.08, 0.18, 8, 12]} />
              <meshStandardMaterial color={loadout.hair_color} roughness={0.65} />
            </mesh>
            <mesh position={[0.18, -0.08, -0.05]} castShadow>
              <capsuleGeometry args={[0.08, 0.18, 8, 12]} />
              <meshStandardMaterial color={loadout.hair_color} roughness={0.65} />
            </mesh>
          </group>
        )}

        {loadout.hairstyle === 'short_crop' && (
          <mesh position={[0, 0.08, -0.02]} castShadow>
            <sphereGeometry args={[0.242, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={loadout.hair_color} roughness={0.7} />
          </mesh>
        )}

        {loadout.hairstyle === 'high_bun' && (
          <group>
            <mesh position={[0, 0.07, -0.02]} castShadow>
              <sphereGeometry args={[0.242, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color={loadout.hair_color} roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.3, -0.08]} castShadow>
              <sphereGeometry args={[0.1, 16, 16]} />
              <meshStandardMaterial color={loadout.hair_color} roughness={0.65} />
            </mesh>
          </group>
        )}

        {loadout.hairstyle === 'ponytail' && (
          <group>
            <mesh position={[0, 0.07, -0.02]} castShadow>
              <sphereGeometry args={[0.242, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color={loadout.hair_color} roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.02, -0.26]} rotation={[0.45, 0, 0]} castShadow>
              <capsuleGeometry args={[0.07, 0.25, 8, 12]} />
              <meshStandardMaterial color={loadout.hair_color} roughness={0.65} />
            </mesh>
          </group>
        )}

        {loadout.hairstyle === 'side_fade' && (
          <group>
            <mesh position={[0, 0.14, 0]} castShadow>
              <boxGeometry args={[0.3, 0.12, 0.34]} />
              <meshStandardMaterial color={loadout.hair_color} roughness={0.7} />
            </mesh>
          </group>
        )}

        {loadout.hairstyle === 'curly_crown' && (
          <group>
            {[
              [0, 0.22, 0],
              [-0.14, 0.18, 0.04],
              [0.14, 0.18, 0.04],
              [-0.12, 0.14, -0.14],
              [0.12, 0.14, -0.14],
              [0, 0.16, -0.18],
            ].map(([x, y, z], idx) => (
              <mesh key={idx} position={[x, y, z]} castShadow>
                <sphereGeometry args={[0.11, 14, 14]} />
                <meshStandardMaterial color={loadout.hair_color} roughness={0.8} />
              </mesh>
            ))}
          </group>
        )}

        {/* Head Accessories */}
        {loadout.accessory === 'round_glasses' && (
          <group position={[0, 0.03, 0.215]}>
            <mesh position={[-0.08, 0, 0]}>
              <torusGeometry args={[0.052, 0.008, 8, 24]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0.08, 0, 0]}>
              <torusGeometry args={[0.052, 0.008, 8, 24]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.06, 0.01, 0.01]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.8} />
            </mesh>
          </group>
        )}

        {loadout.accessory === 'leaf_cap' && (
          <group position={[0, 0.16, 0.03]}>
            <mesh castShadow>
              <sphereGeometry args={[0.245, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
              <meshStandardMaterial color="#10b981" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.02, 0.22]} rotation={[0.15, 0, 0]} castShadow>
              <boxGeometry args={[0.3, 0.03, 0.18]} />
              <meshStandardMaterial color="#059669" roughness={0.6} />
            </mesh>
          </group>
        )}

        {loadout.accessory === 'headphones' && (
          <group>
            <mesh rotation={[0, 0, 0]}>
              <torusGeometry args={[0.245, 0.022, 10, 28, Math.PI]} />
              <meshStandardMaterial color="#0f172a" roughness={0.35} />
            </mesh>
            <mesh position={[-0.24, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.05, 16]} />
              <meshStandardMaterial color="#14b8a6" roughness={0.4} />
            </mesh>
            <mesh position={[0.24, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.05, 16]} />
              <meshStandardMaterial color="#14b8a6" roughness={0.4} />
            </mesh>
          </group>
        )}
      </group>

      {/* Neck */}
      <mesh position={[0, 1.32, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.12, 14]} />
        <meshStandardMaterial color={loadout.skin_tone} roughness={0.55} />
      </mesh>

      {/* Torso / Outfit */}
      <group position={[0, 1.0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[torsoWidth, 0.56, 0.26]} />
          <meshStandardMaterial color={loadout.outfit_color} roughness={0.6} />
        </mesh>

        {/* Outfit style accents */}
        {loadout.outfit === 'eco_hoodie' && (
          <>
            <mesh position={[0, 0.24, -0.14]} castShadow>
              <torusGeometry args={[0.14, 0.05, 10, 20]} />
              <meshStandardMaterial color={loadout.outfit_color} roughness={0.65} />
            </mesh>
            <mesh position={[0, -0.14, 0.14]}>
              <boxGeometry args={[0.26, 0.14, 0.03]} />
              <meshStandardMaterial color="#064e3b" roughness={0.7} />
            </mesh>
          </>
        )}

        {loadout.outfit === 'campus_blazer' && (
          <mesh position={[0, 0.02, 0.135]}>
            <boxGeometry args={[0.14, 0.5, 0.02]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
        )}

        {loadout.outfit === 'linen_kurta' && (
          <mesh position={[0, -0.34, 0]}>
            <boxGeometry args={[torsoWidth * 1.03, 0.22, 0.27]} />
            <meshStandardMaterial color={loadout.outfit_color} roughness={0.75} />
          </mesh>
        )}

        {loadout.outfit === 'solar_windbreaker' && (
          <mesh position={[0, 0.08, 0.135]}>
            <boxGeometry args={[torsoWidth * 0.96, 0.08, 0.02]} />
            <meshStandardMaterial color="#fde047" roughness={0.4} />
          </mesh>
        )}

        {/* Eco Backpack accessory */}
        {loadout.accessory === 'eco_backpack' && (
          <group position={[0, 0.02, -0.21]}>
            <mesh castShadow>
              <boxGeometry args={[0.32, 0.4, 0.15]} />
              <meshStandardMaterial color="#0f766e" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.06, -0.08]}>
              <boxGeometry args={[0.22, 0.12, 0.03]} />
              <meshStandardMaterial color="#34d399" roughness={0.5} />
            </mesh>
          </group>
        )}
      </group>

      {/* Left Arm */}
      <group ref={leftArmRef} position={[-shoulderWidth, 1.21, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.068, 0.34, 8, 12]} />
          <meshStandardMaterial color={loadout.outfit_color} roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.45, 0]}>
          <sphereGeometry args={[0.062, 12, 12]} />
          <meshStandardMaterial color={loadout.skin_tone} roughness={0.55} />
        </mesh>
      </group>

      {/* Right Arm */}
      <group ref={rightArmRef} position={[shoulderWidth, 1.21, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.068, 0.34, 8, 12]} />
          <meshStandardMaterial color={loadout.outfit_color} roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.45, 0]}>
          <sphereGeometry args={[0.062, 12, 12]} />
          <meshStandardMaterial color={loadout.skin_tone} roughness={0.55} />
        </mesh>
      </group>

      {/* Left Leg & Shoe */}
      <group ref={leftLegRef} position={[-hipWidth * 0.55, 0.68, 0]}>
        <mesh position={[0, -0.28, 0]} castShadow>
          <capsuleGeometry args={[0.085, 0.42, 8, 12]} />
          <meshStandardMaterial color={pantsColor} roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.58, 0.045]} castShadow>
          <boxGeometry args={[0.14, 0.1, 0.24]} />
          <meshStandardMaterial color={shoeSpec.color} roughness={0.5} />
        </mesh>
      </group>

      {/* Right Leg & Shoe */}
      <group ref={rightLegRef} position={[hipWidth * 0.55, 0.68, 0]}>
        <mesh position={[0, -0.28, 0]} castShadow>
          <capsuleGeometry args={[0.085, 0.42, 8, 12]} />
          <meshStandardMaterial color={pantsColor} roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.58, 0.045]} castShadow>
          <boxGeometry args={[0.14, 0.1, 0.24]} />
          <meshStandardMaterial color={shoeSpec.color} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

interface AvatarScene3DProps {
  loadout: AvatarLoadout;
  heightClassName?: string;
  compact?: boolean;
}

export function AvatarScene3D({
  loadout,
  heightClassName = 'h-[440px]',
  compact = false,
}: AvatarScene3DProps) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900 via-[#0a1922] to-slate-950 ${heightClassName}`}
    >
      <Canvas
        shadows
        camera={{
          position: compact ? [0, 1.35, 3.1] : [0, 1.45, 3.45],
          fov: 40,
        }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 6, 4]} intensity={1.45} castShadow />
        <directionalLight position={[-4, 3, -3]} intensity={0.55} color="#2dd4bf" />

        <Float speed={1.2} rotationIntensity={0.04} floatIntensity={0.06}>
          <group position={[0, -0.82, 0]}>
            <AvatarMesh loadout={loadout} />

            {/* Stylized Revery pedestal ring */}
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.56, 0.72, 48]} />
              <meshStandardMaterial
                color="#10b981"
                emissive="#10b981"
                emissiveIntensity={0.45}
                roughness={0.3}
              />
            </mesh>
          </group>
        </Float>

        <ContactShadows position={[0, -0.84, 0]} opacity={0.45} scale={5} blur={2.4} />
        <OrbitControls
          enablePan={false}
          minDistance={2.2}
          maxDistance={5.2}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 1.95}
          target={[0, 0.15, 0]}
        />
      </Canvas>

      {!compact && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
          Drag to orbit 360° • Scroll to zoom • Mixamo / Blender GLB-ready rig
        </div>
      )}
    </div>
  );
}
