"""Erzeugt die Einschlafgeräusche für Babytakt (public/sounds/*.mp3).

Alles ist selbst synthetisiert, es werden keine fremden Aufnahmen verwendet.
Jede Datei ist eine nahtlose Schleife: Rauschen, Filter und Hall werden im
Frequenzbereich bzw. kreisförmig berechnet, so gibt es an der Schleifenstelle
keinen Sprung.

Lautstärke: Handylautsprecher geben unter ca. 300 Hz kaum etwas wieder. Deshalb
wird jede Datei so eingepegelt, dass sie *nach* einem 300-Hz-Hochpass gleich laut
ist (Lautheit in LUFS). So klingen alle Geräusche auf dem Handy etwa gleich laut,
und jedes Geräusch hat genug Anteile, die ein Handylautsprecher auch abspielt.

Aufruf:  python3 scripts/babytakt-sounds.py <ausgabeordner>
Benötigt numpy, scipy und ffmpeg.
"""
import os
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 32000
LOOP = 60.0  # Sekunden
N = int(SR * LOOP)
TARGET = -24.0  # LUFS nach 300-Hz-Hochpass ("Handy-Lautheit")
CAP = -21.0  # LUFS ohne Filter (Kopfhörer, Box): kein Geräusch darf lauter sein
rng = np.random.default_rng(7)


# ---------------------------------------------------------------- Hilfen
def spectral_noise(n, shape):
    """Kreisförmiges Rauschen mit Spektralform shape(f) -> nahtlose Schleife."""
    spec = rng.normal(size=n // 2 + 1) + 1j * rng.normal(size=n // 2 + 1)
    f = np.fft.rfftfreq(n, 1 / SR)
    spec *= shape(np.maximum(f, 1.0))
    spec[0] = 0
    x = np.fft.irfft(spec, n)
    return x / np.sqrt(np.mean(x ** 2))


def cfilter(x, shape):
    """Kreisförmige Filterung (Frequenzgang shape(f))."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) * shape(np.maximum(f, 1.0)), len(x))


def creverb(x, t60=1.8, mix=0.28, pre=0.012):
    """Kreisförmiger Hall: Faltung mit abklingendem Rauschen (Schwanz läuft in den Anfang)."""
    m = int(SR * t60 * 1.2)
    t = np.arange(m) / SR
    ir = rng.normal(size=m) * np.exp(-6.9 * t / t60)
    ir = signal.lfilter(*signal.butter(1, 3500 / (SR / 2)), ir)  # dunkler Hall
    ir[: int(pre * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2))
    h = np.zeros(len(x))
    h[:m] = ir
    wet = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h), len(x))
    return (1 - mix) * x + mix * wet * (np.sqrt(np.mean(x ** 2)) / (np.sqrt(np.mean(wet ** 2)) + 1e-12))


def place(buf, ev, at):
    """Ereignis kreisförmig einfügen (was über das Ende hinausgeht, landet am Anfang)."""
    i = int(at * SR) % len(buf)
    j = min(len(ev), len(buf) - i)
    buf[i:i + j] += ev[:j]
    if j < len(ev):
        buf[: len(ev) - j] += ev[j:]


def lufs(x):
    """Integrierte Lautheit nach ITU-R BS.1770 (K-Filter, 400-ms-Blöcke, Gating)."""
    # K-Filter für 32 kHz über bilineare Transformation der Standard-Analogvorlage
    shelf_b, shelf_a = high_shelf(1681.0, 4.0, 0.707)
    y = signal.lfilter(shelf_b, shelf_a, x)
    y = signal.lfilter(*signal.butter(2, 38 / (SR / 2), "highpass"), y)
    blk, hop = int(0.4 * SR), int(0.1 * SR)
    ms = np.array([np.mean(y[i:i + blk] ** 2) for i in range(0, len(y) - blk, hop)])
    lk = -0.691 + 10 * np.log10(ms + 1e-20)
    g = ms[lk > -70]
    rel = -0.691 + 10 * np.log10(np.mean(g)) - 10
    g = ms[(lk > -70) & (lk > rel)]
    return -0.691 + 10 * np.log10(np.mean(g))


def high_shelf(f0, gain_db, q):
    a = 10 ** (gain_db / 40)
    w = 2 * np.pi * f0 / SR
    alpha = np.sin(w) / (2 * q)
    cw = np.cos(w)
    b = [a * ((a + 1) + (a - 1) * cw + 2 * np.sqrt(a) * alpha), -2 * a * ((a - 1) + (a + 1) * cw), a * ((a + 1) + (a - 1) * cw - 2 * np.sqrt(a) * alpha)]
    aa = [(a + 1) - (a - 1) * cw + 2 * np.sqrt(a) * alpha, 2 * ((a - 1) - (a + 1) * cw), (a + 1) - (a - 1) * cw - 2 * np.sqrt(a) * alpha]
    return np.array(b) / aa[0], np.array(aa) / aa[0]


def phone_lufs(x):
    # zwei Hochpässe 2. Ordnung bei 300 Hz – grob der Frequenzgang eines Handylautsprechers
    sos = signal.butter(2, 300 / (SR / 2), "highpass", output="sos")
    return lufs(signal.sosfilt(sos, signal.sosfilt(sos, x)))


def level(x):
    """Auf gleiche Handy-Lautheit bringen, ohne über Kopfhörer lauter als CAP zu werden."""
    for _ in range(4):
        over = max(phone_lufs(x) - TARGET, lufs(x) - CAP)
        x = x * 10 ** (-over / 20)
        peak = np.max(np.abs(x))
        if peak > 0.89:  # Spitzen sanft abrunden statt übersteuern
            x = np.tanh(x / 0.89 * 1.2) * 0.89 / np.tanh(1.2)
    return x


# ---------------------------------------------------------------- Geräusche
def rauschen():
    """Rauschen: gleichmäßig wie ein Ventilator (rosa gefärbt, oben leicht abgerundet)."""
    return spectral_noise(N, lambda f: f ** -0.48 / np.sqrt(1 + (f / 5000) ** 4) / np.sqrt(1 + (30 / f) ** 4))


def tief():
    """Tiefes Rauschen: dunkel und ruhig (zwischen rosa und braunem Rauschen)."""
    x = spectral_noise(N, lambda f: f ** -0.72 / np.sqrt(1 + (f / 2000) ** 4) / np.sqrt(1 + (70 / f) ** 4))
    # ganz langsames "Atmen" der Lautstärke (3 Zyklen pro Schleife) – kaum hörbar, wirkt lebendiger
    t = np.arange(N) / SR
    return x * (1 + 0.06 * np.sin(2 * np.pi * 3 * t / LOOP))


def herzschlag_original():
    """Herzschlag: die ursprüngliche Aufnahme (scripts/sounds-src), unverändert im Klang.

    Sie besteht fast nur aus einem tiefen Schlag um 48 Hz, den ein Handylautsprecher kaum
    abspielt. Deshalb kommt auf jeden Schlag ein kurzes, dumpfes Pochen (gefiltertes Rauschen
    mit Resonanzen um 240 und 380 Hz, ca. 60 ms lang) – genau im Takt des Originals,
    "Lub" etwas kräftiger und tiefer als "Dub". Auf dem Handy hört man so das Pochen,
    über Kopfhörer oder Box bleibt der tiefe Schlag des Originals im Vordergrund.
    """
    src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sounds-src", "herzschlag-original.mp3")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(float)
    x = np.resize(x, N) if len(x) < N else x[:N]

    # Schläge im Original finden (Hüllkurve der Tiefen)
    env = np.abs(signal.hilbert(signal.sosfiltfilt(signal.butter(4, 150 / (SR / 2), "lowpass", output="sos"), x)))
    env = signal.sosfiltfilt(signal.butter(2, 40 / (SR / 2), "lowpass", output="sos"), env)
    peaks, _ = signal.find_peaks(env, height=0.25 * env.max(), distance=int(0.15 * SR))
    top = env[peaks].max()

    r = np.random.default_rng(3)

    def poch(scale, tau, amp):
        n = int(0.35 * SR)
        t = np.arange(n) / SR
        e = r.standard_normal(n) * (1 - np.exp(-t / 0.007)) * np.exp(-t / 0.012)  # weicher Anstoß, kein Klick
        y = np.zeros(n)
        for f, q, g in [(240, 1.6, 1.0), (380, 2.0, 0.6)]:
            b, a = signal.iirpeak(f * scale / (SR / 2), q)
            y += g * signal.lfilter(b, a, e)
        y = signal.sosfilt(signal.butter(4, [200 / (SR / 2), 600 * scale / (SR / 2)], "bandpass", output="sos"), y)
        y *= np.exp(-t / tau) * np.minimum(1, t / 0.008)
        return amp * y / np.sqrt(np.mean(y[: int(0.05 * SR)] ** 2))

    knock = np.zeros(N)
    for p in peaks:
        i = p
        while i > 0 and env[i] > 0.15 * env[p]:  # Beginn des Schlags
            i -= 1
        lub = env[p] > 0.8 * top
        ev = poch(1.0, 0.06, 1.0) if lub else poch(1.12, 0.045, 0.6)
        place(knock, ev, i / SR + 0.002)
    g = 10 ** ((lufs(x) - 2 - phone_lufs(knock)) / 20)
    return x + g * knock


def herzschlag_synth():
    """(Nicht verwendet – synthetische Variante.) Herzschlag wie im Bauch: Lub-Dub bei ca. 64 Schlägen pro Minute, mit leisem Rauschen."""
    beat = LOOP / 64  # 64 Zyklen pro Minute, genau passend zur Schleife
    out = np.zeros(N)

    def thump(f0, dur, amp, body):
        n = int(dur * SR)
        t = np.arange(n) / SR
        env = (1 - np.exp(-t / 0.006)) * np.exp(-t / (dur / 4.5))
        f = f0 * (1 + 0.6 * np.exp(-t / 0.02))  # Tonhöhe fällt leicht – klingt nach "Pochen"
        tone = np.sin(2 * np.pi * np.cumsum(f) / SR)
        # Körper 150-600 Hz, damit man es auch über den Handylautsprecher hört
        nz = signal.lfilter(*signal.butter(2, [180 / (SR / 2), 650 / (SR / 2)], "bandpass"), rng.normal(size=n))
        nz /= np.max(np.abs(nz)) + 1e-9
        harm = np.sin(2 * np.pi * np.cumsum(f * 4.1) / SR) * np.exp(-t / 0.035)
        return amp * env * (0.45 * tone + body * (1.0 * nz + 0.6 * harm))

    lub = thump(62, 0.18, 1.0, 1.0)
    dub = thump(78, 0.14, 0.7, 1.1)
    for i in range(64):
        j = 1 + 0.015 * rng.normal()
        place(out, lub * j, i * beat)
        place(out, dub * j, i * beat + 0.28)
    whoosh = spectral_noise(N, lambda f: 1 / np.sqrt(1 + (f / 700) ** 4) / np.sqrt(1 + (90 / f) ** 2))
    t = np.arange(N) / SR
    # Rauschen schwillt im Herzrhythmus leicht an, wie Blut, das strömt
    puls = 1 + 0.35 * np.maximum(0, np.sin(2 * np.pi * t / beat)) ** 2
    out = out / np.sqrt(np.mean(out ** 2)) + 0.22 * whoosh * puls
    return creverb(out, t60=0.6, mix=0.18)


def schhh():
    """Schhh: ruhiges, rhythmisches Beruhigen wie auf dem Arm – Schhh, Pause, Schhh."""
    out = np.zeros(N)
    cycles = 13  # 13 Zyklen à ~4,6 s = 60 s
    per = LOOP / cycles
    for i in range(cycles):
        on = per * (0.68 + 0.04 * rng.normal())
        n = int(on * SR)
        t = np.arange(n) / SR
        att, rel = 0.9 + 0.15 * rng.random(), 0.7 + 0.15 * rng.random()
        env = np.clip(t / att, 0, 1) ** 1.4 * np.clip((on - t) / rel, 0, 1) ** 1.3
        env *= 1 + 0.06 * np.sin(2 * np.pi * t * (5 + rng.random())) * rng.random()  # leichtes Zittern im Atem
        fc = 3300 * (1 + 0.04 * rng.normal())
        # weiches "Sch": Schwerpunkt um 3,3 kHz, Nebenband um 2 kHz, oben sanft abfallend, unten fast nichts
        def shape(f):
            lf = np.log2(f)
            main = np.exp(-((lf - np.log2(fc)) ** 2) / (2 * 0.38 ** 2))
            side = 0.45 * np.exp(-((lf - np.log2(2050)) ** 2) / (2 * 0.12 ** 2))
            top = 0.22 * np.exp(-((lf - np.log2(5200)) ** 2) / (2 * 0.3 ** 2))
            return (main + side + top) / np.sqrt(1 + (f / 7000) ** 8)
        spec = np.fft.rfft(rng.normal(size=n))
        ev = np.fft.irfft(spec * shape(np.maximum(np.fft.rfftfreq(n, 1 / SR), 1.0)), n) * env
        place(out, ev / (np.sqrt(np.mean(ev ** 2)) + 1e-9), i * per + 0.05 * rng.random())
    return creverb(out, t60=0.5, mix=0.15)


def regen():
    """Sanfter Regen: gleichmäßiges Rauschen mit vielen feinen Tropfen."""
    base = spectral_noise(N, lambda f: f ** -0.55 / np.sqrt(1 + (f / 5500) ** 4) / np.sqrt(1 + (120 / f) ** 4))
    drops = np.zeros(N)
    count = int(LOOP * 90)
    for at in rng.uniform(0, LOOP, count):
        n = int(SR * 0.012)
        t = np.arange(n) / SR
        fc = rng.uniform(1600, 6500)
        ev = np.sin(2 * np.pi * fc * t * (1 + 0.8 * t / 0.012)) * np.exp(-t / 0.0025) * min(rng.pareto(3.0), 2.5)
        place(drops, ev, at)
    drops = cfilter(drops, lambda f: 1 / np.sqrt(1 + (f / 7000) ** 4))
    drops /= np.sqrt(np.mean(drops ** 2)) + 1e-9
    t = np.arange(N) / SR
    swell = 1 + 0.08 * np.sin(2 * np.pi * 4 * t / LOOP) + 0.05 * np.sin(2 * np.pi * 7 * t / LOOP + 1)
    return creverb((base + 0.32 * drops) * swell, t60=0.9, mix=0.12)


# Johannes Brahms, Wiegenlied op. 49 Nr. 4 ("Guten Abend, gut' Nacht", 1868, gemeinfrei),
# eigene, sehr ruhige Bearbeitung in C-Dur. (Ton, Schläge)
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "H"])}
MELODY = [
    ("E4", .5), ("E4", .5),
    ("G4", 2), ("E4", .5), ("E4", .5),
    ("G4", 2), ("E4", .5), ("G4", .5),
    ("C5", 1), ("H4", 1.5), ("A4", .5),
    ("A4", 1), ("G4", 1), ("D4", .5), ("E4", .5),
    ("F4", 1), ("D4", 1), ("D4", .5), ("E4", .5),
    ("F4", 2), ("D4", .5), ("F4", .5),
    ("H4", .5), ("A4", .5), ("G4", 1), ("H4", 1),
    ("C5", 2), ("C4", .5), ("C4", .5),
    ("C5", 2), ("A4", .5), ("F4", .5),
    ("G4", 2), ("E4", .5), ("C4", .5),
    ("F4", 1), ("G4", 1), ("A4", 1),
    ("G4", 2), ("C4", .5), ("C4", .5),
    ("C5", 2), ("A4", .5), ("F4", .5),
    ("G4", 2), ("E4", .5), ("C4", .5),
    ("F4", 1), ("E4", 1), ("D4", 1),
    ("C4", 3),
]
# Begleitung: ein tiefer Ton pro Takt (Takt 1 beginnt nach dem Auftakt)
BASS = ["C3", "C3", "G2", "G2", "G2", "G2", "G2", "C3", "F2", "C3", "F2", "C3", "F2", "C3", "G2", "C3"]


def hz(name):
    n, octv = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((NOTE[n] + 12 * (octv + 1) - 69) / 12)


def tone(f, dur, amp, bright):
    """Weicher, warmer Ton (wie ein gedämpftes Klavier / eine Kalimba)."""
    n = int((dur + 2.2) * SR)
    t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.012)) * np.exp(-t / 1.1)
    x = np.zeros(n)
    for k, (h, a, d) in enumerate([(1, 1.0, 1.0), (2, 0.32 * bright, 0.55), (3, 0.12 * bright, 0.35), (4, 0.06 * bright, 0.25), (6, 0.025 * bright, 0.18)]):
        x += a * np.sin(2 * np.pi * f * h * t * (1 + 0.0004 * k)) * np.exp(-t / (1.4 * d))
    # sanftes Ausklingen am Notenende
    rel = np.clip(1 - (t - dur) / 1.6, 0, 1) ** 2
    return amp * env * x * np.where(t < dur, 1, rel)


def schlaflied():
    """Schlaflied: "Guten Abend, gut' Nacht" ganz leise und langsam, mit warmem Hall."""
    beat = 1.04  # Sekunden pro Schlag (~58 bpm), ruhig wie Jans Vorlage
    total = sum(d for _, d in MELODY)
    loop_beats = LOOP / beat
    out = np.zeros(N)
    t0 = 1.2
    pos = 0.0
    for name, d in MELODY:
        human = 0.012 * rng.normal()
        place(out, tone(hz(name), d * beat, 0.55 + 0.05 * rng.random(), 0.9), t0 + pos * beat + human)
        pos += d
    for i, b in enumerate(BASS):
        place(out, tone(hz(b), 3 * beat, 0.32, 0.5), t0 + (1 + 3 * i) * beat)
        place(out, tone(hz(b) * 1.5, 3 * beat, 0.12, 0.3), t0 + (1 + 3 * i + 1) * beat)  # leise Quinte
    assert t0 + total * beat < LOOP - 6, "Melodie zu lang für die Schleife"
    # sehr leise Klangfläche, damit die Pausen nicht ganz leer sind
    pad = spectral_noise(N, lambda f: np.exp(-((np.log(f) - np.log(260)) ** 2) / 0.5))
    return creverb(out + 0.05 * pad, t60=2.4, mix=0.35)


SOUNDS = {
    "rauschen": rauschen,
    "tief": tief,
    "herzschlag": herzschlag_original,
    "schhh": schhh,
    "regen": regen,
    "schlaflied": schlaflied,
}


def main(outdir):
    os.makedirs(outdir, exist_ok=True)
    for name, fn in SOUNDS.items():
        x = level(fn())
        wav = os.path.join(outdir, name + ".wav")
        wavfile.write(wav, SR, (x * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-ac", "1", "-ar", "32000", "-b:a", "64k", os.path.join(outdir, name + ".mp3")], check=True)
        print(f"{name:12s} Handy-Lautheit {phone_lufs(x):6.1f} LUFS  gesamt {lufs(x):6.1f} LUFS  Spitze {np.max(np.abs(x)):.2f}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "out")
