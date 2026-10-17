// mobile/app/spike-3d.js
// ─────────────────────────────────────────────────────────────
// Phase 1 spike (throwaway): render the muscle model with React Three Fiber on native.
//   ?model=draco  the web's Draco-compressed GLB (tests Draco decoding on Hermes)
//   ?model=plain  the same model decoded offline with gltf-transform (no Draco)
// Measures load time and FPS, and reproduces the web look: muscle colors, tapped mesh in gold,
// idle auto-rotation, same lights and camera. The real component is built in Phase 3 (Home).
// ─────────────────────────────────────────────────────────────
import { Component, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { useGLTF } from '@react-three/drei/native';
import * as THREE from 'three';
import { MESH_TO_MUSCLE, BONE_MESHES } from '../src/data/muscleMeshes';

const MODELS = {
  draco: require('../assets/models/ecorche.glb'),
  plain: require('../assets/models/ecorche-plain.glb'),
};

const COLOR_DEFAULT  = '#c0392b';
const COLOR_SELECTED = '#f5c518';
const COLOR_BONE     = '#e8dcc8';

// ── Error boundary: a failed load (for example Draco) shows its message instead of crashing ──
class LoadErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.log('[spike-3d] load error:', String(error?.message ?? error)); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={styles.center}>
        <Text style={styles.error}>LOAD FAILED</Text>
        <Text style={styles.errorText}>{String(this.state.error?.message ?? this.state.error)}</Text>
      </View>
    );
  }
}

// ── Camera fit, like the web's initial fitToBox (+4%) ──────────
function FitCamera({ target }) {
  const camera = useThree(state => state.camera);
  const done = useRef(false);
  useFrame(() => {
    if (done.current || !target.current) return;
    const box = new THREE.Box3().setFromObject(target.current);
    if (box.isEmpty()) return;
    done.current = true;
    const size   = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const fov    = THREE.MathUtils.degToRad(camera.fov);
    const dist   = (Math.max(size.y, size.x / camera.aspect) / 2 / Math.tan(fov / 2)) * 1.04;
    camera.position.set(center.x, center.y, center.z + dist + size.z / 2);
    camera.lookAt(center);
  });
  return null;
}

// ── Model ──────────────────────────────────────────────────────
function Model({ source, useDraco, selected, onSelect, onReady, onFps }) {
  // Meshopt off: its decoder needs WebAssembly, which Hermes does not provide.
  const { scene } = useGLTF(source, useDraco, false);
  const group = useRef();
  const frames = useRef({ count: 0, since: 0, first: true });

  const meshes = useMemo(() => {
    const list = [];
    scene.traverse(child => { if (child.isMesh) list.push(child); });
    return list;
  }, [scene]);

  useFrame((state, delta) => {
    const f = frames.current;
    const now = state.clock.elapsedTime;
    if (f.first) { f.first = false; f.since = now; onReady(meshes.length); }
    if (!selected && group.current) group.current.rotation.y += delta * 0.3; // idle auto-rotate
    f.count += 1;
    if (now - f.since >= 1) { onFps(Math.round(f.count / (now - f.since))); f.count = 0; f.since = now; }
  });

  return (
    <group ref={group} position={[0, -0.4, 0]}>
      {meshes.map(child => {
        const muscle = MESH_TO_MUSCLE[child.name];
        const isBone = BONE_MESHES.has(child.name);
        const color  = child.name === selected ? COLOR_SELECTED : isBone ? COLOR_BONE : COLOR_DEFAULT;
        return (
          <mesh
            key={child.uuid}
            geometry={child.geometry}
            position={child.position}
            rotation={child.rotation}
            scale={child.scale}
            castShadow
            receiveShadow
            onClick={muscle ? (e) => { e.stopPropagation(); onSelect(child.name, muscle); } : undefined}
          >
            <meshStandardMaterial
              color={color}
              roughness={isBone ? 0.8 : 0.6}
              metalness={isBone ? 0.05 : 0.1}
              transparent={!muscle && !isBone}
              opacity={muscle || isBone ? 1 : 0.4}
            />
          </mesh>
        );
      })}
      <FitCamera target={group} />
    </group>
  );
}

// ── Screen ─────────────────────────────────────────────────────
export default function Spike3D() {
  const { model = 'plain' } = useLocalSearchParams();
  const variant = MODELS[model] ? model : 'plain';
  const mountedAt = useRef(globalThis.performance.now());
  const [status, setStatus]     = useState('loading');
  const [loadMs, setLoadMs]     = useState(null);
  const [fps, setFps]           = useState(null);
  const [selected, setSelected] = useState(null);
  const [muscle, setMuscle]     = useState(null);

  const handleReady = useCallback((meshCount) => {
    const ms = Math.round(globalThis.performance.now() - mountedAt.current);
    setLoadMs(ms);
    setStatus(`ready (${meshCount} meshes)`);
    console.log(`[spike-3d] model=${variant} first frame after ${ms} ms, meshes=${meshCount}`);
  }, [variant]);

  const handleFps = useCallback((value) => {
    setFps(value);
    console.log(`[spike-3d] model=${variant} fps=${value}`);
  }, [variant]);

  const handleSelect = useCallback((meshName, group) => {
    setSelected(meshName);
    setMuscle(group);
    console.log(`[spike-3d] tapped mesh=${meshName} group=${group}`);
  }, []);

  return (
    <View style={styles.screen}>
      <LoadErrorBoundary>
        <Canvas style={styles.canvas} camera={{ position: [0, 0.5, 3.5], fov: 34 }} shadows>
          <ambientLight intensity={0.8} />
          <directionalLight position={[3, 6, 3]} intensity={1.6} castShadow />
          <directionalLight position={[-3, 4, -2]} intensity={0.7} />
          <pointLight position={[-3, 3, -3]} intensity={0.7} color="#4040ff" />
          <pointLight position={[0, 4, 4]} intensity={0.5} color="#ffffff" />
          <hemisphereLight args={['#ffffff', '#444466', 0.6]} />
          <Suspense fallback={null}>
            <Model
              source={MODELS[variant]}
              useDraco={variant === 'draco'}
              selected={selected}
              onSelect={handleSelect}
              onReady={handleReady}
              onFps={handleFps}
            />
          </Suspense>
        </Canvas>
      </LoadErrorBoundary>

      <View style={styles.hud} pointerEvents="none">
        <Text style={styles.hudText}>model: {variant}  |  {status}</Text>
        <Text style={styles.hudText}>first frame: {loadMs ?? '-'} ms  |  fps: {fps ?? '-'}</Text>
        <Text style={styles.hudText}>tapped: {muscle ? muscle.toUpperCase() : '-'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen:    { flex: 1, backgroundColor: '#0a0a0f' },
  canvas:    { flex: 1 },
  center:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  error:     { color: '#ff4747', fontSize: 20, fontWeight: '700' },
  errorText: { color: '#f0f0f5', fontSize: 13, textAlign: 'center' },
  hud:       { position: 'absolute', top: 48, left: 16, right: 16, gap: 2 },
  hudText:   { color: '#e8ff47', fontSize: 13, fontWeight: '600' },
});
