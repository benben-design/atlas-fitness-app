// mobile/src/data/muscleMeshes.js
// Copied unchanged from client/src/components/MuscleModel.jsx (Ecorche by Alex Lashko mesh names).
// MESH_TO_MUSCLE values must match exercises.muscle_group in the database.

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
