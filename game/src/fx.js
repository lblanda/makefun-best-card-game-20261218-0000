// fx.js — feel: particle bursts, floating numbers, screen shake and
// tiny synthesized sounds (WebAudio, no files, no network).

let audio = null;
export function sound(kind) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const notes = { play: [440, 660], hit: [160, 70], heal: [520, 780], win: [523, 784], lose: [330, 196], draw: [392, 494] };
    const [a, b] = notes[kind] || notes.play;
    osc.frequency.setValueAtTime(a, t);
    osc.frequency.exponentialRampToValueAtTime(b, t + 0.18);
    osc.type = kind === 'hit' ? 'sawtooth' : 'sine';
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain).connect(audio.destination);
    osc.start(t); osc.stop(t + 0.24);
  } catch { /* sound is decoration; never break the game for it */ }
}

export function burst(layer, x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const angle = (i / n) * Math.PI * 2;
    const dist = 40 + Math.random() * 70;
    p.style.cssText = `left:${x}px;top:${y}px;background:${color};--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist - 30}px`;
    layer.appendChild(p);
    setTimeout(() => p.remove(), 750);
  }
}

export function floatText(layer, x, y, text, cls = '') {
  const el = document.createElement('div');
  el.className = `float-text ${cls}`;
  el.textContent = text;
  el.style.cssText = `left:${x}px;top:${y}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

export function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

export function centerOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
