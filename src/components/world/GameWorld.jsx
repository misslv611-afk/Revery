import { Suspense, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import {
  ContactShadows, Float, Html, OrbitControls, Sky, Sparkles,
} from '@react-three/drei'
import * as THREE from 'three'
import { AvatarMesh } from '../../features/avatar/components/AvatarScene3D'
import { useAvatarStore } from '../../features/avatar/avatarStore'
import { geoToLocal } from '../../services/mobility'
import { useGameStore } from '../../store/gameStore'
import {
  AncientPassage, ArcaneWaystone, FantasyRoofline,
} from './FantasyWorldModules'

const treePositions = [
  [-7, 0, -5, 1.2], [-5.7, 0, -7.8, 0.9], [-9, 0, -8.5, 1.1], [-10.5, 0, -4, 0.85],
  [-7.8, 0, -10.4, 1.35], [6.4, 0, -7.3, 1], [8, 0, -9, 1.25], [10, 0, -6.2, 0.8],
  [9.8, 0, 5.8, 1.1], [7.3, 0, 8.5, 0.9], [-8.2, 0, 7.2, 1.15], [-10.5, 0, 9, 0.8],
]

const flowerPositions = [
  [-5.2, 0.18, -3.8], [-6.4, 0.18, -4.4], [-4.8, 0.18, -5.4], [6.4, 0.18, 7],
  [7.2, 0.18, 6.1], [5.6, 0.18, 8.2], [-8.3, 0.18, 4.1], [8.8, 0.18, -3],
]

function LowPolyTree({ position, scale = 1, rare = false }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.72, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.25, 1.45, 7]} />
        <meshStandardMaterial color={rare ? '#66523b' : '#65462f'} roughness={1} />
      </mesh>
      <mesh position={[0, 1.65, 0]} castShadow>
        <icosahedronGeometry args={[0.88, 1]} />
        <meshStandardMaterial color={rare ? '#b6c967' : '#2f6f46'} flatShading />
      </mesh>
      <mesh position={[-0.48, 1.38, 0.05]} castShadow>
        <icosahedronGeometry args={[0.55, 1]} />
        <meshStandardMaterial color={rare ? '#7ba65a' : '#3f8350'} flatShading />
      </mesh>
      <mesh position={[0.45, 1.45, -0.12]} castShadow>
        <icosahedronGeometry args={[0.6, 1]} />
        <meshStandardMaterial color={rare ? '#d0ad5b' : '#4c945c'} flatShading />
      </mesh>
    </group>
  )
}

function GlowingFlower({ position, color = '#d6f37d' }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) ref.current.scale.setScalar(0.92 + Math.sin(clock.elapsedTime * 2 + position[0]) * 0.1)
  })
  return (
    <group position={position} ref={ref}>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 0.3, 5]} />
        <meshStandardMaterial color="#4d8c4c" />
      </mesh>
      <Float speed={1.4} floatIntensity={0.12}>
        <mesh position={[0, 0.33, 0]}>
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.8} />
        </mesh>
      </Float>
      <pointLight position={[0, 0.4, 0]} color={color} intensity={0.35} distance={1.4} />
    </group>
  )
}

function PlayerAvatar({ position = [0.3, 0.15, 1.2], heading = null, loadout }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.45) * 0.08
    }
  })
  return (
    <group position={position} rotation={[0, Number.isFinite(heading) ? -THREE.MathUtils.degToRad(heading) : 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.42, 0.52, 32]} />
        <meshBasicMaterial color="#aee47d" transparent opacity={0.72} />
      </mesh>
      <group ref={ref} scale={0.9}>
        <AvatarMesh loadout={loadout} />
      </group>
      <Html position={[0, 2.05, 0]} center distanceFactor={13}>
        <div className="map-label">You · Lv 12</div>
      </Html>
    </group>
  )
}

function Sanctuary() {
  const columns = [-2.4, -1.2, 0, 1.2, 2.4]
  return (
    <group position={[6.4, 0, 4.8]} rotation={[0, -0.18, 0]}>
      <mesh receiveShadow position={[0, 0.18, 0]}>
        <cylinderGeometry args={[3.25, 3.55, 0.36, 10]} />
        <meshStandardMaterial color="#77786b" flatShading />
      </mesh>
      <mesh receiveShadow position={[0, 0.36, 0]}>
        <cylinderGeometry args={[2.45, 2.65, 0.28, 12]} />
        <meshStandardMaterial color="#999887" flatShading />
      </mesh>
      {columns.map((x) => (
        <group key={x} position={[x, 0.46, -1.55]}>
          <mesh castShadow position={[0, 0.78, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 1.55, 7]} />
            <meshStandardMaterial color="#8b8978" flatShading />
          </mesh>
          <mesh castShadow position={[0, 1.62, 0]}>
            <boxGeometry args={[0.48, 0.18, 0.48]} />
            <meshStandardMaterial color="#aaa590" />
          </mesh>
        </group>
      ))}
      <LowPolyTree position={[0, 0.45, 0.15]} scale={1.15} rare />
      <pointLight position={[0, 2.2, 1]} color="#f5c86b" intensity={7} distance={5} />
      <Html position={[0, 3.3, 0]} center distanceFactor={16}>
        <div className="map-label">Ancient Nature Sanctuary</div>
      </Html>
    </group>
  )
}

function DemoArchitecture() {
  const buildings = [
    [-3.8, 0, 6.8, 2.4, 1.8, 2.3, '#8d765e'],
    [-6.8, 0, 7.5, 2, 2.5, 3.2, '#7f8c79'],
    [4.8, 0, -7.1, 2.8, 2, 2, '#9a8163'],
    [7.8, 0, -5.2, 2.2, 2.2, 2.8, '#777f70'],
  ]
  return buildings.map(([x, y, z, width, depth, height, color], index) => (
    <group key={`${x}-${z}`} position={[x, y, z]}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, height + 0.32, 0]} castShadow rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[Math.max(width, depth) * 0.72, 0.75, 4]} />
        <meshStandardMaterial color={index % 2 ? '#4f594d' : '#60473a'} flatShading />
      </mesh>
      {[-0.35, 0.35].map((offset) => (
        <mesh key={offset} position={[offset, height * 0.55, depth / 2 + 0.012]}>
          <planeGeometry args={[0.23, 0.34]} />
          <meshStandardMaterial color="#f3cb75" emissive="#d49c43" emissiveIntensity={1.2} />
        </mesh>
      ))}
    </group>
  ))
}

function Collectible({ position, onCollect }) {
  const [collected, setCollected] = useState(false)
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = clock.elapsedTime
      ref.current.position.y = 0.65 + Math.sin(clock.elapsedTime * 2 + position[0]) * 0.12
    }
  })
  if (collected) return null
  return (
    <group
      position={position}
      ref={ref}
      onClick={(event) => {
        event.stopPropagation()
        setCollected(true)
        onCollect()
      }}
    >
      <mesh castShadow>
        <dodecahedronGeometry args={[0.18, 0]} />
        <meshStandardMaterial color="#ffe080" emissive="#f0aa3d" emissiveIntensity={2.5} />
      </mesh>
      <pointLight color="#f6ca5e" intensity={2.2} distance={2.5} />
    </group>
  )
}

function Road({ points, muted = false, route = false }) {
  const geometry = useMemo(() => {
    if (points.length < 2) return null
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(point.x, 0.115, point.z)))
    return new THREE.TubeGeometry(
      curve,
      Math.min(180, Math.max(4, points.length * 3)),
      route ? 0.13 : muted ? 0.1 : 0.28,
      5,
      false,
    )
  }, [points, muted, route])
  if (!geometry) return null
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        color={route ? '#c9f07e' : muted ? '#777b70' : '#aa9b7c'}
        emissive={route ? '#5f8f42' : '#000000'}
        emissiveIntensity={route ? 0.8 : 0}
        roughness={1}
      />
    </mesh>
  )
}

function OSMBuilding({ building, index }) {
  const geometry = useMemo(() => {
    if (!building.points?.length) return null
    const shape = new THREE.Shape()
    building.points.forEach((point, pointIndex) => {
      if (pointIndex === 0) shape.moveTo(point.x, -point.z)
      else shape.lineTo(point.x, -point.z)
    })
    shape.closePath()
    return new THREE.ExtrudeGeometry(shape, {
      depth: building.height,
      bevelEnabled: false,
      curveSegments: 1,
    })
  }, [building])
  if (!geometry) return null
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
      <meshStandardMaterial
        color={index % 3 === 0 ? '#8e806b' : index % 3 === 1 ? '#707c6d' : '#796a5b'}
        flatShading
        roughness={0.92}
      />
    </mesh>
  )
}

function OSMWater({ water }) {
  const geometry = useMemo(() => {
    if (!water.points?.length) return null
    const shape = new THREE.Shape()
    water.points.forEach((point, index) => {
      if (index === 0) shape.moveTo(point.x, -point.z)
      else shape.lineTo(point.x, -point.z)
    })
    shape.closePath()
    return new THREE.ShapeGeometry(shape)
  }, [water])
  if (!geometry) return null
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]} receiveShadow>
      <meshStandardMaterial color="#387d83" roughness={0.2} metalness={0.08} transparent opacity={0.9} />
    </mesh>
  )
}

function OSMWorld({ data, onInspect }) {
  return (
    <group>
      {data.roads.map((road) => <Road key={road.id} points={road.points} muted={road.kind === 'footway'} />)}
      {data.buildings.map((building, index) => (
        <group key={building.id}>
          <OSMBuilding building={building} index={index} />
          {index < 22 && <FantasyRoofline building={building} index={index} />}
        </group>
      ))}
      {data.parks.map((park) => (
        <group key={park.id} position={[park.x, 0, park.z]}>
          <LowPolyTree position={[0, 0, 0]} scale={0.72} />
          <LowPolyTree position={[0.8, 0, -0.6]} scale={0.56} />
        </group>
      ))}
      {(data.waters || []).map((water) => <OSMWater key={water.id} water={water} />)}
      {(data.pointsOfInterest || []).map((point) => (
        <ArcaneWaystone key={point.id} point={point} onInspect={onInspect} />
      ))}
    </group>
  )
}

function DemoWorld() {
  const mainRoad = useMemo(() => [
    { x: -13, z: 2.5 }, { x: -8, z: 1.7 }, { x: -3, z: 0.4 },
    { x: 1.5, z: 0.6 }, { x: 5, z: -1 }, { x: 12, z: -1.7 },
  ], [])
  const crossing = useMemo(() => [
    { x: -2, z: -12 }, { x: -1.6, z: -5 }, { x: -1, z: 0.5 }, { x: 0, z: 10 },
  ], [])
  return (
    <>
      <Road points={mainRoad} />
      <Road points={crossing} muted />
      <DemoArchitecture />
      <Sanctuary />
      <AncientPassage />
      <mesh position={[-7.7, 0.06, -6.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.25, 32]} />
        <meshStandardMaterial color="#315f5b" roughness={0.25} metalness={0.1} />
      </mesh>
      {treePositions.map(([x, y, z, scale]) => <LowPolyTree key={`${x}-${z}`} position={[x, y, z]} scale={scale} />)}
      {flowerPositions.map((position, index) => (
        <GlowingFlower key={position.join('-')} position={position} color={index % 2 ? '#d8a0ff' : '#d9f57d'} />
      ))}
      <Html position={[-7.3, 2.9, -7]} center distanceFactor={16}>
        <div className="map-label">Green Forest · 3 seeds nearby</div>
      </Html>
      <Html position={[-5.2, 3.6, 7]} center distanceFactor={16}>
        <div className="map-label">Urban Commons</div>
      </Html>
    </>
  )
}

function WorldScene({ osmData, avatarPosition, avatarHeading, avatarLoadout, routePoints, gpsStatus }) {
  const collectSeed = useGameStore((state) => state.collectSeed)
  const setWorldInteraction = useGameStore((state) => state.setWorldInteraction)
  return (
    <>
      <color attach="background" args={['#182238']} />
      <fog attach="fog" args={['#182238', 20, 48]} />
      <Sky distance={450000} sunPosition={[-4, 4, -5]} inclination={0.52} azimuth={0.18} turbidity={9} rayleigh={3.2} />
      <ambientLight intensity={0.72} color="#8ea6c9" />
      <hemisphereLight intensity={0.9} color="#9bbde0" groundColor="#17251f" />
      <directionalLight
        position={[-10, 16, 8]}
        intensity={2.25}
        color="#ffc98b"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[23, 64]} />
        <meshStandardMaterial color="#334f43" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]} receiveShadow>
        <circleGeometry args={[29, 64]} />
        <meshStandardMaterial color="#273d30" />
      </mesh>
      {osmData
        ? <OSMWorld data={osmData} onInspect={(point) => setWorldInteraction({ type: 'landmark', ...point })} />
        : <DemoWorld />}
      {routePoints.length > 1 && <Road points={routePoints} route />}
      <PlayerAvatar position={avatarPosition} heading={avatarHeading} loadout={avatarLoadout} />
      {!osmData && (
        <>
          <Collectible position={[-3.4, 0, -2.7]} onCollect={collectSeed} />
          <Collectible position={[3.7, 0, 2.4]} onCollect={collectSeed} />
          <Collectible position={[8.5, 0, -8.8]} onCollect={collectSeed} />
        </>
      )}
      {(gpsStatus === 'requesting' || gpsStatus === 'loading-map') && (
        <Html position={[0, 3.4, 0]} center distanceFactor={13}>
          <div className="map-label">Loading real surroundings…</div>
        </Html>
      )}
      <Sparkles count={38} scale={22} size={1.2} speed={0.18} color="#d9efaa" opacity={0.38} />
      <ContactShadows position={[0, 0.04, 0]} scale={30} blur={2.2} opacity={0.38} far={12} />
      <OrbitControls
        makeDefault
        enablePan
        enableDamping
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.6}
        minDistance={12}
        maxDistance={32}
        target={[avatarPosition[0], 0.8, avatarPosition[2]]}
      />
    </>
  )
}

export function GameWorld() {
  const osmData = useGameStore((state) => state.worldData)
  const worldOrigin = useGameStore((state) => state.worldOrigin)
  const gpsReading = useGameStore((state) => state.gpsReading)
  const route = useGameStore((state) => state.route)
  const gpsStatus = useGameStore((state) => state.gpsStatus)
  const savedLoadout = useAvatarStore((state) => state.loadout)
  const avatarPosition = useMemo(() => {
    if (!gpsReading || !worldOrigin) return [0.3, 0.15, 1.2]
    const local = geoToLocal(gpsReading.coords, worldOrigin)
    return [local.x, 0.15, local.z]
  }, [gpsReading, worldOrigin])
  const routePoints = useMemo(() => {
    if (!route?.geometry?.coordinates || !worldOrigin) return []
    return route.geometry.coordinates
      .map(([lng, lat]) => geoToLocal({ lat, lng }, worldOrigin))
      .filter((point) => Math.abs(point.x) <= 24 && Math.abs(point.z) <= 24)
  }, [route, worldOrigin])
  const avatarLoadout = useMemo(
    () => ({
      ...savedLoadout,
      animation: gpsReading?.speedMps > 0.4 ? 'walk' : savedLoadout.animation,
    }),
    [savedLoadout, gpsReading?.speedMps],
  )

  return (
    <Canvas
      className="world-canvas"
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [15, 15, 17], fov: 42, near: 0.1, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <Suspense fallback={null}>
        <WorldScene
          osmData={osmData}
          avatarPosition={avatarPosition}
          avatarHeading={gpsReading?.headingDeg}
          avatarLoadout={avatarLoadout}
          routePoints={routePoints}
          gpsStatus={gpsStatus}
        />
      </Suspense>
    </Canvas>
  )
}
