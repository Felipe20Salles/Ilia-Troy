S="${FIGURAS:?pasta de trabalho}"; R="${REPO:?raiz do projeto}"; cd $S
for d in guerreiro guerreiro-leve; do cp $R/scripts/blender/figuras/guerreiro/juntas.json $d/; "/c/Program Files/Blender Foundation/Blender 5.3/5.3/python/bin/python.exe" osso.py $d $R/cooperativo/assets/tropa/tropa.glb $R/cooperativo/assets/figuras/$d.glb | grep -E "dedos|cabeca|salvo|Error"; done
python dados.py $R guerreiro guerreiro,guerreiro-leve soldado-mic,soldado-esp,soldado-sal,soldado-fti,soldado-ita,soldado-t; python dados.py $R aquiles aquiles fti
