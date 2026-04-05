// client/src/components/MusclePreview.jsx
// Mini 3D muscle viewer rendered inside the ExercisePanel header.
// Highlights the selected muscle (and subgroup where mesh data allows).

import { useRef, useEffect, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, CameraControls, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { MODEL_PATH, MESH_TO_MUSCLE, BONE_MESHES } from './MuscleModel';
import styles from './MusclePreview.module.css';

// ──────────────────────────────────────────────────────────────
// Subgroup → specific mesh names (only where the model actually
// has separate meshes per subgroup — combined meshes can't be split)
// ──────────────────────────────────────────────────────────────
const SUBGROUP_MESHES = {
  'calves/gastrocnemius': ['Gastrocnemius_Lateral_Medial'],
  'calves/soleus':        ['Soleus'],
  'back/lats':            ['Latissimus_Dorsi'],
  'hamstrings/long_head': ['Biceps_Femoris_Long_Head'],
  'hamstrings/short_head':['Biceps_Femoris_Short_Head'],
  'quads/inner':          ['Vastus_Medialis'],
  'quads/outer':          ['Vastus_Lateralis'],
  'triceps/lateral_head': ['Triceps_Lateral_Long_Heads'],
};

// ──────────────────────────────────────────────────────────────
// Inner scene — must live inside a <Canvas>
// ──────────────────────────────────────────────────────────────
function PreviewScene({ muscle, selectedSubgroup, cameraControlsRef }) {
  const { scene } = useGLTF(MODEL_PATH);
  const didFit = useRef(false);

  // Reset fit flag whenever the muscle changes so we re-zoom
  useEffect(() => { didFit.current = false; }, [muscle]);

  // Fit camera to the selected muscle on the first frame after mount/change
  useFrame(({ camera }) => {
    if (didFit.current || !cameraControlsRef.current || !muscle) return;
    didFit.current = true;

    const box = new THREE.Box3();
    scene.traverse((child) => {
      if (child.isMesh && MESH_TO_MUSCLE[child.name] === muscle) {
        box.expandByObject(child);
      }
    });
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      box.expandByScalar(size.length() * 0.15);
      cameraControlsRef.current.fitToBox(box, false);
    }
  });

  // Work out which mesh names to fully highlight
  const subgroupKey = selectedSubgroup ? `${muscle}/${selectedSubgroup}` : null;
  const subgroupMeshes = subgroupKey ? SUBGROUP_MESHES[subgroupKey] : null;

  const meshes = [];
  scene.traverse((child) => {
    if (!child.isMesh) return;
    const meshMuscle = MESH_TO_MUSCLE[child.name];
    const isBone     = BONE_MESHES.has(child.name);
    const isTarget   = meshMuscle === muscle;

    // If a subgroup with known meshes is selected, only those glow fully;
    // the rest of the muscle group dims to a subtle tint
    let color   = '#c0392b';
    let opacity = 0.06;

    if (isBone) {
      color   = '#e8dcc8';
      opacity = 0.10;
    } else if (isTarget) {
      if (subgroupMeshes) {
        color   = subgroupMeshes.includes(child.name) ? '#e8ff47' : '#b8a800';
        opacity = subgroupMeshes.includes(child.name) ? 1 : 0.35;
      } else {
        color   = '#e8ff47';
        opacity = 1;
      }
    }

    meshes.push(
      <mesh
        key={child.name}
        geometry={child.geometry}
        position={child.position}
        rotation={child.rotation}
        scale={child.scale}
      >
        <meshStandardMaterial
          color={color}
          transparent
          opacity={opacity}
          roughness={0.6}
          metalness={isTarget ? 0.15 : 0.05}
          depthWrite={opacity > 0.5}
        />
      </mesh>
    );
  });

  return <group>{meshes}</group>;
}

// ──────────────────────────────────────────────────────────────
// Public component
// ──────────────────────────────────────────────────────────────
export default function MusclePreview({ muscle, selectedSubgroup }) {
  const cameraControlsRef = useRef();

  if (!muscle) return null;

  return (
    <div className={styles.preview}>
      <Canvas
        camera={{ position: [0, 0.5, 3.5], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 6, 3]} intensity={1.4} />
        <pointLight position={[-3, 2, -2]} intensity={0.4} color="#4040ff" />
        <Environment preset="city" />

        <CameraControls
          ref={cameraControlsRef}
          minDistance={0.3}
          maxDistance={10}
          minPolarAngle={0}
          maxPolarAngle={Math.PI}
        />

        <Suspense fallback={null}>
          <PreviewScene
            muscle={muscle}
            selectedSubgroup={selectedSubgroup}
            cameraControlsRef={cameraControlsRef}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
