// client/src/components/MuscleModel.jsx
// ═══════════════════════════════════════════════════════════════
//  3D INTERACTIVE MUSCLE MODEL
//  Built with @react-three/fiber (R3F) + @react-three/drei
// ═══════════════════════════════════════════════════════════════
//
//  ┌─────────────────────────────────────────────────────────┐
//  │  HOW TO ADD YOUR 3D MODEL FILE                          │
//  │                                                         │
//  │  1. Place your .glb or .gltf file here:                 │
//  │       client/public/models/human_muscles.glb            │
//  │                                                         │
//  │  2. Update the MODEL_PATH constant below to match       │
//  │     your exact filename.                                │
//  │                                                         │
//  │  3. Open your .glb in a viewer (e.g. gltf.report or    │
//  │     Blender) to find the exact mesh names, then        │
//  │     add them to the MESH_TO_MUSCLE map below.           │
//  └─────────────────────────────────────────────────────────┘

import { Suspense, useRef, useState, useCallback, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  useGLTF,
  CameraControls,
  Html,
  Center,
} from '@react-three/drei';
import * as THREE from 'three';
import styles from './MuscleModel.module.css';

// ──────────────────────────────────────────────────────────────
// Draco decoder — served locally from /public/draco/ so there
// is no external network fetch on load.
// ──────────────────────────────────────────────────────────────
useGLTF.setDecoderPath('/draco/');

// ──────────────────────────────────────────────────────────────
// ▶ STEP 1 — Set the path to YOUR model file.
//   The file must live inside client/public/ so Vite can serve it.
//   Example: if your file is client/public/models/body.glb
//            set MODEL_PATH = '/models/body.glb'
// ──────────────────────────────────────────────────────────────
export const MODEL_PATH = '/models/ecorche.glb';

// ──────────────────────────────────────────────────────────────
// ▶ STEP 2 — Map 3D mesh names → database muscle_group values.
//
//   To find your mesh names:
//     a) Open your .glb in https://gltf.report/ (free, browser-based)
//     b) OR open Blender → File → Import → glTF 2.0 → inspect the
//        outliner panel on the right for object/mesh names
//     c) They usually look like: "Chest_Mesh", "Biceps_L", etc.
//
//   The VALUE must exactly match the `muscle_group` stored in
//   your PostgreSQL `exercises` table.
//
//   Example (replace with YOUR model's actual mesh names):
// ──────────────────────────────────────────────────────────────
// Ecorche by Alex Lashko — actual mesh names from the model
export const MESH_TO_MUSCLE = {
  // ── Chest ──────────────────────────────────────────────────
  'Pectoralis_Major_Clavicular_Sternocostal_Abdominal': 'chest',
  'Pectoralis_Minor': 'chest',
  'Serratus_Anterior': 'chest',

  // ── Back ───────────────────────────────────────────────────
  'Latissimus_Dorsi': 'back',
  'Rhomboideus_Major': 'back',
  'Rhomboideus_Minor': 'back',
  'Infraspinatus': 'back',
  'Teres_Major': 'back',
  'Teres_Minor': 'back',
  'Subscapularis': 'back',
  'Supraspinatus': 'back',
  'Spinalis_Thoracis': 'back',
  'Longissimus_Thoracis': 'back',
  'Iliocostalis_Lumborum': 'back',
  'Serratus_Posterior_Superior': 'back',
  'Serratus_Posterior_Inferior': 'back',

  // ── Traps / Neck ───────────────────────────────────────────
  'Trapezius': 'traps',
  'Splenius_Capitis': 'traps',
  'Splenius_Cervicis': 'traps',
  'Semispinalis_Capitis_Medial': 'traps',
  'Semispinalis_Capitis_Lateral': 'traps',
  'Levator_Scapulae': 'traps',

  // ── Shoulders ──────────────────────────────────────────────
  'Deltoid_Anterior_Middle_Posterior': 'shoulders',

  // ── Biceps ─────────────────────────────────────────────────
  'Biceps_Brachii': 'biceps',
  'Brachialis': 'biceps',
  'Corabrachialis': 'biceps',

  // ── Triceps ────────────────────────────────────────────────
  'Triceps_Lateral_Long_Heads': 'triceps',
  'Triceps_Medial_Head': 'triceps',
  'Anconeus': 'triceps',

  // ── Forearms ───────────────────────────────────────────────
  'Flexor_Carpi_Radialis': 'forearms',
  'Flexor_Carpi_Ulnaris': 'forearms',
  'Pronator_Teres': 'forearms',
  'Palmaris_Longus': 'forearms',
  'Brachioradialis': 'forearms',
  'Flexor_Digitorum_Superficialis': 'forearms',
  'Flexor_Digitorum_Profundus': 'forearms',
  'Flexor_Pollicis_Longus': 'forearms',
  'Pronator_Quadratus': 'forearms',
  'Extensor_Carpi_Radialis_Longus': 'forearms',
  'Extensor_Carpi_Radialis_Brevis': 'forearms',
  'Extensor_Digitorum': 'forearms',
  'Extensor_Digiti_Minimi': 'forearms',
  'Extensor_Carpi_Ulnaris': 'forearms',
  'Extensor_Indicis': 'forearms',
  'Extensor_Pollicis_Longus': 'forearms',
  'Extensor_Pollicis_Brevis': 'forearms',
  'Abductor_Pollicis_Longus': 'forearms',
  'Supinator': 'forearms',

  // ── Abs ────────────────────────────────────────────────────
  'Rectus_Abdominis': 'abs',
  'External_Oblique': 'abs',

  // ── Glutes ─────────────────────────────────────────────────
  'Gluteus_Maximus': 'glutes',
  'Gluteus_Medius': 'glutes',
  'Gluteus_Minimus': 'glutes',
  'Tensor_Fascia_Lata': 'glutes',

  // ── Quads ──────────────────────────────────────────────────
  'Rectus_Femoris': 'quads',
  'Vastus_Lateralis': 'quads',
  'Vastus_Medialis': 'quads',
  'Vastus_Intermedius': 'quads',
  'Sartorius': 'quads',
  'Pectineus': 'quads',

  // ── Hamstrings ─────────────────────────────────────────────
  'Biceps_Femoris_Long_Head': 'hamstrings',
  'Biceps_Femoris_Short_Head': 'hamstrings',
  'Semitendinosus': 'hamstrings',
  'Semimembranosus': 'hamstrings',
  'Gracilis': 'hamstrings',

  // ── Calves ─────────────────────────────────────────────────
  'Gastrocnemius_Lateral_Medial': 'calves',
  'Soleus': 'calves',
  'Tibialis_Anterior': 'calves',
  'Fibularis_Longus': 'calves',
  'Fibularis_Brevis': 'calves',
  'Extensor_Hallucis_Longus': 'calves',
  'Extensor_Digitorum_Longus': 'calves',
  'Flexor_Digitorum_Longus': 'calves',
  'Flexor_Hallucis_Longus': 'calves',
};

// ──────────────────────────────────────────────────────────────
// Material constants
// ──────────────────────────────────────────────────────────────
const COLOR_DEFAULT = new THREE.Color('#c0392b');   // resting muscle red
const COLOR_HOVER = new THREE.Color('#e8ff47');   // lime hover
const COLOR_SELECTED = new THREE.Color('#f5c518');   // gold selected
const COLOR_BONE = new THREE.Color('#e8dcc8');   // ivory bone color

// Skeletal mesh names — rendered in bone color, not interactive
export const BONE_MESHES = new Set([
  'Skull', 'Mandible', 'Hyoid', 'Teeth_Upper', 'Teeth_lower',
  'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7',
  'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12',
  'L1', 'L2', 'L3', 'L4', 'L5', 'Sacrum', 'Coccyx', 'Hip', 'Ischium',
  'Rib_1st', 'Rib_2nd', 'Rib_3rd', 'Rib_4th', 'Rib_5th', 'Rib_6th',
  'Rib_7th', 'Rib_8th', 'Rib_9th', 'Rib_10th', 'Rib_11th', 'Rib_12th',
  'Costal_Cartilages', 'Sternum', 'Clavicle', 'Scapula', 'Humerus',
  'Radius', 'Ulna', 'Femur', 'Tibia', 'Fibula', 'Patella',
  'Trapezium', 'Scaphoid', 'Lunate', 'Triquetral', 'Pisiform',
  'Hamate', 'Capitate', 'Trapezoid',
  'Metacarpal_1st', 'Metacarpal_2nd', 'Metacarpal_3rd', 'Metacarpal_4th', 'Metacarpal_5th',
  'Hand_Phalanx_Proximal_1st', 'Hand_Phalanx_Proximal_2nd', 'Hand_Phalanx_Proximal_3rd',
  'Hand_Phalanx_Proximal_4th', 'Hand_Phalanx_Proximal_5th',
  'Hand_Phalanx_Middle_2nd', 'Hand_Phalanx_Middle_3rd', 'Hand_Phalanx_Middle_4th', 'Hand_Phalanx_Middle_5th',
  'Hand_Phalanx_Distal_1st', 'Hand_Phalanx_Distal_2nd', 'Hand_Phalanx_Distal_3rd',
  'Hand_Phalanx_Distal_4th', 'Hand_Phalanx_Distal_5th',
  'Calcaneus', 'Cuboud', 'Intermediate_Cuneiform', 'Lateral_Cuneiform',
  'Medial_Cuneiform', 'Novicular', 'Talus',
  'Metatarsal_1st', 'Metatarsal_2nd', 'Metatarsal_3rd', 'Metatarsal_4th', 'Metatarsal_5th',
  'Foot_Phalanx_Proximal_1st', 'Foot_Phalanx_Proximal_2nd', 'Foot_Phalanx_Proximal_3rd',
  'Foot_Phalanx_Proximal_4th', 'Foot_Phalanx_Proximal_5th',
  'Foot_Phalanx_Middle_2nd', 'Foot_Phalanx_Middle_3rd', 'Foot_Phalanx_Middle_4th', 'Foot_Phalanx_Middle_5th',
  'Foot_Phalanx_Distal_1st', 'Foot_Phalanx_Distal_2nd', 'Foot_Phalanx_Distal_3rd',
  'Foot_Phalanx_Distal_4th', 'Foot_Phalanx_Distal_5th',
  'Patellar_Ligament', 'Illiotibial_Tract',
]);

// ──────────────────────────────────────────────────────────────
// Inner scene — loads and renders the GLTF model
// ──────────────────────────────────────────────────────────────
function MuscleScene({ onMuscleClick, hoveredMesh, setHoveredMesh, selectedMesh, cameraControlsRef, isDragging, isResetting, onFitted }) {
  const { scene } = useGLTF(MODEL_PATH);
  const groupRef = useRef();
  const hoveredRef = useRef(null);
  const hasFit = useRef(false);
  const frameCount = useRef(0);
  // updateWorldMatrix forces matrices to be current; 1 frame is enough.
  const FRAMES_BEFORE_FIT = 1;

  useFrame(() => {
    if (hasFit.current) return;
    if (!cameraControlsRef?.current || !groupRef.current) return;
    frameCount.current++;
    if (frameCount.current < FRAMES_BEFORE_FIT) return;
    groupRef.current.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(groupRef.current);
    if (box.isEmpty()) return;
    hasFit.current = true;
    const size = box.getSize(new THREE.Vector3());
    box.expandByScalar(size.length() * 0.04);
    cameraControlsRef.current.fitToBox(box, false);
    cameraControlsRef.current.saveState();
    onFitted?.();
  });

  // Raycast every frame so hover works even when the cursor is still.
  // We manually call setFromCamera so the ray stays correct as the
  // camera moves during auto-rotate (stale ray = nothing detected).
  useFrame(({ raycaster, camera, pointer }) => {
    // Clear highlight while dragging or camera is resetting
    if (isDragging.current || isResetting.current || !groupRef.current) {
      if (hoveredRef.current !== null) {
        hoveredRef.current = null;
        setHoveredMesh(null);
        document.body.style.cursor = 'default';
      }
      return;
    }
    // Recalculate ray from current camera + last known mouse position.
    // This keeps hover correct even when the camera auto-rotates and
    // the cursor is stationary.
    raycaster.setFromCamera(pointer, camera);
    const clickable = [];
    groupRef.current.traverse((child) => {
      if (child.isMesh && MESH_TO_MUSCLE[child.name]) clickable.push(child);
    });
    const hits = raycaster.intersectObjects(clickable, false);
    const hit = hits.length > 0 ? hits[0].object.name : null;
    if (hit !== hoveredRef.current) {
      hoveredRef.current = hit;
      setHoveredMesh(hit);
      document.body.style.cursor = hit ? 'pointer' : 'default';
    }
  });

  // Zoom camera to fit all meshes belonging to the clicked muscle group
  const zoomToMuscle = useCallback((muscleKey) => {
    if (!cameraControlsRef?.current) return;
    const box = new THREE.Box3();
    scene.traverse((child) => {
      if (child.isMesh && MESH_TO_MUSCLE[child.name] === muscleKey) {
        box.expandByObject(child);
      }
    });
    if (!box.isEmpty()) {
      // Expand by 15% of the diagonal for comfortable framing
      const size = box.getSize(new THREE.Vector3());
      box.expandByScalar(size.length() * 0.15);
      cameraControlsRef.current.fitToBox(box, true);
    }
  }, [scene, cameraControlsRef]);

  // Walk every mesh in the loaded model and apply interactivity
  const renderMeshes = useCallback(() => {
    const elements = [];

    scene.traverse((child) => {
      if (!child.isMesh) return;

      const meshName = child.name;
      const muscleKey = MESH_TO_MUSCLE[meshName];
      const isClickable = Boolean(muscleKey);
      const isBone = BONE_MESHES.has(meshName);

      // Determine color state
      let color = isBone ? COLOR_BONE : COLOR_DEFAULT;
      if (meshName === selectedMesh) color = COLOR_SELECTED;
      else if (meshName === hoveredMesh) color = COLOR_HOVER;

      elements.push(
        <mesh
          key={meshName}
          name={meshName}
          geometry={child.geometry}
          position={child.position}
          rotation={child.rotation}
          scale={child.scale}
          castShadow
          receiveShadow
          // ── Click → zoom in, then fire the callback ──
          // Guard: skip if the user was dragging to rotate
          onClick={(e) => {
            if (!isClickable || isDragging.current) return;
            e.stopPropagation();
            zoomToMuscle(muscleKey);
            onMuscleClick(muscleKey, meshName);
          }}
        >
          <meshStandardMaterial
            color={color}
            roughness={isBone ? 0.8 : 0.6}
            metalness={isBone ? 0.05 : 0.1}
            transparent={!isClickable && !isBone}
            opacity={isClickable || isBone ? 1 : 0.4}
          />
          {/* Tooltip label on hover */}
          {hoveredMesh === meshName && (
            <Html distanceFactor={10} center>
              <div className={styles.tooltip}>
                {muscleKey.toUpperCase()}
              </div>
            </Html>
          )}
        </mesh>
      );
    });

    return elements;
  }, [scene, hoveredMesh, selectedMesh, onMuscleClick, zoomToMuscle, isDragging]);

  return (
    <group ref={groupRef}>
      {renderMeshes()}
    </group>
  );
}

// ──────────────────────────────────────────────────────────────
// Fallback placeholder shown when NO model file is found.
// Shows a colour-coded clickable body silhouette built from
// primitive Three.js geometries so you can develop the UI
// before attaching the real model.
// ──────────────────────────────────────────────────────────────
function PlaceholderBody({ onMuscleClick, hoveredMesh, setHoveredMesh, selectedMesh }) {
  const regions = [
    { name: 'chest', pos: [0, 0.7, 0.15], geo: [0.45, 0.3, 0.1] },
    { name: 'abs', pos: [0, 0.15, 0.15], geo: [0.35, 0.45, 0.1] },
    { name: 'shoulders', pos: [0, 0.95, 0], geo: [0.85, 0.15, 0.2] },
    { name: 'biceps', pos: [0, 0.5, 0], geo: [0.9, 0.3, 0.15] }, // both sides placeholder
    { name: 'quads', pos: [0, -0.65, 0.1], geo: [0.6, 0.5, 0.15] },
    { name: 'back', pos: [0, 0.6, -0.2], geo: [0.7, 0.55, 0.1] },
    { name: 'glutes', pos: [0, 0.05, -0.2], geo: [0.5, 0.35, 0.1] },
    { name: 'hamstrings', pos: [0, -0.6, -0.15], geo: [0.55, 0.4, 0.12] },
  ];

  return (
    <group>
      {/* Body torso */}
      <mesh position={[0, 0.4, 0]}>
        <capsuleGeometry args={[0.5, 1.6, 8, 16]} />
        <meshStandardMaterial color="#1a1a2e" roughness={0.8} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.6, 0]}>
        <sphereGeometry args={[0.28, 16, 16]} />
        <meshStandardMaterial color="#2a1a0e" roughness={0.9} />
      </mesh>
      {/* Clickable muscle regions */}
      {regions.map(({ name, pos, geo }) => {
        const isHovered = hoveredMesh === name;
        const isSelected = selectedMesh === name;
        let color = '#8b2222';
        if (isSelected) color = '#f5c518';
        else if (isHovered) color = '#e8ff47';

        return (
          <mesh
            key={name}
            position={pos}
            onPointerEnter={(e) => {
              e.stopPropagation();
              setHoveredMesh(name);
              document.body.style.cursor = 'pointer';
            }}
            onPointerLeave={() => {
              setHoveredMesh(null);
              document.body.style.cursor = 'default';
            }}
            onClick={(e) => {
              e.stopPropagation();
              onMuscleClick(name, name);
            }}
          >
            <boxGeometry args={geo} />
            <meshStandardMaterial
              color={color}
              roughness={0.5}
              transparent
              opacity={0.75}
            />
            {isHovered && (
              <Html distanceFactor={8} center>
                <div className={styles.tooltip}>{name.toUpperCase()}</div>
              </Html>
            )}
          </mesh>
        );
      })}
    </group>
  );
}

// ──────────────────────────────────────────────────────────────
// Public component — exported to HomePage
// ──────────────────────────────────────────────────────────────
export default function MuscleModel({ onMuscleClick, selectedMuscle, controlsEnabled = true }) {
  const [hoveredMesh, setHoveredMesh] = useState(null);
  const [selectedMesh, setSelectedMesh] = useState(null);
  const cameraControlsRef = useRef();
  const isDragging = useRef(false);
  const pointerDownPos = useRef({ x: 0, y: 0 });
  const isResetting = useRef(false);
  const hasSelected = useRef(false);
  const wrapperRef = useRef(null);

  const handleFitted = useCallback(() => {
    if (wrapperRef.current) {
      wrapperRef.current.classList.add(styles.canvasReady);
    }
  }, []);

  const handleMuscleClick = useCallback((muscleGroup, meshName) => {
    setSelectedMesh(meshName);
    onMuscleClick(muscleGroup);
  }, [onMuscleClick]);

  // When the panel is closed (selectedMuscle → null), animate back to the full-body view.
  // Guard: only call reset() after the user has actually selected something —
  // not on initial mount where selectedMuscle is already null.
  useEffect(() => {
    if (selectedMuscle !== null) {
      hasSelected.current = true;
    }
    if (selectedMuscle === null && hasSelected.current) {
      setSelectedMesh(null);
      setHoveredMesh(null);
      isResetting.current = true;
      cameraControlsRef.current?.reset(true);
      // isResetting is cleared in onPointerMove once the user moves the mouse
    }
  }, [selectedMuscle]);

  // Toggle auto-rotate: spin when idle, pause when interacting
  useEffect(() => {
    if (!cameraControlsRef.current) return;
    cameraControlsRef.current.autoRotate = !hoveredMesh && !selectedMesh;
  }, [hoveredMesh, selectedMesh]);

  const [modelAvailable] = useState(true);

  return (
    <div
      ref={wrapperRef}
      className={styles.canvasWrapper}
      onPointerDown={(e) => {
        isDragging.current = false;
        pointerDownPos.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        // Re-enable hover once the user moves the mouse after closing a panel
        if (isResetting.current) {
          isResetting.current = false;
          return;
        }
        if (isDragging.current) return;
        const dx = e.clientX - pointerDownPos.current.x;
        const dy = e.clientY - pointerDownPos.current.y;
        if (dx * dx + dy * dy > 16) isDragging.current = true; // 4px threshold
      }}
    >
      <Canvas
        camera={{ position: [0, 0.5, 3.5], fov: 34 }}
        shadows
        gl={{ antialias: true }}
        style={{ background: 'transparent' }}
      >
        {/* Lighting */}
        <ambientLight intensity={0.8} />
        <directionalLight position={[3, 6, 3]} intensity={1.6} castShadow />
        <directionalLight position={[-3, 4, -2]} intensity={0.7} />
        <pointLight position={[-3, 3, -3]} intensity={0.7} color="#4040ff" />
        <pointLight position={[0, 4, 4]} intensity={0.5} color="#ffffff" />
        <hemisphereLight skyColor="#ffffff" groundColor="#444466" intensity={0.6} />

        {/* Camera controls — smooth animated zoom with fitToBox on muscle click */}
        <CameraControls
          ref={cameraControlsRef}
          minDistance={1}
          maxDistance={10}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI - Math.PI / 6}
          autoRotateSpeed={0.3}
          makeDefault
          enabled={controlsEnabled}
        />

        {/* ── Model ──────────────────────────────────────── */}
        <Center position={[0, -0.4, 0]}>
          <Suspense fallback={
            <PlaceholderBody
              onMuscleClick={handleMuscleClick}
              hoveredMesh={hoveredMesh}
              setHoveredMesh={setHoveredMesh}
              selectedMesh={selectedMesh}
            />
          }>
            {modelAvailable ? (
              <MuscleScene
                onMuscleClick={handleMuscleClick}
                hoveredMesh={hoveredMesh}
                setHoveredMesh={setHoveredMesh}
                selectedMesh={selectedMesh}
                cameraControlsRef={cameraControlsRef}
                isDragging={isDragging}
                isResetting={isResetting}
                onFitted={handleFitted}
              />
            ) : (
              <PlaceholderBody
                onMuscleClick={handleMuscleClick}
                hoveredMesh={hoveredMesh}
                setHoveredMesh={setHoveredMesh}
                selectedMesh={selectedMesh}
              />
            )}
          </Suspense>
        </Center>
      </Canvas>

    </div>
  );
}

// Preload the model as early as possible
useGLTF.preload(MODEL_PATH);
