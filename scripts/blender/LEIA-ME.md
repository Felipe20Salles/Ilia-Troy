# Modelos 3D animados (Blender + Mixamo)

Scripts que prepararam o Agamemnon e o troiano provisório do mundo contínuo
(`cooperativo/primeira-pessoa.html?mundo=1`). Rodam com o Blender em segundo plano:

    blender -b --factory-startup -P <script>.py -- <argumentos>

Ordem usada:

1. `glb_para_fbx.py modelo.glb saida.fbx`: junta as partes, gira a frente para -Y,
   ajusta a altura para 1,85 m e reduz as texturas.
2. `separar.py saida.fbx prefixo exportar`: separa escudo e espada do corpo (pelas
   partes soltas, com regras de posição feitas para este modelo) e exporta
   `prefixo-corpo.fbx`, `prefixo-escudo.glb` e `prefixo-espada.glb`.
3. No mixamo.com: enviar o `-corpo.fbx`, posicionar os círculos ("Use Symmetry"
   desmarcado) e baixar o personagem e as animações em FBX.
4. `medir_golpe.py pasta nome=arquivo.fbx ...`: velocidade das mãos por quadro,
   para achar o trecho de cada golpe.
5. `montar_glb.py pasta saida.glb previa nome=arquivo.fbx[@inicio-fim] ...`: prende
   as armas nos ossos e junta as animações num GLB só.
6. `troiano.py entrada.glb saida.glb previa.png`: troca o azul por carmim.

Comando usado para o Agamemnon (pasta com os FBX do Mixamo):

    montar_glb.py <pasta> agamemnon.glb previa "parado=Sword And Shield Idle.fbx"
      "correr=Run With Sword.fbx" "golpeA=Sword And Shield Slash.fbx@14-30"
      "golpeB=Sword And Shield Slash.fbx@30-42" "golpeC=Stable Sword Outward Slash.fbx@20-34"
      "empurrao=Sword And Shield Slash.fbx@43-57" "bloqueio=Sword And Shield Block.fbx"

Os nomes das animações (parado, correr, golpeA/B/C, empurrao, bloqueio) são os que
`primeira-pessoa.js` procura.

## Tropa do mapa (territorios.html)

`tropa.py <pasta do modelo> <pasta das animações> <tropa.glb anterior> <saida>` gera `tropa.glb` (guerreiro, heroi e
trabalhador com 22 ossos e 19 animações a 30 quadros/s), `tropa-cor.png` e `tropa-mascara.png`. A pasta das animações tem
`pack` (Sword and Shield Pack do Mixamo, em T-pose) e `trab` (andar, carregar, machado e cavar.fbx). Os FBX ficam fora do
repositório: a licença do Mixamo não permite redistribuí-los. As imagens são convertidas para JPG em
`cooperativo/assets/tropa/`. Copie sempre os três juntos: o mapa de textura muda a cada geração.
