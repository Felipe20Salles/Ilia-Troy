S="${FIGURAS:?pasta de trabalho}"; R="${REPO:?raiz do projeto}"; cd $S
for d in trabalhador trabalhador-leve; do cp $R/scripts/blender/figuras/trabalhador/juntas.json $d/; python prepara.py $d verniz; "/c/Program Files/Blender Foundation/Blender 5.3/5.3/python/bin/python.exe" osso.py $d $R/cooperativo/assets/tropa/tropa.glb $R/cooperativo/assets/figuras/$d.glb | grep -E "dedos|cabeca|respingos|salvo|Error"; done
python dados.py $R trabalhador trabalhador,trabalhador-leve soldado-mic
