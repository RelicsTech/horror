"""Denise's fair photo: her in-game model cut out of a flat background and set in front of an out-of-focus midway.   photo.py CUTOUT.jpg"""
import sys, numpy as np, cv2
im = cv2.imread(sys.argv[1]).astype(np.float32) / 255; h, w = im.shape[:2]; r = np.random.default_rng(6)
b, g, rd = im[..., 0], im[..., 1], im[..., 2]; key = cv2.GaussianBlur((((b - np.maximum(g, rd)) < .22)).astype(np.float32), (0, 0), 1.3); key = np.clip((key - .45) / .5, 0, 1)[..., None]
bg = np.zeros_like(im); y = np.linspace(0, 1, h)[:, None]; bg[:] = (np.array([.62, .50, .40]) * (1 - y) + np.array([.18, .26, .34]) * y)[:, None, :]
for i in range(16): x = int(i * w / 15); cv2.fillPoly(bg, [np.array([(x - 30, 330), (x + 30, 330), (x + 55, 560), (x - 55, 560)])], [(.75, .78, .82), (.18, .16, .58)][i % 2])
cv2.rectangle(bg, (0, 560), (w, h), (.16, .28, .30), -1)
for _ in range(26): cv2.circle(bg, (int(r.uniform(0, w)), int(r.uniform(60, 300))), int(r.uniform(9, 20)), [float(v) for v in np.array([.45, .8, 1.0]) * r.uniform(.8, 1.3)], -1)
for _ in range(10): x = int(r.uniform(0, w)); c = r.uniform(.15, .6, 3); cv2.ellipse(bg, (x, 620), (26, 95), 0, 0, 360, [float(v) for v in c], -1); cv2.circle(bg, (x, 500), 20, (.42, .52, .7), -1)
bg = cv2.GaussianBlur(bg, (0, 0), 13); o = bg * (1 - key) + im * key * np.array([.92, 1.0, 1.08]); l = o.mean(-1, keepdims=True); o = l + (o - l) * .86; o = .07 + o * .90; o[..., 0] *= .90; o[..., 2] *= 1.03
o += r.normal(0, .02, o.shape[:2])[..., None]; o = np.clip(o, 0, 1); o = o[60:860, 120:780]; cv2.imwrite('public/img/denise.webp', cv2.resize(o * 255, (396, 480), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 82]); cv2.imwrite('.cache/print/photo_fair.png', cv2.resize(o * 255, (396, 548)[:1] + (548,), interpolation=cv2.INTER_AREA)); cv2.imwrite(sys.argv[1] + '.out.jpg', o * 255)
