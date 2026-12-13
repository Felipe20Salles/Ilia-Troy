# Vozes dos bonecos da Tróade

Cada fala é um MP3 curto (de 0,5 a 2 segundos), sem silêncio no começo nem no fim.
Nome do arquivo: `<grupo>/<momento>-<número>.mp3`. Exemplo: `hoplita/mover-2.mp3`.
Grave de 1 a 3 versões de cada momento. O jogo sorteia uma delas.

Depois de pôr os arquivos aqui, anote em `vozes.json` quantas versões existem de cada momento:

```json
{ "hoplita/escolher": 3, "hoplita/mover": 2, "aquiles/atacar": 1 }
```

Fala sem arquivo fica em silêncio. Os gatilhos estão em `cooperativo/territorios.js`, função `voz`.

## Momentos

| Momento | Quando toca |
|---|---|
| `escolher` | Você clica no boneco ou no grupo |
| `mover` | Você manda andar para uma terra sua ou livre |
| `atacar` | Você manda atacar um inimigo ou uma terra inimiga |
| `grito` | O boneco entra na luta (grito de guerra, sem palavras ou com uma só) |
| `dor` | O boneco leva um golpe e continua de pé (gemido curto) |
| `morte` | O boneco cai |
| `pronto` | Um aqueu novo chega da fila (só aqueu) |
| `explorar` | Um aqueu sai para explorar (só aqueu) |

## Roteiro (sugestões; fale do seu jeito)

**aqueu**: `escolher` não toca (aqueu não é escolhido)
- pronto: "Pronto, senhor." · "Onde trabalho?" · "Cheguei."
- explorar: "Vou ver o que há lá." · "Já volto!" · "Pelos caminhos do pastor."
- dor: gemido · morte: grito curto

**hoplita**
- escolher: "Sim?" · "Às ordens!" · "Lança pronta."
- mover: "Em marcha!" · "Vamos!" · "Entendido."
- atacar: "Lanças à frente!" · "Por Zeus!" · "Atacar!"
- grito: "Alalá!" (o grito de guerra grego) · "Aaah!"
- dor: "Ugh!" · morte: grito de queda

**agamemnon** (Agamêmnon, Micenas)
- escolher: "O rei dos reis escuta." · "Fale."
- mover: "Micenas, avante!" · "Sigam o seu rei."
- atacar: "Ao portão!" · "Que Troia caia!"
- grito · dor · morte

**menelau** (Esparta)
- escolher: "Por Helena." · "Esparta está aqui."
- mover: "Esparta não recua." · "Em frente."
- atacar: "Por Helena!" · "Páris, apareça!"
- grito · dor · morte

**ajax** (Ájax, Salamina)
- escolher: "Meu escudo está pronto." · "Diga."
- mover: "Salamina, comigo!" · "Eu seguro o flanco."
- atacar: "Que venham!" · "Salamina!"
- grito · dor · morte

**aquiles** (Ftia)
- escolher: "Quem me chama?" · "Fale depressa."
- mover: "Mirmidões, comigo!" · "Vamos."
- atacar: "Heitor, venha!" · "Ninguém fica de pé."
- grito · dor · morte

**odisseu** (Ítaca)
- escolher: "Tenho um plano." · "Escuto."
- mover: "Com calma, Ítaca." · "Por aqui."
- atacar: "Agora!" · "A astúcia primeiro, depois a lança."
- grito · dor · morte

**troiano** (inimigo): só `grito`, `dor` e `morte`, de preferência com outra voz
**heitor** (Troia): `grito` ("Por Troia!" · "Por Ílion!"), `dor`, `morte`
