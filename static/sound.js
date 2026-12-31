// Optional ocean sound with occasional water drops. Off by default: browsers block audio until the visitor interacts.

// One water drop: a sine tone that rises quickly in pitch and dies away, like a "bloop".
// A single tone, with no echo, so each drop is heard once.
function plop(ctx, dest, { freq = 700, pan = 0, level = 0.3 } = {}) {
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
  out.connect(dest);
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
  let ctx, gain, source, buffer, on = false, busy = false;

  const render = () => {
    btn.textContent = on ? "sound: on" : "sound: off";
    btn.setAttribute("aria-pressed", String(on));
  };

  // A drop every now and then, at a random moment, place and pitch.
  const DROP_EVERY = [4, 12];                   // seconds, min and max
  let dropTimer = 0;
  function playDrop() {
    if (!on || !ctx || ctx.state !== "running") return;
    window.solitudeSound.plop(ctx, gain, {
      freq: 600 + Math.random() * 300,
      pan: (Math.random() * 2 - 1) * 0.8,
      level: 0.22 + Math.random() * 0.1,
    });
  }
  function scheduleDrops() {
    clearTimeout(dropTimer);
    dropTimer = setTimeout(() => { playDrop(); if (on) scheduleDrops(); },
      (DROP_EVERY[0] + Math.random() * (DROP_EVERY[1] - DROP_EVERY[0])) * 1000);
  }

  async function start() {
    if (!ctx) {
      ctx = new AC();
      gain = ctx.createGain();
      gain.connect(ctx.destination);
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
    scheduleDrops();
  }

  function stop() {
    clearTimeout(dropTimer);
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
