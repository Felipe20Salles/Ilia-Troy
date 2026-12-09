"""Prepara a arte da luta em primeira pessoa a partir das pinturas originais.

Separa as poses de cada folha, limpa a transparência e grava:
  - cooperativo/assets/digital/primeira-pessoa/*.webp  (mãos e escudo, usados direto na página)
  - cooperativo/assets/digital/primeira-pessoa-art.js  (o que vira textura 3D; em file:// precisa ir embutido)
Rodar de novo sempre que uma pintura mudar:  python scripts/arte-primeira-pessoa.py
"""
import base64, io, json, os
from PIL import Image, ImageChops, ImageFilter

TROY = 'C:/Users/costa/OneDrive/Imagens/Troy/'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIGITAL = os.path.join(ROOT, 'cooperativo', 'assets', 'digital')
PASTA = os.path.join(DIGITAL, 'primeira-pessoa')
os.makedirs(PASTA, exist_ok=True)

ALTURA_HOMEM_M = 1.85   # altura do batedor, da sola ao topo do capuz
ALTURA_HOMEM_PX = 672   # o mesmo batedor medido na folha (pose parada, sem a lança)


def abrir(rel):
    return Image.open(TROY + rel).convert('RGBA')


def limpar(im, lo=128, hi=250):
    """As folhas têm névoa e sobras coloridas em alfa baixo; só o corpo da figura fica."""
    r, g, b, a = im.split()
    a = a.point(lambda v: 0 if v <= lo else 255 if v >= hi else round((v - lo) * 255 / (hi - lo)))
    return Image.merge('RGBA', (r, g, b, a))



def pecas(im, n, caixas=False):
    """Separa as n maiores manchas da folha, mesmo quando os galhos de uma entram na coluna da outra.
    Marca as manchas numa cópia reduzida; pedaços soltos pequenos vão para a mancha grande mais próxima."""
    K = 4
    w, h = im.width // K, im.height // K
    a = im.getchannel('A').resize((w, h), Image.BOX).load()
    lab = [[-1] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if a[x, y] > 40 and lab[y][x] < 0:
                c = len(comps); pilha = [(x, y)]; lab[y][x] = c; pts = []
                while pilha:
                    px, py = pilha.pop(); pts.append((px, py))
                    for qx, qy in ((px+1, py), (px-1, py), (px, py+1), (px, py-1)):
                        if 0 <= qx < w and 0 <= qy < h and lab[qy][qx] < 0 and a[qx, qy] > 40:
                            lab[qy][qx] = c; pilha.append((qx, qy))
                comps.append(pts)
    ordem = sorted(range(len(comps)), key=lambda i: -len(comps[i]))
    grandes = ordem[:n]
    centro = {i: sum(p[0] for p in comps[i]) / len(comps[i]) for i in range(len(comps))}
    dono = {}
    for i in range(len(comps)):
        dono[i] = i if i in grandes else min(grandes, key=lambda g: abs(centro[g] - centro[i]))
    saida = []
    for g in sorted(grandes, key=lambda i: centro[i]):
        m = Image.new('L', (w, h), 0); mp = m.load()
        for i in range(len(comps)):
            if dono[i] == g:
                for px, py in comps[i]:
                    mp[px, py] = 255
        m = m.resize(im.size, Image.NEAREST).filter(ImageFilter.MaxFilter(9))
        fig = im.copy(); fig.putalpha(ImageChops.multiply(im.getchannel('A'), m))
        caixa = fig.getbbox()
        saida.append((fig.crop(caixa), caixa) if caixas else fig.crop(caixa))
    return saida

def colunas_vazias(im):
    """Faixas horizontais ocupadas de uma folha, para separar as figuras sem medir na mão."""
    a = im.getchannel('A')
    W, H = im.size
    px = a.load()
    cheia = [sum(1 for y in range(0, H, 2) if px[x, y] > 0) >= 2 for x in range(W)]
    faixas, ini = [], None
    for x, c in enumerate(cheia + [False]):
        if c and ini is None:
            ini = x
        if not c and ini is not None:
            if x - ini > 40:
                faixas.append((ini, x))
            ini = None
    return faixas


def webp_bytes(im, q=86):
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=q, method=6, alpha_quality=95)
    return buf.getvalue()


def data_url(im, q=86):
    return 'data:image/webp;base64,' + base64.b64encode(webp_bytes(im, q)).decode()


art, meta = {}, {}

# ---- Batedor: mesmas proporções em todas as poses, centradas no corpo ----
# Folhas ampliadas 2x no Upscayl; as medidas abaixo são da folha original e vão multiplicadas por K.
K = 2
folha = limpar(abrir('Batedor Variações/Batedor Movimentos_upscayl_2x_upscayl-standard-4x.png'))
NOMES = ['batedor-parado', 'batedor-preparando', 'batedor-ataque', 'batedor-atordoado', 'batedor-caindo']
# Centro do corpo em cada pose (meio entre os pés/tronco, na folha).
CENTROS = [205, 590, 965, 1358, 1765]
for nome, (fig, caixa), c0 in zip(NOMES, pecas(folha, 5, True), CENTROS):
    cx = c0 * K
    meia = max(cx - caixa[0], caixa[2] - cx)
    tela = Image.new('RGBA', (2 * meia, fig.height), (0, 0, 0, 0))
    tela.paste(fig, (meia - (cx - caixa[0]), 0))
    meta[nome] = {'h': round(tela.height * ALTURA_HOMEM_M / (ALTURA_HOMEM_PX * K), 3), 'aspect': round(tela.width / tela.height, 4)}
    if nome == 'batedor-parado':
        # Pontos da folha usados para o passo (perna que encolhe) e o piscar, em uv da textura (v de baixo para cima).
        u = lambda sx: round((sx * K - (cx - meia)) / tela.width, 4)
        v = lambda sy: round(1 - (sy * K - caixa[1]) / tela.height, 4)
        meta[nome]['anda'] = {'meio': u(205), 'quadril': v(470),
                              'olho': [u(189), u(229), v(133), v(124)], 'pele': v(121)}
    if tela.height > 1100:
        tela = tela.resize((round(tela.width * 1100 / tela.height), 1100), Image.LANCZOS)
    art[nome] = data_url(tela)

# ---- Soldado grego: cinco poses e o giro em cinco ângulos (o lado esquerdo sai espelhado no jogo) ----
# Escala pela distância do olho à sola (olho de um homem de 1,78 m fica a ~1,66 m), medida em cada folha.
OLHO_M = 1.66
ALTURA_MAX = 1100


def figura(fig, caixa, cx, px_m):
    """Centra a figura no corpo, para a troca de pose não pular de lado."""
    meia = max(cx - caixa[0], caixa[2] - cx)
    tela = Image.new('RGBA', (2 * meia, fig.height), (0, 0, 0, 0))
    tela.paste(fig, (meia - (cx - caixa[0]), 0))
    medida = {'h': round(tela.height / px_m, 3), 'aspect': round(tela.width / tela.height, 4)}
    if tela.height > ALTURA_MAX:  # folhas ampliadas (Upscayl): o jogo não precisa de mais que isto
        tela = tela.resize((round(tela.width * ALTURA_MAX / tela.height), ALTURA_MAX), Image.LANCZOS)
    return tela, medida


folha = limpar(abrir('Grego Variações/Grego Movimentos 1.png'))
# Grego micênico (elmo de presas de javali), folhas ampliadas 2x.
PX_M = (1504 - 316) / OLHO_M
for nome, (fig, caixa), cx in zip(['grego-parado', 'grego-preparando', 'grego-ataque', 'grego-atordoado', 'grego-caindo'],
                                  pecas(folha, 5, True), [430, 1150, 1900, 2650, 3420]):
    tela, meta[nome] = figura(fig, caixa, cx, PX_M)
    art[nome] = data_url(tela)
    if nome == 'grego-parado':
        L, A = meta[nome]['aspect'] * fig.height, fig.height  # medidas na folha, antes de reduzir
        x0 = cx - L / 2
        u = lambda sx: round((sx - x0) / L, 4)
        v = lambda sy: round(1 - (sy - caixa[1]) / A, 4)
        meta[nome]['anda'] = {'meio': u(436), 'quadril': v(1010), 'olho': [u(385), u(490), v(335), v(300)], 'pele': v(290)}
giro = limpar(abrir('Grego Variações/Grego Movimentos 2.png'))
PX_M = (1410 - 256) / OLHO_M
for i, ((fig, caixa), cx) in enumerate(zip(pecas(giro, 5, True), [560, 1400, 2120, 2910, 3755])):
    tela, meta['grego-giro-%d' % i] = figura(fig, caixa, cx, PX_M)
    art['grego-giro-%d' % i] = data_url(tela)
giro = limpar(abrir('Batedor Variações/Batedor Movimentos 2_upscayl_2x_upscayl-standard-4x.png'))
PX_M = (692 - 118) * K / OLHO_M
for i, ((fig, caixa), cx) in enumerate(zip(pecas(giro, 5, True), [c * K for c in (262, 690, 1060, 1450, 1870)])):
    tela, meta['batedor-giro-%d' % i] = figura(fig, caixa, cx, PX_M)
    art['batedor-giro-%d' % i] = data_url(tela)

# ---- Mãos: quatro quadros da folha 2x2, cortando a linha entre eles ----
maos = limpar(abrir('Ajax Variações/Ajax mãos.png'), lo=120, hi=245)
L = 622
for nome, (x, y) in {'mao-guarda': (0, 0), 'mao-direita': (632, 0), 'mao-alto': (0, 632), 'mao-baixo': (632, 632)}.items():
    maos.crop((x, y, x + L, y + L)).save(os.path.join(PASTA, nome + '.webp'), 'WEBP', quality=90, method=6, alpha_quality=95)

# ---- Escudo: o quadro maior, que já vem cortado na esquerda e embaixo ----
escudo = limpar(abrir('Ajax Variações/Ajax escudo.png')).crop((1110, 0, 2172, 724))
escudo = escudo.crop((0, 0, escudo.getbbox()[2], 724))
escudo.save(os.path.join(PASTA, 'escudo.webp'), 'WEBP', quality=90, method=6, alpha_quality=95)
meta['escudo'] = {'w': escudo.width, 'h': escudo.height}

# ---- Céu: emenda as pontas para dar a volta sem linha ----
ceu = abrir('Ambientação/Planicie.png').convert('RGB')
W, H = ceu.size
N = 140
gradiente = Image.linear_gradient('L').rotate(-90, expand=True).resize((N, H))
esq = ceu.crop((0, 0, N, H))
dir_ = ceu.crop((W - N, 0, W, H))
ceu = ceu.crop((0, 0, W - N, H))
ceu.paste(Image.composite(dir_, esq, gradiente), (0, 0))
# Duas camadas: o céu anda devagar com o vento, as colinas ficam paradas na frente dele.
Y_COL = 500
cp = ceu.load()
W, H = ceu.size


def lum(x, y):
    r, g, b = cp[x, y]
    return .3 * r + .59 * g + .11 * b


# Sobe da base da pintura até achar céu claro de verdade (5 linhas seguidas); daí para cima é céu.
crista = []
for x in range(W):
    achou = Y_COL
    for y in range(H - 6, Y_COL, -1):
        if all(lum(x, y - k) >= 168 for k in range(5)):
            achou = y + 1
            break
    crista.append(min(achou, 584))  # abaixo daqui é brilho do horizonte e colinas distantes: fica parado
crista = [sorted(crista[max(0, x - 4):x + 5])[len(crista[max(0, x - 4):x + 5]) // 2] for x in range(W)]
# Suaviza a crista para não sobrar serrilhado de um pixel.
crista = [round(sum(crista[max(0, x - 2):x + 3]) / len(crista[max(0, x - 2):x + 3])) for x in range(W)]
so_ceu = ceu.copy()
sp = so_ceu.load()
for x in range(W):
    fonte = sp[x, max(0, crista[x] - 4)]
    for y in range(max(0, crista[x] - 3), H):
        sp[x, y] = fonte
colinas = ceu.crop((0, Y_COL, W, H)).convert('RGBA')
ma = Image.new('L', colinas.size, 0)
mp = ma.load()
for x in range(W):
    for y in range(colinas.height):
        d = y + Y_COL - crista[x]
        mp[x, y] = 0 if d < -1 else 255 if d > 2 else round((d + 1) * 85)
colinas.putalpha(ma)
art['ceu'] = data_url(so_ceu, 84)
art['colinas'] = data_url(colinas, 86)
meta['ceu'] = {'w': W, 'h': H}
meta['colinas'] = {'y0': Y_COL, 'h': colinas.height}

# ---- Troia: tira o céu da pintura, seguindo o contorno de muralhas e torres ----
vista = abrir('Ambientação/Vista cidade.png').convert('RGB')
X0, X1, Y0, Y1 = 400, 2010, 270, 480
cid = vista.crop((X0, Y0, X1, Y1))
cw, ch = cid.size
p = cid.load()


# Teto seguro acima de muralhas e torres (x, y na pintura): daí para cima é sempre céu.
TETO = [(400, 425), (640, 400), (670, 372), (855, 345), (1020, 330), (1210, 330), (1265, 295), (1435, 287), (1500, 320), (1660, 338), (1760, 365), (1800, 390), (2010, 440)]


def teto(x):
    x += X0
    for (a, ya), (b, yb) in zip(TETO, TETO[1:]):
        if a <= x <= b:
            return int(ya + (yb - ya) * (x - a) / (b - a)) - Y0
    return ch - 1


def ceu_em(x, y0):
    """Cor do céu logo acima do teto, nesta coluna."""
    pts = [p[max(0, min(cw - 1, x + d)), max(0, y0 - k)] for d in (-3, 0, 3) for k in (1, 3, 5)]
    return tuple(sum(c[i] for c in pts) / len(pts) for i in range(3))


def difere(x, y, ref):
    return sum(abs(p[x, y][i] - ref[i]) for i in range(3)) > 42


topo = []
for x in range(cw):
    y0 = teto(x)
    ref = ceu_em(x, y0)
    achou = ch
    for y in range(y0, ch - 3):
        if difere(x, y, ref) and difere(x, y + 1, ref) and difere(x, y + 2, ref):
            achou = y
            break
    topo.append(achou)
mascara = Image.new('L', (cw, ch), 0)
m = mascara.load()
for x in range(cw):
    px_ = x + X0
    for y in range(topo[x], ch):
        base = max(0, min(1, (ch - 26 - y) / 52))         # some na névoa da planície
        py_ = y + Y0
        # Fora das muralhas só fica o morro, para não levar junto um pedaço das colinas do fundo.
        lado = 1.0
        if px_ < 672:
            lado = max(0, min(1, (py_ - (425 + (672 - px_) * .08)) / 20)) * min(1, (px_ - X0) / 250)
        elif px_ > 1775:
            lado = max(0, min(1, (py_ - (405 + (px_ - 1775) * .26)) / 20)) * min(1, (X1 - px_) / 230)
        m[x, y] = round(255 * base * lado)
mascara = mascara.filter(ImageFilter.GaussianBlur(.8))
cid.putalpha(mascara)
art['cidade'] = data_url(cid, 88)
meta['cidade'] = {'w': cw, 'h': ch}

# ---- Chão: já vem repetível ----
art['chao'] = data_url(abrir('Ambientação/Vista de cima.png').convert('RGB').resize((1024, 1024), Image.LANCZOS), 80)

# ---- Pedras e destroços ----
# Árvores, arbustos e tendas: reduzidas a no máximo 560 px de altura, porque aparecem longe e em quantidade.
for arquivo, nomes in (('Ambientação/Pedras.png', ['pedra-1', 'pedra-2', 'pedra-3']), ('Ambientação/Carroagem.png', ['destrocos-1', 'destrocos-2']),
                       ('Ambientação/Arvores grandes.png', ['arvore-pinheiro', 'arvore-oliveira', 'arvore-cipreste']),
                       ('Ambientação/Arbustros.png', ['arbusto-1', 'arbusto-2', 'arbusto-3', 'capim-1', 'capim-2', 'capim-3']),
                       ('Ambientação/Tendas.png', ['tenda-1', 'tenda-2', 'tenda-grande', 'fogueira'])):
    fl = limpar(abrir(arquivo))
    figs = pecas(fl, len(nomes))
    assert len(figs) == len(nomes), arquivo
    for nome, fig in zip(nomes, figs):
        if fig.height > 560 and not nome.startswith(('pedra', 'destrocos')):
            fig = fig.resize((round(fig.width * 560 / fig.height), 560), Image.LANCZOS)
        art[nome] = data_url(fig, 84)
        meta[nome] = {'aspect': round(fig.width / fig.height, 4)}

# ---- Sons que precisam vir de uma direção: vão embutidos, porque em file:// o navegador não deixa processar o arquivo ----
SFX = os.path.join(ROOT, 'assets', 'audio', 'sfx')
sons = {}
for n in ['espada', 'lanca', 'escudo', 'tropa-cai', 'troianos', 'tambores-longe', 'batimento', 'flecha']:
    with open(os.path.join(SFX, n + '.mp3'), 'rb') as f:
        sons[n] = 'data:audio/mpeg;base64,' + base64.b64encode(f.read()).decode()
with open(os.path.join(DIGITAL, 'primeira-pessoa-sons.js'), 'w', encoding='utf8') as f:
    f.write('window.FP_SFX=' + json.dumps(sons) + ';\n')

# ---- Navios (cada folha traz o navio grande e uma cópia pequena: fica o grande) e muralhas de Troia ----
for arquivo, nome in (('Ambientação/Navios.png', 'navio-1'), ('Ambientação/Navios 3.png', 'navio-2'), ('Ambientação/Navios 2.png', 'navio-3')):
    fig = max(pecas(limpar(abrir(arquivo)), 2), key=lambda im: im.width * im.height)
    if fig.height > 520:
        fig = fig.resize((round(fig.width * 520 / fig.height), 520), Image.LANCZOS)
    art[nome] = data_url(fig, 84)
    meta[nome] = {'aspect': round(fig.width / fig.height, 4)}
for nome, fig in zip(['muralha', 'torre', 'portao'], pecas(limpar(abrir('Ambientação/muralhas.png')), 3)):
    art[nome] = data_url(fig, 86)
    meta[nome] = {'aspect': round(fig.width / fig.height, 4)}

with open(os.path.join(DIGITAL, 'primeira-pessoa-art.js'), 'w', encoding='utf8') as f:
    f.write('window.FP_ART=' + json.dumps(art) + ';\nwindow.FP_META=' + json.dumps(meta) + ';\n')
print(json.dumps(meta))
print('total KB', sum(len(v) for v in art.values()) // 1024)
