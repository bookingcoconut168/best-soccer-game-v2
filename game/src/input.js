// input.js — keyboard and mouse, kept in one place so the match logic never
// touches DOM events directly. Two channels:
//   - `keys`, the live held set, for movement and sprinting;
//   - `pressed`, an edge queue, for one-shot actions (shoot, pass, start,
//     restart). A fast tap must never fall between two frames and vanish, so
//     a keydown queues the action and the match consumes it when it runs.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: [], // action names, in the order their keys went down
    clicks: [], // {x, y} in canvas pixels, in arrival order
    anyKeyPressed: false,
  };

  const KEYMAP = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    KeyW: 'up',
    KeyS: 'down',
    KeyA: 'left',
    KeyD: 'right',
    Space: 'shoot',
    KeyX: 'pass',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    Enter: 'start',
    KeyR: 'restart',
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      e.preventDefault();
      // Only the first keydown queues the edge; holding the key (auto-repeat)
      // must not queue it again.
      if (!input.keys.has(action)) {
        input.pressed.push(action);
        input.anyKeyPressed = true;
      }
      input.keys.add(action);
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  // Losing the window must never leave a key stuck down.
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pressed.length = 0;
  });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.clicks.push({ x, y });
    input.anyKeyPressed = true;
  });

  return input;
}

// The current movement vector from the held keys, normalised.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

// True once for each key press, whenever the match gets around to asking.
export function consumeKey(input, action) {
  const i = input.pressed.indexOf(action);
  if (i === -1) return false;
  input.pressed.splice(i, 1);
  return true;
}

export function consumeClick(input) {
  return input.clicks.shift() || null;
}

export function clearClicks(input) {
  input.clicks.length = 0;
}
