# Revery 3D Models Directory (Blender / Mixamo GLB/glTF Pipeline)

Place exported `.glb` / `.gltf` assets here when replacing or extending the procedural Three.js/R3F rigs:

```text
public/models/
  avatars/
    female_base.glb
    male_base.glb
    outfits/
      eco_hoodie.glb
      campus_blazer.glb
  ecosystem/
    tree_neem.glb
    tree_banyan.glb
    pond_koi.glb
```

Export guidelines:
1. Model outfits in Blender using team reference sketches/photos with PBR `Principled BSDF` materials.
2. Rig characters with Mixamo auto-rigger and export animations (`Idle`, `Walking`, `Waving`, `Celebrating`) embedded in `.glb` (glTF 2.0 binary, Y-up, meters scale).
3. By default, Revery renders articulated Three.js + React Three Fiber procedural meshes so the 3D Avatar Studio and Virtual Island run immediately with zero missing-asset errors.
