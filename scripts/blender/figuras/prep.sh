# prep.sh nome altura tris pescoco testa : traz o download, simplifica, cozinha a pintura e faz as vistas
S="${FIGURAS:?pasta de trabalho}"; cd $S; D=~/OneDrive/Imagens/Troy/meshy/$1; mkdir -p $D $1
if [ ! -e $D/$1-original.glb ]; then for i in $(seq 15); do f=$(find ~/Downloads -maxdepth 1 -mmin -8 -name "Meshy_AI*.glb" | head -1); [ -n "$f" ] && break; sleep 3; done; [ -n "$f" ] || { echo SEM DOWNLOAD; exit 1; }; echo "$(basename "$f")"; mv "$f" $D/$1-original.glb; fi
ls -la $D | tail -1; B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
"$B" -b --factory-startup -P leve.py -- "$(cygpath -m $D/$1-original.glb)" "$(cygpath -m $S/$1)" $2 $3 2048 $4 $5 > $1.log 2>&1; grep -E "CAIXA|LEVE|FIM|Error" $1.log
"$B" -b --factory-startup -P sai.py -- "$(cygpath -m $S/$1)" 2>&1 | grep ok; python vistas.py $1
