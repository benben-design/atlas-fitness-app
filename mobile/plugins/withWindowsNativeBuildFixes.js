// mobile/plugins/withWindowsNativeBuildFixes.js
// ─────────────────────────────────────────────────────────────
// Windows-only fix for native (C++) builds in this project folder.
//
// The project path contains an apostrophe ("Ben's Learning"). CMake writes the linker's
// response file with Windows quoting, but the NDK's clang reads response files with POSIX
// quoting, where an apostrophe opens a quoted string. Every native library that links through a
// response file (react-native-worklets, for example) then fails with "no such file or directory".
// Passing --rsp-quoting=windows to the linker makes clang read the file with Windows rules.
//
// Added to android/build.gradle (libraries) and android/app/build.gradle (the app) on prebuild;
// it only takes effect when Gradle runs on Windows.
//
// Machine-specific settings (space-free SDK path, CMake 3.31.6) live in the untracked file
// mobile/android.local.properties. Prebuild copies it to android/local.properties, because
// prebuild regenerates android/. See mobile/MIGRATION_PROGRESS.md > Environment.
// ─────────────────────────────────────────────────────────────
const fs   = require('fs');
const path = require('path');
const { withProjectBuildGradle, withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const MARKER = '// atlas: windows native build fix';

const SNIPPET = `
${MARKER} (see mobile/plugins/withWindowsNativeBuildFixes.js)
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  def addRspQuoting = { sub ->
    def androidExt = sub.extensions.findByName('android')
    if (androidExt != null) {
      androidExt.defaultConfig.externalNativeBuild.cmake.arguments('-DCMAKE_SHARED_LINKER_FLAGS=--rsp-quoting=windows')
    }
  }
  subprojects { sub ->
    if (sub.state.executed) {
      addRspQuoting(sub)
    } else {
      sub.afterEvaluate { addRspQuoting(sub) }
    }
  }
}
`;

// The React Native root plugin evaluates :app before the root build file finishes, so the
// root-level hook above reaches :app too late. :app gets the same flag from its own build file.
const APP_SNIPPET = `
${MARKER} (see mobile/plugins/withWindowsNativeBuildFixes.js)
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  android.defaultConfig.externalNativeBuild.cmake.arguments('-DCMAKE_SHARED_LINKER_FLAGS=--rsp-quoting=windows')
}
`;

function withRspQuoting(config) {
  const withRoot = withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents += SNIPPET;
    }
    return cfg;
  });
  return withAppBuildGradle(withRoot, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents += APP_SNIPPET;
    }
    return cfg;
  });
}

// Copies mobile/android.local.properties (untracked, per machine) into the generated project.
function withLocalProperties(config) {
  return withDangerousMod(config, ['android', (cfg) => {
    const source = path.join(cfg.modRequest.projectRoot, 'android.local.properties');
    if (fs.existsSync(source)) {
      fs.copyFileSync(source, path.join(cfg.modRequest.platformProjectRoot, 'local.properties'));
    }
    return cfg;
  }]);
}

module.exports = function withWindowsNativeBuildFixes(config) {
  return withLocalProperties(withRspQuoting(config));
};
