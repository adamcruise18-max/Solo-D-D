"""Makes game/sounds/*.ogg (design/sound.md). Needs numpy and ffmpeg (with libvorbis).

    python tools/sound/make_sounds.py loops            rain, wind and room tone, computed here
    python tools/sound/make_sounds.py recordings DIR   steps and doors from Kenney's CC0 packs

DIR is public/sounds of the npm package game-sound-effects 0.2.6 (mirror of kenney.nl packs):
    curl -O https://registry.npmjs.org/game-sound-effects/-/game-sound-effects-0.2.6.tgz

Each loop is a sum of parts that repeat exactly after its length, so the end joins the start."""
import os
import subprocess
import sys

import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game', 'sounds')
RATE = 44100


# ---------- parts that repeat after n samples ----------
def noise(rng, n, shape):
    """Noise with the spectrum shape(f in Hz) -> gain. RMS 1."""
    f = np.fft.rfftfreq(n, 1 / RATE)
    spec = shape(np.maximum(f, 1.0)) * np.exp(2j * np.pi * rng.random(len(f)))
    spec[0] = 0
    x = np.fft.irfft(spec, n)
    return x / np.sqrt((x ** 2).mean())


def band(lo, hi, tilt=0.0, soft=2):
    """Spectrum shape: flat from lo to hi, soft edges, times f ** tilt."""
    return lambda f: (f / 1000) ** tilt / np.sqrt((1 + (lo / f) ** (2 * soft)) * (1 + (f / hi) ** (2 * soft)))


def slow(rng, n, fastest):
    """A smooth curve 0..1 with changes up to `fastest` Hz."""
    k = max(2, int(fastest * n / RATE))
    t = np.arange(n) / n * 2 * np.pi
    x = sum(rng.normal() / np.sqrt(i) * np.sin(i * t + rng.uniform(0, 2 * np.pi)) for i in range(1, k + 1))
    return (x - x.min()) / (x.max() - x.min())


def drops(rng, n, per_s, f_lo, f_hi, ms, loud):
    """Single drops: short tones that fall in loudness. A few are loud, most are soft."""
    out = np.zeros(n)
    for _ in range(int(per_s * n / RATE)):
        f, tau = np.exp(rng.uniform(np.log(f_lo), np.log(f_hi))), rng.uniform(.4, 1.6) * ms / 1000
        m = int(tau * 6 * RATE)
        t = np.arange(m) / RATE
        d = np.sin(2 * np.pi * f * t * (1 + rng.uniform(-.1, .25) * t / tau / 6)) * np.exp(-t / tau) * np.minimum(1, t / .0004)
        d *= loud * min(rng.pareto(3.0), 2.5)
        i = rng.integers(n)
        np.add.at(out, (i + np.arange(m)) % n, d)
    return out


# ---------- the loops ----------
def rain(rng, n):
    return .05 * noise(rng, n, band(900, 9000, -.6)) * (.8 + .3 * slow(rng, n, .5)) + \
        drops(rng, n, 170, 1500, 7000, 3, .07) + drops(rng, n, 25, 500, 1500, 8, .06)


def rain_heavy(rng, n):
    return .13 * noise(rng, n, band(350, 8000, -.7)) * (.8 + .3 * slow(rng, n, .6)) + \
        .035 * noise(rng, n, band(80, 300, -.5)) + drops(rng, n, 420, 1200, 6000, 3, .08)


def rain_roof(rng, n):
    return .045 * noise(rng, n, band(120, 700, -.8)) * (.75 + .35 * slow(rng, n, .5)) + \
        drops(rng, n, 80, 180, 650, 9, .05) + .006 * noise(rng, n, band(900, 3000, -1))


def _wind(rng, n, bands, gust, loud):
    """Bands of noise. In a gust the high bands get loud last, so the wind also sounds higher."""
    g = slow(rng, n, gust)
    x = np.zeros(n)
    for i, (lo, hi, k) in enumerate(bands):
        x += k * noise(rng, n, band(lo, hi, -.5)) * (.15 + g) ** (1 + .7 * i) * (.8 + .4 * slow(rng, n, .8))
    return loud * x


def wind(rng, n):
    return _wind(rng, n, ((60, 220, 1.0), (200, 480, .6), (450, 1100, .30), (1500, 4500, .07)), .22, .10)


def wind_strong(rng, n):
    x = _wind(rng, n, ((50, 250, 1.0), (220, 600, .8), (500, 1400, .5), (1500, 5000, .16)), .40, .16)
    for f in (430, 610, 870):               # the howl at wires and corners
        x += .035 * noise(rng, n, band(f * .97, f * 1.03, 0, 6)) * slow(rng, n, .35) ** 3
    return x


def wind_in(rng, n):
    return _wind(rng, n, ((45, 160, 1.0), (150, 330, .35)), .25, .10)


def room(rng, n):
    return .030 * noise(rng, n, band(40, 130, -1)) + .004 * noise(rng, n, band(200, 900, -1))


LOOPS = {'rain': (rain, 12), 'rain_heavy': (rain_heavy, 12), 'rain_roof': (rain_roof, 12), 'wind': (wind, 32),
         'wind_strong': (wind_strong, 28), 'wind_in': (wind_in, 24), 'room': (room, 16)}


# ---------- files ----------
def write(name, x):
    """x: (samples, channels), -1..1 -> game/sounds/<name>.ogg"""
    x = np.asarray(x, np.float32)
    if np.abs(x).max() > .98:
        x = x * .98 / np.abs(x).max()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', str(x.shape[1]), '-i', '-',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
                    '-c:a', 'libvorbis', '-q:a', '3', os.path.join(OUT, name + '.ogg')], input=x.tobytes(), check=True)
    print('%-18s %5.2f s  rms %.1f dB  peak %.2f' % (name, len(x) / RATE, 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9), np.abs(x).max()))


def read(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-'],
                         stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def level(x, rms_db):
    """Same loudness for all variations: RMS of the loudest 50 ms."""
    w = int(.05 * RATE)
    p = np.convolve(x ** 2, np.ones(w) / w, 'same').max()
    x = x * 10 ** (rms_db / 20) / np.sqrt(p)
    x[-200:] *= np.linspace(1, 0, 200)
    return x[:, None]


def loops():
    for i, (name, (make, seconds)) in enumerate(LOOPS.items()):
        n = seconds * RATE
        # two different sides: the sound is wide, not a point in the head
        mid, a, b = (make(np.random.default_rng([i, k]), n) for k in range(3))
        write(name, np.stack([.75 * mid + .65 * a, .75 * mid + .65 * b], 1))


def recordings(src):
    def imp(n): return read(os.path.join(src, 'impact-sounds', n + '.mp3'))
    def rpg(n): return read(os.path.join(src, 'rpg-audio', n + '.mp3'))
    for s in ('concrete', 'grass', 'wood', 'carpet', 'snow'):
        for i in range(5):
            write('step_%s_%d' % (s, i), level(imp('footstep_%s_%03d' % (s, i)), -16))
    for i in (1, 2):
        write('door_open_%d' % (i - 1), level(rpg('doorOpen_%d' % i), -14))
    for i in range(1, 5):
        write('door_close_%d' % (i - 1), level(rpg('doorClose_%d' % i), -12))
    for i in range(1, 4):
        write('creak_%d' % (i - 1), level(rpg('creak%d' % i), -18))
    latch, plank = rpg('metalLatch'), imp('impactPlank_medium_000')     # the handle moves twice, the door hits its frame
    for i, times in enumerate(((0, .17, .31), (0, .13, .40))):
        x = np.zeros(int(.9 * RATE), np.float32)
        for k, t in enumerate(times):
            for y, g in ((latch, 1 - .2 * k), (plank, .25)):
                a = int(t * RATE); m = min(len(y), len(x) - a)
                x[a:a + m] += g * y[:m]
        write('door_locked_%d' % i, level(x, -14))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if sys.argv[1:] == ['loops']:
        loops()
    elif len(sys.argv) == 3 and sys.argv[1] == 'recordings':
        recordings(sys.argv[2])
    else:
        sys.exit(__doc__)
