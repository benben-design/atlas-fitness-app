// mobile/scripts/decode-model.mjs
// ─────────────────────────────────────────────────────────────
// Decodes the web app's Draco-compressed muscle model into a plain GLB for React Native.
// three's DRACOLoader needs Web Workers, which React Native does not have (Phase 1 spike:
// "ReferenceError: Property 'Worker' doesn't exist"), so the app ships the decoded file.
//
//   npm run model:decode
//   (reads ../client/public/models/ecorche.glb, writes assets/models/ecorche-plain.glb)
// ─────────────────────────────────────────────────────────────
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const here   = path.dirname(fileURLToPath(import.meta.url));
const input  = path.resolve(here, '../../client/public/models/ecorche.glb');
const output = path.resolve(here, '../assets/models/ecorche-plain.glb');

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });

const doc = await io.read(input);
doc.getRoot().listExtensionsUsed()
  .filter(ext => ext.extensionName === 'KHR_draco_mesh_compression')
  .forEach(ext => ext.dispose());
await io.write(output, doc);

console.log(`decoded ${doc.getRoot().listMeshes().length} meshes -> ${path.relative(process.cwd(), output)}`);
