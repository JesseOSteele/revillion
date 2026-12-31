# Original chiptune tracks and sound effects made in code (no copyright issues).
# Run from the repo root: python3 shorts/music.py   (needs numpy and ffmpeg); writes shorts/music/*.mp3 and shorts/sfx/*.wav
import numpy as np, wave, os, subprocess
SR = 44100
rng = np.random.RandomState(7)
def midi(m): return 440 * 2 ** ((m - 69) / 12)
def osc(f, n, kind="sq", duty=.5):
    ph = (np.arange(n) / SR * f) % 1
    if kind == "tri": return 4 * np.abs(ph - .5) - 1
    if kind == "sin": return np.sin(2 * np.pi * ph)
    return np.where(ph < duty, 1.0, -1.0)
def note(m, dur, vol, kind="sq", duty=.5, decay=1.5):
    n = int(dur * SR); env = np.minimum(1, np.arange(n) / (SR * .004)) * np.linspace(1, .03, n) ** decay
    return osc(midi(m), n, kind, duty) * env * vol
def kick():
    n = int(.13 * SR); x = np.arange(n) / SR
    return np.sin(2 * np.pi * (110 * np.exp(-x * 28) + 45) * x) * np.linspace(1, 0, n) * .45
def noise(dur, vol):
    n = int(dur * SR); return rng.uniform(-1, 1, n) * np.linspace(1, 0, n) ** 2 * vol
def save(path, a):
    a = a / max(1e-9, np.max(np.abs(a))) * .8
    w = wave.open(path, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype(np.int16).tobytes()); w.close()

MAJ, MIN = (0, 4, 7), (0, 3, 7)
def chord(root, q): return [root + i for i in q]
# name: bpm, chords, arpeggio pattern (chord tone, -1 = rest), bass steps (in 8ths), drum style, lead duty
TRACKS = {
 "surface": (126, [(60, MAJ), (55, MAJ), (57, MIN), (53, MAJ)], [0, 1, 2, 1, 3, 2, 1, 2], [0, 3, 4, 6], "four", .25),
 "trench":  (92,  [(50, MIN), (46, MAJ), (53, MAJ), (48, MAJ)], [0, -1, 2, -1, 1, -1, 3, -1], [0, 4], "half", .5),
 "sprint":  (148, [(52, MIN), (48, MAJ), (55, MAJ), (50, MAJ)], [0, 0, 2, 3, 0, 2, 1, 3], [0, 1, 2, 3, 4, 5, 6, 7], "four", .125),
 "reef":    (108, [(53, MAJ), (50, MIN), (58, MAJ), (48, MAJ)], [2, 1, 0, 1, 2, 3, -1, 3], [0, 3, 6], "bounce", .25),
 "sonar":   (118, [(57, MIN), (57, MIN), (53, MAJ), (55, MAJ)], [0, -1, -1, 2, -1, 1, -1, -1], [0, 2, 3, 6], "four", .5),
 "bubble":  (132, [(55, MAJ), (59, MIN), (48, MAJ), (50, MAJ)], [0, 2, 3, 2, 1, 3, 2, 0], [0, 2, 4, 5], "bounce", .125),
}
MELODY = [[2, None, 1, 2, 3, None, 2, 1], [0, 1, 2, None, 2, 3, 1, None], [3, 2, None, 0, 1, None, 2, None]]

def track(name, bpm, prog, arp, bass, drums, duty):
    e = 30 / bpm; bars = 16
    out = np.zeros(int(SR * e * 8 * bars) + SR)
    def put(sig, t):
        i = int(t * SR); out[i:i + len(sig)] += sig[:len(out) - i]
    for b in range(bars):
        root, q = prog[b % len(prog)]; tones = chord(root, q) + [root + 12]
        for s in range(8):
            t = (b * 8 + s) * e
            if arp[s] >= 0:
                put(note(tones[arp[s]] + 12, e * .95, .12, "sq", duty), t)
                if name in ("trench", "sonar"): put(note(tones[arp[s]] + 12, e * .95, .045, "sq", duty), t + e * 1.5)   # echo
            if s in bass: put(note(root - 12 + (12 if drums == "bounce" and s % 2 else 0), e * 1.6, .3, "tri", decay=.8), t)
            if drums == "four" and s % 2 == 0: put(kick(), t)
            if drums == "half" and s in (0, 5): put(kick(), t)
            if drums == "bounce" and s in (0, 3, 4): put(kick(), t)
            if s % 2: put(noise(.035, .07), t)
            if s in (2, 6) and drums != "half": put(noise(.11, .14), t)
            if s == 4 and drums == "half": put(noise(.2, .12), t)
            if b >= 2 and b % 8 < 6:   # melody comes in early, rests at the end of each phrase
                m = MELODY[(b // 2 + len(name)) % 3][s]
                if m is not None: put(note(tones[m] + 24, e * (1.8 if s % 2 == 0 else .9), .075, "sq", .5), t)
    save(f"shorts/music/{name}.wav", out)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f"shorts/music/{name}.wav", "-b:a", "96k", f"shorts/music/{name}.mp3"], check=True)
    os.remove(f"shorts/music/{name}.wav")

def seq(notes, step, dur, **kw):
    out = np.zeros(int(SR * (step * len(notes) + dur)))
    for i, m in enumerate(notes):
        s = note(m, dur, .5, **kw); j = int(i * step * SR); out[j:j + len(s)] += s
    return out

os.makedirs("shorts/music", exist_ok=True); os.makedirs("shorts/sfx", exist_ok=True)
for n, spec in TRACKS.items(): track(n, *spec)
save("shorts/sfx/tick.wav", seq([81], .1, .09, kind="sq", duty=.25))
save("shorts/sfx/pop.wav", seq([64, 76], .045, .07, kind="tri"))
save("shorts/sfx/rare.wav", seq([72, 76, 79, 84, 88], .07, .3, kind="sq", duty=.25))
x = np.arange(int(.5 * SR)) / SR
save("shorts/sfx/dive.wav", np.sin(2 * np.pi * (520 * x - 420 * x * x)) * np.exp(-x * 5) + noise(.5, .25))
