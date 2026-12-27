"""Desenha os ícones do app (régua de balança com ponteiro) sem dependências."""
import struct, zlib, pathlib
OUT = pathlib.Path(__file__).parent.parent / "app" / "icons"
Y, K, R = (252, 82, 0), (255, 255, 255), (255, 255, 255)

def color(x, y, s):
    """Cor no ponto (x, y) de um quadro 0..1, com o desenho reduzido por s em torno do centro."""
    x, y = (x - .5) / s + .5, (y - .5) / s + .5
    # ponteiro: triângulo apontando para baixo
    if .17 <= y <= .47 and abs(x - .5) <= (.47 - y) * .56:
        return R
    # marcas da régua, saindo da borda de baixo
    for i in range(-4, 5):
        w = .021 if i % 2 else .03
        top = .54 if i == 0 else (.64 if i % 2 == 0 else .74)
        if abs(x - (.5 + i * .115)) <= w and y >= top:
            return K
    return Y

def png(name, n, s=1.0, ss=4):
    rows = bytearray()
    for j in range(n):
        rows.append(0)
        for i in range(n):
            acc = [0, 0, 0]
            for a in range(ss):
                for b in range(ss):
                    c = color((i + (a + .5) / ss) / n, (j + (b + .5) / ss) / n, s)
                    for k in range(3): acc[k] += c[k]
            rows += bytes(v // (ss * ss) for v in acc)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    (OUT / name).write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b""))

png("icon-180.png", 180); png("icon-192.png", 192)
png("icon-512.png", 512, ss=3); png("maskable-512.png", 512, .8, ss=3)
