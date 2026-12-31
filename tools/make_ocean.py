"""Synthesize static/ocean.mp3: a seamless, original ocean-wave loop (public domain, no samples used).

Noise is shaped in the frequency domain, so it is exactly periodic. Wave swells use periods that divide
the loop length, so the loop has no seam. Requires numpy and ffmpeg.

    python3 tools/make_ocean.py
"""
import subprocess, wave
import numpy as np

SR = 22050            # enough for surf; keeps the file small
LOOP = 40             # seconds; 10 s and 8 s wave periods both divide it
N = SR * LOOP
rng = np.random.default_rng(7)
freqs = np.fft.rfftfreq(N, 1 / SR)

def shaped_noise(lo, hi, pink=True):
    """Periodic noise limited to lo..hi Hz, optionally pink (1/sqrt f)."""
    spec = np.fft.rfft(rng.standard_normal(N))
    mag = np.zeros_like(freqs)
    band = (freqs >= lo) & (freqs <= hi)
    mag[band] = 1 / np.sqrt(np.maximum(freqs[band], 1)) if pink else 1
    # soften band edges
    mag *= 1 / (1 + (freqs / hi) ** 4) * (1 - 1 / (1 + (freqs / max(lo, 1)) ** 4))
    x = np.fft.irfft(spec * mag, N)
    return x / np.max(np.abs(x))

t = np.arange(N) / SR

def swell(period, phase):
    u = ((t / period) + phase) % 1.0
    u = u ** 0.7                                  # slow build, longer fade
    return np.sin(np.pi * u) ** 2

def channel(phase_shift):
    s = 0.6 * swell(10, phase_shift) + 0.4 * swell(8, 0.37 + phase_shift)
    s = s / s.max()
    under = shaped_noise(40, 700) * (0.30 + 0.70 * s)             # deep body of the water
    surf = shaped_noise(600, 6000, pink=False) * (s ** 3) * 0.45  # hiss as a wave breaks
    # slow wash-out after the crest
    return under + surf

left, right = channel(0.0), channel(0.11)         # slight offset widens the stereo field
pcm = np.stack([left, right], axis=1)
pcm = pcm / np.max(np.abs(pcm)) * 0.8
data = (pcm * 32767).astype("<i2")

with wave.open("/tmp/ocean.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())

subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/ocean.wav",
                "-codec:a", "libmp3lame", "-b:a", "64k", "static/ocean.mp3"], check=True)
print("wrote static/ocean.mp3")
