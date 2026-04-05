# 3D Model Assets

Place your `.glb` or `.gltf` muscle model file in this directory.

**Expected filename:** `human_muscles.glb`

If you use a different filename, update the `MODEL_PATH` constant at the top of:

```
client/src/components/MuscleModel.jsx
```

## How to find your mesh names

Open your `.glb` file using one of these free tools, then update the
`MESH_TO_MUSCLE` map in `MuscleModel.jsx` with the exact mesh names:

- **Browser-based:** https://gltf.report/ — drag & drop your file, check the Scene panel
- **Blender:** File → Import → glTF 2.0 → check the Outliner (top-right)
- **VS Code:** install the "glTF Tools" extension → open the file → Scene Explorer

## Supported formats

| Format | Support |
|--------|---------|
| `.glb` (binary glTF) | ✅ Recommended |
| `.gltf` + `.bin` + textures | ✅ Supported |
| `.fbx`, `.obj` | ❌ Convert to glTF first |
