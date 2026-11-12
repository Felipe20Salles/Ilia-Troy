"""Grava a narração da campanha e escreve voz/index.js.

voz/textos.json traz {chave: texto}; a chave é a mesma que o motor calcula (vkey em motor.js).
voz/config.json escolhe o motor:
  - sem config, ou "motor": "edge": voz neural gratuita (edge-tts);
  - "motor": "chatterbox": a voz do autor clonada no próprio computador, a partir de "referencia"
    (um trecho de ~10 s de amostra/). Roda no ambiente %LOCALAPPDATA%\\troia-voz, que tem o Chatterbox.
voz/gravadas.json lembra com que voz cada fala foi gravada: trocar de voz regrava só o que ficou com a antiga.

Uso:
  python gerar-voz.py            grava o que falta
  python gerar-voz.py --amostra  grava só algumas cenas em amostra/ouvir/, para aprovar antes de gravar tudo
"""
import asyncio, hashlib, json, os, pathlib, subprocess, sys

AQUI = pathlib.Path(__file__).parent
PASTA = AQUI / 'voz'
CONFIG = json.loads((PASTA / 'config.json').read_text(encoding='utf-8')) if (PASTA / 'config.json').exists() else {}
MOTOR = CONFIG.get('motor', 'edge')

# Voz gratuita: um pouco mais lenta e grave, tom de narrador.
EDGE_VOZ, EDGE_RITMO, EDGE_TOM = 'pt-BR-AntonioNeural', '-6%', '-6Hz'
# Falas gravadas pelo autor em gravar.html: nunca são regravadas.
MINHA = 'minha-voz'
# Voz clonada: 0.6/0.5 deixou a fala viva sem ficar grave e lenta (0.5/0.3 ficou).
CHATTER = {'exaggeration': CONFIG.get('exaggeration', 0.6), 'cfg_weight': CONFIG.get('cfg', 0.5), 'temperature': CONFIG.get('temperature', 0.8)}
AMBIENTE = pathlib.Path(os.environ.get('LOCALAPPDATA', '')) / 'troia-voz' / 'Scripts' / 'python.exe'

if MOTOR == 'chatterbox':
    try:
        import chatterbox  # noqa: F401
    except ImportError:  # o Chatterbox mora no ambiente próprio: roda de lá
        sys.exit(subprocess.run([str(AMBIENTE), __file__, *sys.argv[1:]]).returncode)

def assinatura(ref=None):
    if MOTOR != 'chatterbox':
        return f'edge:{EDGE_VOZ}'
    ref = ref or CONFIG['referencia']
    marca = hashlib.sha1((AQUI / ref).read_bytes()).hexdigest()[:8]
    return f"chatterbox:{marca}:{CHATTER['exaggeration']}:{CHATTER['cfg_weight']}"

_modelo, _ref = None, None
def clonada(texto, alvo, ref=None):
    """Gera a fala com a voz clonada e salva em mp3, com o volume parelho entre as falas."""
    global _modelo, _ref
    import torch, imageio_ffmpeg
    from huggingface_hub import hf_hub_download, snapshot_download
    from safetensors.torch import load_file
    from chatterbox import mtl_tts as M
    if _modelo is None:
        # Modelo de português do Brasil da Resemble: T3 e S3Gen próprios, sobre a base multilíngue.
        base = pathlib.Path(snapshot_download('ResembleAI/chatterbox', allow_patterns=['ve.pt', 'grapheme_mtl_merged_expanded_v1.json']))
        ptbr = lambda f: hf_hub_download('ResembleAI/Chatterbox-Multilingual-pt-br', f)
        ve = M.VoiceEncoder(); ve.load_state_dict(torch.load(base / 've.pt', map_location='cpu', weights_only=True)); ve.eval()
        t3 = M.T3(M.T3Config.multilingual()); estado = load_file(ptbr('t3_pt_br.safetensors'))
        t3.load_state_dict(estado['model'][0] if 'model' in estado else estado); t3.eval()
        s3 = M.S3Gen(); s3.load_state_dict(torch.load(ptbr('s3gen_v3.pt'), map_location='cpu', weights_only=True), strict=False); s3.eval()
        _modelo = M.ChatterboxMultilingualTTS(t3, s3, ve, M.MTLTokenizer(str(base / 'grapheme_mtl_merged_expanded_v1.json')), 'cpu')
    ref = ref or CONFIG['referencia']
    if _ref != ref:
        _modelo.prepare_conditionals(str(AQUI / ref), exaggeration=CHATTER['exaggeration']); _ref = ref
    onda = _modelo.generate(texto, language_id='pt', **CHATTER).squeeze(0).numpy()
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', '-y', '-f', 'f32le', '-ar', str(_modelo.sr), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-18:TP=-1.5', '-ar', '44100', '-b:a', '128k', str(alvo)], input=onda.astype('float32').tobytes(), check=True)

async def gravar_uma(texto, alvo, ref=None):
    if MOTOR == 'chatterbox':
        await asyncio.to_thread(clonada, texto, alvo, ref)
    else:
        import edge_tts
        await edge_tts.Communicate(texto, EDGE_VOZ, rate=EDGE_RITMO, pitch=EDGE_TOM).save(str(alvo))

async def gravar(chave, texto, limite, feitas, sig, registro):
    alvo = PASTA / f'{chave}.mp3'
    if feitas.get(chave) in (sig, MINHA) and alvo.exists() and alvo.stat().st_size > 0:
        return
    async with limite:
        for tentativa in range(3):
            try:
                await gravar_uma(texto, alvo)
                feitas[chave] = sig
                registro.write_text(json.dumps(feitas, indent=0), encoding='utf-8')  # dá para parar e retomar
                print('gravada', chave, flush=True)
                return
            except Exception as erro:
                print('erro', chave, erro, flush=True)
            await asyncio.sleep(3)

def textos():
    return json.loads((PASTA / 'textos.json').read_text(encoding='utf-8'))

async def amostra():
    # Cenas de climas diferentes: calma, tensão, diálogo e fim.
    cenas = ['Depois de dez dias de mar', 'O vigia acendeu um sinal', 'Heitor para e se volta', 'Os sinos tocam', 'O exército grego entra']
    todos = list(textos().values()) + ['Heitor para e se volta. "Não fujo mais, filho de Peleu. Um de nós cai hoje."']
    escolhidas = [next(t for t in todos if t.startswith(c)) for c in cenas if any(t.startswith(c) for t in todos)]
    saida = AQUI / 'amostra' / 'ouvir'
    saida.mkdir(parents=True, exist_ok=True)
    refs = sorted(p.relative_to(AQUI).as_posix() for p in (AQUI / 'amostra').glob('referencia*.wav')) if MOTOR == 'chatterbox' else [None]
    for ref in refs:
        for i, t in enumerate(escolhidas, 1):
            nome = f"{i}-{pathlib.Path(ref).stem.replace('referencia-', '') if ref else 'edge'}.mp3"
            await gravar_uma(t, saida / nome, ref)
            print('gravada', nome, flush=True)
    print('Ouça os arquivos em', saida)

async def main():
    if '--amostra' in sys.argv:
        return await amostra()
    lista, sig = textos(), assinatura()
    registro = PASTA / 'gravadas.json'
    feitas = json.loads(registro.read_text(encoding='utf-8')) if registro.exists() else {}
    if not feitas:  # gravações antigas, de antes do registro, eram todas do Antonio
        feitas = {p.stem: f'edge:{EDGE_VOZ}' for p in PASTA.glob('*.mp3')}
    limite = asyncio.Semaphore(1 if MOTOR == 'chatterbox' else 6)
    await asyncio.gather(*(gravar(k, t, limite, feitas, sig, registro) for k, t in lista.items()))
    registro.write_text(json.dumps(feitas, indent=0), encoding='utf-8')
    prontos = sorted(k for k in lista if (PASTA / f'{k}.mp3').exists())
    (PASTA / 'index.js').write_text('window.VOZ=' + json.dumps({k: 1 for k in prontos}) + ';\n', encoding='utf-8')
    novas = sum(1 for k in lista if feitas.get(k) == sig)
    minhas = sum(1 for k in lista if feitas.get(k) == MINHA)
    print(f'{novas} de {len(lista)} falas com {sig}, {minhas} com a sua voz; {len(prontos)} tocam no jogo')

asyncio.run(main())
