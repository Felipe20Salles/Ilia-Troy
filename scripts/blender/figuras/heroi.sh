# heroi.sh nome escudo [verniz]
S="${FIGURAS:?pasta de trabalho}"; R="${REPO:?raiz do projeto}"; cd $S; cp $R/scripts/blender/figuras/$1/juntas.json $1/; python prepara.py $1 $3
"/c/Program Files/Blender Foundation/Blender 5.3/5.3/python/bin/python.exe" osso.py $1 $R/cooperativo/assets/tropa/tropa.glb $R/cooperativo/assets/figuras/$1.glb | grep -vE "repouso"; python dados.py $R $1 $1 $2
