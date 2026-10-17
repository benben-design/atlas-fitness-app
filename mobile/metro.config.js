// mobile/metro.config.js
// ─────────────────────────────────────────────────────────────
// Default Expo Metro config, plus:
//  - 3D model files bundled as assets (loaded through expo-asset).
//  - Every import of "three" resolves to its ES module build. The CommonJS build
//    (three.cjs, picked for require() calls such as the ones in React Three Fiber's
//    native bundle) calls Node's process.emitWarning, which React Native does not have,
//    and crashes with "undefined is not a function". One build also guarantees a single
//    three instance across R3F, drei and three-stdlib.
// ─────────────────────────────────────────────────────────────
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('glb', 'gltf');

const THREE_ESM = path.join(__dirname, 'node_modules', 'three', 'build', 'three.module.js');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') {
    return { type: 'sourceFile', filePath: THREE_ESM };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
