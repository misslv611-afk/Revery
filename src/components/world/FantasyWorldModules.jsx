import { Float, Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'

function Lantern({ position, color = '#ffb45f' }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[0.12, 0.2, 0.12]} />
        <meshStandardMaterial color="#271d2b" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <octahedronGeometry args={[0.07, 0]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={3} />
      </mesh>
      <pointLight color={color} intensity={1.8} distance={3.2} />
    </group>
  )
}

export function FantasyRoofline({ building, index }) {
  if (building.width > 5 || building.depth > 5) return null
  const roofColor = index % 3 === 0 ? '#351f32' : index % 3 === 1 ? '#48252c' : '#263542'
  const roofHeight = Math.min(0.75, Math.max(0.28, Math.min(building.width, building.depth) * 0.28))

  return (
    <group position={[building.x, building.height, building.z]}>
      <mesh castShadow position={[0, roofHeight / 2, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry
          args={[Math.max(building.width, building.depth) * 0.7, roofHeight, 4]}
        />
        <meshStandardMaterial color={roofColor} roughness={0.78} metalness={0.08} flatShading />
      </mesh>
      {index % 5 === 0 && (
        <>
          <mesh position={[0, roofHeight + 0.38, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.08, 0.75, 6]} />
            <meshStandardMaterial color="#a99887" roughness={0.62} />
          </mesh>
          <mesh position={[0, roofHeight + 0.82, 0]} castShadow>
            <coneGeometry args={[0.15, 0.3, 5]} />
            <meshStandardMaterial color="#7e4b62" metalness={0.25} roughness={0.55} />
          </mesh>
        </>
      )}
      {index % 4 === 0 && (
        <Lantern position={[building.width * 0.34, 0.1, building.depth * 0.34]} />
      )}
    </group>
  )
}

export function ArcaneWaystone({ point, onInspect }) {
  const ringRef = useRef()
  useFrame(({ clock }) => {
    if (ringRef.current) ringRef.current.rotation.z = clock.elapsedTime * 0.35
  })

  return (
    <group
      position={[point.x, 0, point.z]}
      onClick={(event) => {
        event.stopPropagation()
        onInspect(point)
      }}
    >
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.48, 0.36, 8]} />
        <meshStandardMaterial color="#302b3d" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.78, 0]} castShadow>
        <octahedronGeometry args={[0.32, 0]} />
        <meshStandardMaterial
          color="#6d5088"
          emissive="#6c3fa1"
          emissiveIntensity={1.25}
          metalness={0.28}
          roughness={0.42}
        />
      </mesh>
      <Float speed={1.3} floatIntensity={0.12} rotationIntensity={0}>
        <mesh ref={ringRef} position={[0, 1.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.3, 0.025, 8, 32]} />
          <meshStandardMaterial color="#d8b7ff" emissive="#8b5bc0" emissiveIntensity={2.2} />
        </mesh>
      </Float>
      <pointLight position={[0, 1, 0]} color="#a96eff" intensity={2.2} distance={3.4} />
      <Html position={[0, 1.75, 0]} center distanceFactor={17}>
        <button className="world-marker" type="button" onClick={() => onInspect(point)}>
          <span>Explore</span>
          {point.name}
        </button>
      </Html>
    </group>
  )
}

export function AncientPassage() {
  const steps = [0, 1, 2, 3]
  return (
    <group position={[6.2, 0, 5]} rotation={[0, -0.2, 0]}>
      {steps.map((step) => (
        <mesh key={step} position={[0, 0.08 + step * 0.1, 1.35 - step * 0.28]} receiveShadow castShadow>
          <boxGeometry args={[3.3 - step * 0.2, 0.16, 0.46]} />
          <meshStandardMaterial color={step % 2 ? '#5c5861' : '#69666c'} roughness={0.92} />
        </mesh>
      ))}
      {[-1.35, 1.35].map((x) => (
        <group key={x} position={[x, 0.42, 0]}>
          <mesh position={[0, 0.85, 0]} castShadow>
            <boxGeometry args={[0.42, 1.7, 0.5]} />
            <meshStandardMaterial color="#4d4b55" roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 1.75, 0]} castShadow>
            <boxGeometry args={[0.6, 0.2, 0.64]} />
            <meshStandardMaterial color="#67636d" roughness={0.86} />
          </mesh>
          <Lantern position={[x > 0 ? -0.38 : 0.38, 1.28, 0.34]} />
        </group>
      ))}
      <mesh position={[0, 1.62, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <torusGeometry args={[1.36, 0.22, 8, 24, Math.PI]} />
        <meshStandardMaterial color="#56525e" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 1.28, -0.08]}>
        <planeGeometry args={[2.25, 1.6]} />
        <meshStandardMaterial color="#14121e" emissive="#171027" emissiveIntensity={0.45} />
      </mesh>
      <Html position={[0, 2.75, 0]} center distanceFactor={16}>
        <div className="map-label">Ancient Passage · Preview landmark</div>
      </Html>
    </group>
  )
}
