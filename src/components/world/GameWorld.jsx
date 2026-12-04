import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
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

function RouteCoin({ position, visible, index }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = clock.elapsedTime * 1.8 + index
      ref.current.position.y = 0.9 + Math.sin(clock.elapsedTime * 2.2 + index) * 0.12
    }
  })
  if (!visible) return null
  return (
    <group ref={ref} position={position}>
      <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 0.075, 28]} />
        <meshStandardMaterial color="#f8c94f" emissive="#d88a20" emissiveIntensity={1.5} metalness={0.72} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0, 0.045]}>
        <torusGeometry args={[0.105, 0.018, 8, 20]} />
        <meshStandardMaterial color="#fff0a8" emissive="#f7d76b" emissiveIntensity={1.4} metalness={0.5} />
      </mesh>
      <pointLight color="#ffd66d" intensity={1.1} distance={2.2} />
    </group>
  )
}

function JourneyCheckpoint({ position, index, completed }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.rotation.y = clock.elapsedTime * 0.55
    ref.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.4 + index) * 0.045)
  })
  return (
    <group position={position} ref={ref}>
      <mesh position={[0, 0.65, 0]}>
        <torusGeometry args={[0.38, 0.055, 8, 28]} />
        <meshStandardMaterial
          color={completed ? '#9be66f' : '#7bd8e8'}
          emissive={completed ? '#70d34d' : '#278da8'}
          emissiveIntensity={completed ? 1.6 : 0.9}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.65, 0]}>
        <sphereGeometry args={[0.13, 12, 12]} />
        <meshStandardMaterial color={completed ? '#d9ff9b' : '#b9f4ff'} emissive={completed ? '#a4ef69' : '#57d6f2'} emissiveIntensity={1.8} />
      </mesh>
      <Html position={[0, 1.2, 0]} center distanceFactor={16}>
        <div className="map-label">{completed ? 'Checkpoint reached' : `Checkpoint ${index + 1}`}</div>
      </Html>
    </group>
  )
}

function JourneyVehicle({ routePoints, avatarLoadout }) {
  const ref = useRef()
  const wheelRefs = useRef([])
  const progressRef = useRef(0)
  const lastCoinRef = useRef(0)
  const lastUiRef = useRef(0)
  const completedCheckpointsRef = useRef(new Set())
  const journeyActive = useGameStore((state) => state.journeyActive)
  const journeyVehicleType = useGameStore((state) => state.journeyVehicleType)
  const journeyStatus = useGameStore((state) => state.journeyStatus)
  const journeyMode = useGameStore((state) => state.journeyMode)
  const gpsReading = useGameStore((state) => state.gpsReading)
  const worldOrigin = useGameStore((state) => state.worldOrigin)
  const worldFollowGps = useGameStore((state) => state.worldFollowGps)
  const setJourneyProgress = useGameStore((state) => state.setJourneyProgress)
  const completeJourneyCheckpoint = useGameStore((state) => state.completeJourneyCheckpoint)
  const collectJourneyCoin = useGameStore((state) => state.collectJourneyCoin)
  const completeJourney = useGameStore((state) => state.completeJourney)
  const routeMetrics = useMemo(() => {
    if (!Array.isArray(routePoints) || routePoints.length < 2) return { length: 0, direct: 0, multiplier: 1 }
    let length = 0
    const cumulative = [0]
    for (let i = 1; i < routePoints.length; i += 1) {
      length += Math.hypot(routePoints[i].x - routePoints[i - 1].x, routePoints[i].z - routePoints[i - 1].z)
      cumulative.push(length)
    }
    const direct = Math.hypot(routePoints[routePoints.length - 1].x - routePoints[0].x, routePoints[routePoints.length - 1].z - routePoints[0].z)
    return { length, direct, cumulative, multiplier: direct > 0 && length / direct <= 1.28 ? 2 : 1 }
  }, [routePoints])
  const checkpointProgress = [0.2, 0.4, 0.6, 0.8]
  useEffect(() => {
    if (journeyActive) {
      progressRef.current = 0
      lastCoinRef.current = 0
      lastUiRef.current = 0
      completedCheckpointsRef.current = new Set()
    }
  }, [journeyActive])
  useEffect(() => {
    if (journeyStatus !== 'completed' || routePoints.length < 2 || !ref.current) return
    const last = routePoints[routePoints.length - 1]
    const previous = routePoints[routePoints.length - 2]
    ref.current.position.set(last.x, 0.12, last.z)
    ref.current.rotation.y = Math.atan2(last.x - previous.x, last.z - previous.z)
  }, [journeyStatus, routePoints])
  useFrame((_, delta) => {
    if (!journeyActive || routePoints.length < 2 || !ref.current) return
    if (journeyMode === 'live') {
      if (!gpsReading || !worldFollowGps || !worldOrigin) return
      const livePoint = geoToLocal(gpsReading.coords, worldOrigin)
      ref.current.position.set(livePoint.x, 0.12, livePoint.z)
      if (Number.isFinite(gpsReading.headingDeg)) {
        ref.current.rotation.y = -THREE.MathUtils.degToRad(gpsReading.headingDeg)
      }
      let traversed = 0
      const total = routeMetrics.length
      let bestDistance = Infinity
      for (let i = 1; i < routePoints.length; i += 1) {
        const a = routePoints[i - 1]
        const b = routePoints[i]
        const dx = b.x - a.x
        const dz = b.z - a.z
        const lengthSq = dx * dx + dz * dz || 1
        const t = THREE.MathUtils.clamp(((livePoint.x - a.x) * dx + (livePoint.z - a.z) * dz) / lengthSq, 0, 1)
        const nearestX = a.x + dx * t
        const nearestZ = a.z + dz * t
        const distance = Math.hypot(livePoint.x - nearestX, livePoint.z - nearestZ)
        if (distance < bestDistance) {
          bestDistance = distance
          traversed = routeMetrics.cumulative[i - 1] + Math.sqrt(lengthSq) * t
          if (lengthSq > 1e-6) ref.current.rotation.y = Math.atan2(dx, dz)
        }
      }
      const liveProgress = total > 0 && bestDistance <= 2 ? Math.max(progressRef.current, traversed / total) : progressRef.current
      progressRef.current = liveProgress
      if (liveProgress - lastUiRef.current > 0.01) {
        lastUiRef.current = liveProgress
        setJourneyProgress(liveProgress)
      }
      checkpointProgress.forEach((checkpoint, checkpointIndex) => {
        if (liveProgress >= checkpoint && !completedCheckpointsRef.current.has(checkpointIndex)) {
          completedCheckpointsRef.current.add(checkpointIndex)
          completeJourneyCheckpoint(checkpointIndex)
        }
      })
      const liveCoinIndex = Math.floor(liveProgress * 5)
      if (liveCoinIndex > lastCoinRef.current && liveCoinIndex <= 5) {
        collectJourneyCoin(liveCoinIndex - 1, routeMetrics.multiplier)
        lastCoinRef.current = liveCoinIndex
      }
      const destination = routePoints[routePoints.length - 1]
      if (liveProgress >= 0.995 && Math.hypot(livePoint.x - destination.x, livePoint.z - destination.z) < 1.2) {
        setJourneyProgress(1)
        completeJourney()
      }
      wheelRefs.current.forEach((wheel) => {
        if (wheel && (gpsReading.speedMps ?? 0) > 0.15) wheel.rotation.x -= delta * Math.min(14, gpsReading.speedMps * 2.5)
      })
      return
    }

    progressRef.current = Math.min(1, progressRef.current + delta / 34)
    const target = progressRef.current * (routePoints.length - 1)
    const index = Math.min(routePoints.length - 2, Math.floor(target))
    const local = target - index
    const a = routePoints[index]
    const b = routePoints[index + 1]
    const x = THREE.MathUtils.lerp(a.x, b.x, local)
    const z = THREE.MathUtils.lerp(a.z, b.z, local)
    ref.current.position.set(x, 0.12, z)
    ref.current.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    wheelRefs.current.forEach((wheel) => {
      if (wheel) wheel.rotation.x -= delta * (journeyVehicleType === 'bike' ? 8.5 : 6.2)
    })
    if (progressRef.current - lastUiRef.current > 0.01) {
      lastUiRef.current = progressRef.current
      setJourneyProgress(progressRef.current)
    }
    checkpointProgress.forEach((checkpoint, checkpointIndex) => {
      if (progressRef.current >= checkpoint && !completedCheckpointsRef.current.has(checkpointIndex)) {
        completedCheckpointsRef.current.add(checkpointIndex)
        completeJourneyCheckpoint(checkpointIndex)
      }
    })
    const coinIndex = Math.floor(progressRef.current * 5)
    if (coinIndex > lastCoinRef.current && coinIndex <= 5) {
      collectJourneyCoin(coinIndex - 1, routeMetrics.multiplier)
      lastCoinRef.current = coinIndex
    }
    if (progressRef.current >= 1) {
      setJourneyProgress(1)
      completeJourney()
    }
  })
  if ((!journeyActive && journeyStatus !== 'completed') || routePoints.length < 2) return null
  const seatedLoadout = { ...avatarLoadout, animation: 'ride' }
  return (
    <group ref={ref}>
      {journeyVehicleType === 'bike' ? (
        <group>
          {[-0.38, 0.38].map((z, i) => (
            <group key={z} position={[0, 0.2, z]} ref={(node) => { wheelRefs.current[i] = node }}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <torusGeometry args={[0.2, 0.035, 8, 24]} />
                <meshStandardMaterial color="#17211d" roughness={0.9} />
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.035, 0.035, 0.08, 12]} />
                <meshStandardMaterial color="#aab8ad" metalness={0.65} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[0.06, 0.07, 0.78]} />
            <meshStandardMaterial color="#d6ed9b" metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.47, -0.12]}>
            <boxGeometry args={[0.16, 0.06, 0.22]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, 0.58, 0.32]}>
            <boxGeometry args={[0.38, 0.035, 0.04]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.65} />
          </mesh>
          <group position={[0, 0.55, -0.1]} rotation={[0.12, 0, 0]} scale={0.36}>
            <AvatarMesh loadout={seatedLoadout} />
          </group>
        </group>
      ) : (
        <group>
          <mesh position={[0, 0.2, 0]} castShadow>
            <boxGeometry args={[0.82, 0.34, 1.3]} />
            <meshStandardMaterial color="#d8e6c0" metalness={0.35} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.48, -0.08]} castShadow>
            <boxGeometry args={[0.58, 0.34, 0.68]} />
            <meshStandardMaterial color="#6c9c82" metalness={0.3} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.48, 0.27]}>
            <boxGeometry args={[0.48, 0.24, 0.015]} />
            <meshStandardMaterial color="#b7d8d0" transparent opacity={0.55} />
          </mesh>
          {[-1, 1].flatMap((side) => [-1, 1].map((front) => {
            const i = (side === -1 ? 0 : 2) + (front === -1 ? 0 : 1)
            return (
              <group key={`${side}-${front}`} position={[side * 0.36, 0.12, front * 0.42]} ref={(node) => { wheelRefs.current[i] = node }}>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.14, 0.14, 0.11, 16]} />
                  <meshStandardMaterial color="#18211e" roughness={0.9} />
                </mesh>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.075, 0.075, 0.115, 12]} />
                  <meshStandardMaterial color="#9aa69c" metalness={0.7} roughness={0.3} />
                </mesh>
              </group>
            )
          }))}
          <group position={[0, 0.42, -0.04]} scale={0.31}>
            <AvatarMesh loadout={seatedLoadout} />
          </group>
          <mesh position={[0, 0.2, 0.68]}>
            <boxGeometry args={[0.18, 0.08, 0.06]} />
            <meshStandardMaterial color="#f7e8a5" emissive="#f7e8a5" emissiveIntensity={1.2} />
          </mesh>
        </group>
      )}
      <pointLight position={[0, 0.8, 0]} color="#d5f49b" intensity={1.2} distance={3} />
      <Html position={[0, 1.65, 0]} center distanceFactor={15}>
        <div className="map-label">{journeyVehicleType === 'bike' ? 'Bike' : 'Car'} · {journeyMode === 'live' ? 'live GPS' : 'demo ride'}</div>
      </Html>
    </group>
  )
}

function buildRoadRibbon(points, width, y = 0.075) {
  if (!Array.isArray(points) || points.length < 2) return null
  const validPoints = points.filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.z))
  if (validPoints.length < 2) return null
  const curve = new THREE.CatmullRomCurve3(validPoints.map((point) => new THREE.Vector3(point.x, y, point.z)))
  const steps = Math.min(240, Math.max(16, points.length * 12))
  const positions = []
  const indices = []
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const point = curve.getPoint(t)
    const tangent = curve.getTangent(t).normalize()
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize()
    const left = point.clone().addScaledVector(side, width / 2)
    const right = point.clone().addScaledVector(side, -width / 2)
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z)
    if (i < steps) {
      const a = i * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return { geometry, curve, steps }
}

function Road({ points, muted = false, route = false, kind = 'residential' }) {
  const roadWidth = kind === 'motorway' || kind === 'trunk' || kind === 'primary' ? 1.05
    : kind === 'secondary' || kind === 'tertiary' ? 0.82
      : kind === 'footway' || kind === 'path' || kind === 'pedestrian' ? 0.32 : 0.62
  const ribbon = useMemo(() => buildRoadRibbon(points, route ? 0.42 : muted ? 0.28 : roadWidth), [points, muted, route, roadWidth])
  const shoulders = useMemo(() => !route && !muted ? [
    buildRoadRibbon(points, roadWidth + 0.22, 0.045),
  ] : [], [points, route, muted, roadWidth])
  const dashes = useMemo(() => {
    if (route || muted || !ribbon) return []

    // Array.from's mapping callback receives only (value, index), not the
    // source array. Keep the count separately so the road can render safely.
    const dashCount = Math.min(44, Math.max(5, Math.ceil(ribbon.steps / 5)))
    return Array.from({ length: dashCount }, (_, index) => {
      const t = (index + 0.5) / dashCount
      const position = ribbon.curve.getPoint(t)
      const tangent = ribbon.curve.getTangent(t)
      return { position, rotation: Math.atan2(tangent.x, tangent.z) }
    })
  }, [ribbon, route, muted])
  const routeShoulder = useMemo(() => route ? buildRoadRibbon(points, 0.64, 0.045) : null, [points, route])
  if (!ribbon) return null
  if (route) return (
    <group>
      {routeShoulder && <mesh geometry={routeShoulder.geometry}><meshStandardMaterial color="#315b43" emissive="#1b5136" emissiveIntensity={0.5} roughness={0.85} /></mesh>}
      <mesh geometry={ribbon.geometry}><meshStandardMaterial color="#a8df70" emissive="#72b84c" emissiveIntensity={0.72} roughness={0.55} /></mesh>
    </group>
  )
  return (
    <group>
      {shoulders[0] && <mesh geometry={shoulders[0].geometry} receiveShadow><meshStandardMaterial color="#b6ad91" roughness={1} /></mesh>}
      <mesh geometry={ribbon.geometry} receiveShadow><meshStandardMaterial color={muted ? '#b2aa91' : '#454a49'} roughness={0.98} /></mesh>
      {!muted && !['footway', 'path', 'pedestrian'].includes(kind) && dashes.map((dash, index) => (
        <mesh key={index} position={[dash.position.x, 0.105, dash.position.z]} rotation={[0, dash.rotation, 0]}>
          <boxGeometry args={[0.035, 0.012, 0.28]} />
          <meshStandardMaterial color="#f4cf69" emissive="#8d6a28" emissiveIntensity={0.18} />
        </mesh>
      ))}
    </group>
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
      {(data.roads || []).map((road) => <Road key={road.id} points={road.points} kind={road.kind} muted={['footway', 'path', 'pedestrian'].includes(road.kind)} />)}
      {(data.buildings || []).map((building, index) => (
        <group key={building.id}>
          <OSMBuilding building={building} index={index} />
          {index < 22 && <FantasyRoofline building={building} index={index} />}
        </group>
      ))}
      {(data.parks || []).map((park) => (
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
  const camera = useThree((state) => state.camera)
  const controlsRef = useRef()
  const collectSeed = useGameStore((state) => state.collectSeed)
  const setWorldInteraction = useGameStore((state) => state.setWorldInteraction)
  const journeyActive = useGameStore((state) => state.journeyActive)
  const journeyProgress = useGameStore((state) => state.journeyProgress)
  const journeyCheckpoints = useGameStore((state) => state.journeyCheckpoints)
  const journeyCollectedCoins = useGameStore((state) => state.journeyCollectedCoins)
  const journeyStatus = useGameStore((state) => state.journeyStatus)
  const journeyMode = useGameStore((state) => state.journeyMode)
  const gpsReading = useGameStore((state) => state.gpsReading)
  const worldOrigin = useGameStore((state) => state.worldOrigin)
  const worldFollowGps = useGameStore((state) => state.worldFollowGps)
  const cameraTarget = useMemo(() => {
    if (journeyStatus === 'completed' && routePoints.length > 1) {
      const last = routePoints[routePoints.length - 1]
      return [last.x, 0.8, last.z]
    }
    if (journeyActive && journeyMode === 'live' && gpsReading && worldFollowGps && worldOrigin) {
      const live = geoToLocal(gpsReading.coords, worldOrigin)
      return [live.x, 0.8, live.z]
    }
    if (!journeyActive || routePoints.length < 2) return [avatarPosition[0], 0.8, avatarPosition[2]]
    const scaled = journeyProgress * (routePoints.length - 1)
    const index = Math.min(routePoints.length - 2, Math.floor(scaled))
    const t = scaled - index
    const a = routePoints[index]; const b = routePoints[index + 1]
    return [THREE.MathUtils.lerp(a.x, b.x, t), 0.8, THREE.MathUtils.lerp(a.z, b.z, t)]
  }, [journeyActive, journeyStatus, journeyMode, gpsReading, worldFollowGps, worldOrigin, journeyProgress, routePoints, avatarPosition])
  useFrame((_, delta) => {
    if ((!journeyActive && journeyStatus !== 'completed') || routePoints.length < 2) return
    const target = new THREE.Vector3(cameraTarget[0], cameraTarget[1], cameraTarget[2])
    const desiredCamera = target.clone().add(new THREE.Vector3(13, 15, 17))
    camera.position.lerp(desiredCamera, 1 - Math.exp(-delta * 2.8))
    if (controlsRef.current) {
      controlsRef.current.target.lerp(target, 1 - Math.exp(-delta * 4))
      controlsRef.current.update()
    }
  })
  return (
    <>
      <color attach="background" args={['#182238']} />
      <fog attach="fog" args={['#182238', 100, 1800]} />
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
        <circleGeometry args={[620, 128]} />
        <meshStandardMaterial color="#334f43" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]} receiveShadow>
        <circleGeometry args={[640, 128]} />
        <meshStandardMaterial color="#273d30" />
      </mesh>
      {osmData
        ? <OSMWorld data={osmData} onInspect={(point) => setWorldInteraction({ type: 'landmark', ...point })} />
        : <DemoWorld />}
      {routePoints.length > 1 && <Road points={routePoints} route />}
      {journeyActive && routePoints.length > 1 && [0.1, 0.3, 0.5, 0.7, 0.9].map((progress, index) => {
        const point = routePoints[Math.min(routePoints.length - 1, Math.floor(progress * (routePoints.length - 1)))];
        return <RouteCoin key={index} position={[point.x, 0.4, point.z]} visible={!journeyCollectedCoins.includes(index)} index={index} />;
      })}
      {(journeyActive || journeyStatus === 'completed') && routePoints.length > 1 && [0.2, 0.4, 0.6, 0.8].map((progress, index) => {
        const point = routePoints[Math.min(routePoints.length - 1, Math.floor(progress * (routePoints.length - 1)))];
        return (
          <JourneyCheckpoint
            key={`checkpoint-${index}`}
            position={[point.x, 0, point.z]}
            index={index}
            completed={journeyCheckpoints.includes(index)}
          />
        );
      })}
      <JourneyVehicle routePoints={routePoints} avatarLoadout={avatarLoadout} />
      {!journeyActive && <PlayerAvatar position={avatarPosition} heading={avatarHeading} loadout={avatarLoadout} />}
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
        ref={controlsRef}
        makeDefault
        enablePan
        enableDamping
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.6}
        minDistance={12}
        maxDistance={90}
        target={cameraTarget}
      />
    </>
  )
}

export function GameWorld() {
  const osmData = useGameStore((state) => state.worldData)
  const worldOrigin = useGameStore((state) => state.worldOrigin)
  const worldFollowGps = useGameStore((state) => state.worldFollowGps)
  const gpsReading = useGameStore((state) => state.gpsReading)
  const route = useGameStore((state) => state.route)
  const gpsStatus = useGameStore((state) => state.gpsStatus)
  const savedLoadout = useAvatarStore((state) => state.loadout)
  const avatarPosition = useMemo(() => {
    if (!gpsReading || !worldFollowGps || !worldOrigin) return [0.3, 0.15, 1.2]
    const local = geoToLocal(gpsReading.coords, worldOrigin)
    // GPS fixes often drift into building footprints. Snap only very near a mapped road centreline.
    if (osmData?.roads?.length) {
      let nearest = null
      let nearestDistance = Infinity
      for (const road of osmData.roads) {
        for (let i = 1; i < road.points.length; i += 1) {
          const a = road.points[i - 1]; const b = road.points[i]
          const dx = b.x - a.x; const dz = b.z - a.z
          const lengthSq = dx * dx + dz * dz || 1
          const t = Math.max(0, Math.min(1, ((local.x - a.x) * dx + (local.z - a.z) * dz) / lengthSq))
          const point = { x: a.x + t * dx, z: a.z + t * dz }
          const distance = Math.hypot(local.x - point.x, local.z - point.z)
          if (distance < nearestDistance) { nearestDistance = distance; nearest = point }
        }
      }
      if (nearest && nearestDistance < 1.6) return [nearest.x, 0.22, nearest.z]
    }
    return [local.x, 0.16, local.z]
  }, [gpsReading, worldFollowGps, worldOrigin, osmData])
  const routePoints = useMemo(() => {
    if (!Array.isArray(route?.geometry?.coordinates) || !worldOrigin) return []
    return route.geometry.coordinates
      .filter((coordinate) => Array.isArray(coordinate) && Number.isFinite(coordinate[0]) && Number.isFinite(coordinate[1]))
      .map(([lng, lat]) => geoToLocal({ lat, lng }, worldOrigin))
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
      <Suspense fallback={
        <Html center>
          <div style={{ padding: '12px 16px', borderRadius: 12, color: '#e8f2df', background: 'rgba(8, 22, 16, .88)', border: '1px solid rgba(190, 229, 125, .28)', font: '12px Inter, sans-serif', whiteSpace: 'nowrap' }}>
            Preparing your Revery world…
          </div>
        </Html>
      }>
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
