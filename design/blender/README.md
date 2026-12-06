# Esfera de obsidiana (Blender)

Pipeline de la esfera de la portada:

1. **Texturas** (`textures/`): generadas con Codex (image_gen) en escala de grises:
   obsidiana, relieve de roca y piso.
2. **Modelo** (`build_sphere.py`): Blender sin interfaz (módulo `bpy`). Construye las
   placas talladas, aplica las texturas, hornea la luz del núcleo y exporta el GLB.

```bash
uv venv venv --python 3.13 && uv pip install --python ./venv/bin/python bpy
./venv/bin/python build_sphere.py textures out desktop
npx @gltf-transform/cli@4 meshopt out/sphere_desktop.glb ../../public/models/sphere_desktop.glb
```

La textura horneada (`out/plates_baked_desktop.png`) se convierte a WebP en
`public/models/plates_desktop.webp`.
