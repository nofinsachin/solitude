// Optional ocean sound with occasional water drops. Off by default: browsers block audio until the visitor interacts.

// One water drop: a sine tone that rises quickly in pitch and dies away, like a "bloop".
// `dry` is where the tone goes; `wet` (optional) is a small echo that gives it some space.
function plop(ctx, dry, wet, { freq = 700, pan = 0, level = 0.3 } = {}) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 2.2, t + 0.07);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(level, t + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  osc.connect(env);
  let out = env;
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    env.connect(p);
    out = p;
  }
  out.connect(dry);
  if (wet) out.connect(wet);
  osc.start(t);
  osc.stop(t + 0.5);
}
window.solitudeSound = { plop };

(() => {
  const btn = document.getElementById("sound");
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!btn || !AC) return;
  btn.hidden = false;

  const FADE_IN = 3, FADE_OUT = 1.5, LEVEL = 0.7;
  let ctx, gain, room, source, buffer, on = false, busy = false, lastDrop = 0;

  const render = () => {
    btn.textContent = on ? "sound: on" : "sound: off";
    btn.setAttribute("aria-pressed", String(on));
  };

  // A soft, darkening echo so drops sound like they fall in a quiet, open space.
  function makeRoom(ctx, out) {
    const input = ctx.createGain();
    const delay = ctx.createDelay(1);
    const tone = ctx.createBiquadFilter();
    const feedback = ctx.createGain();
    const wet = ctx.createGain();
    delay.delayTime.value = 0.23;
    tone.type = "lowpass"; tone.frequency.value = 1800;
    feedback.gain.value = 0.35;
    wet.gain.value = 0.5;
    input.connect(delay); delay.connect(tone); tone.connect(feedback); feedback.connect(delay);
    tone.connect(wet); wet.connect(out);
    return input;
  }

  // Drops follow the ripples: when a ripple starts, sometimes make the matching sound.
  const DROP_CHANCE = 0.2, MIN_GAP = 2;         // seconds between drops at the very least
  function onRipple(drop) {
    if (!on || !ctx || ctx.state !== "running") return;
    if (ctx.currentTime - lastDrop < MIN_GAP || Math.random() > DROP_CHANCE) return;
    lastDrop = ctx.currentTime;
    const css = getComputedStyle(drop);
    const x = parseFloat(css.getPropertyValue("--x")) || 50;        // percent across the page
    const size = parseFloat(css.getPropertyValue("--size")) || 36;  // bigger ripple, lower tone
    window.solitudeSound.plop(ctx, gain, room, {
      freq: (900 - (size - 26) * 12) * (0.9 + Math.random() * 0.2),
      pan: Math.max(-0.8, Math.min(0.8, (x - 50) / 50)),
      level: 0.22 + Math.random() * 0.1,
    });
  }
  document.querySelectorAll(".drop").forEach((drop) => {
    const first = drop.querySelector("i");      // the first ring marks the moment of the drop
    if (!first) return;
    first.addEventListener("animationstart", () => onRipple(drop));
    first.addEventListener("animationiteration", () => onRipple(drop));
  });

  async function start() {
    if (!ctx) {
      ctx = new AC();
      gain = ctx.createGain();
      gain.connect(ctx.destination);
      room = makeRoom(ctx, gain);
    }
    if (!buffer) {
      const res = await fetch(btn.dataset.src);
      buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    }
    await ctx.resume();
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;                       // the file is a seamless loop
    source.connect(gain);
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(LEVEL, now + FADE_IN);
    source.start();
  }

  function stop() {
    const now = ctx.currentTime, s = source;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE_OUT);
    s.stop(now + FADE_OUT + 0.05);
  }

  btn.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    try {
      on = !on;
      render();
      on ? await start() : stop();
    } catch (e) {
      on = false; render();                   // e.g. file failed to load or decode
    } finally {
      busy = false;
    }
  });

  // Save the visitor's battery and ears: pause while the tab is hidden.
  document.addEventListener("visibilitychange", () => {
    if (!ctx || !on) return;
    document.hidden ? ctx.suspend() : ctx.resume();
  });
})();
