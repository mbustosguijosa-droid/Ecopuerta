#!/bin/sh
# Deja listos para la web los modelos de puertas.py. Uso: modelos/empaquetar.sh <carpeta>
for m in castellana entrada seguridad lacadas blanca armario vestidor; do
  npx --yes gltfpack@0.24 -i "$1/$m.glb" -o "src/modelos/$m.glb" -kn -ke -km -kv -vpf -vtf -vnf
  python3 -c "from PIL import Image,ImageFilter;import sys;Image.open(sys.argv[1]).convert('L').filter(ImageFilter.GaussianBlur(1)).save(sys.argv[2],quality=78,method=6)" "$1/$m.png" "src/modelos/$m-luz.webp"
done
