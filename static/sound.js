// Optional ocean sound. Off by default: browsers block audio until the visitor interacts.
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
