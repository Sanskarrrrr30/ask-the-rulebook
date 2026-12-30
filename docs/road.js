// The night road behind the question box. It rolls slowly, and speeds up while the search loads.
const canvas = document.querySelector(".road canvas");
const pen = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const paint = { night: colour("--night"), tar: colour("--tar"), verge: colour("--verge"), white: colour("--white"), yellow: colour("--yellow") };

const NEAR = 1, FAR = 30, GAP = 1.5; // distances from the driver, in car lengths
let width = 0, height = 0, travelled = 0, speed = 1.6, target = 1.6, frame = 0, last = 0;

export function drive(fast) { target = fast ? 11 : 1.6; }

// A point on the road: x from -1 (left edge) to 1 (right edge), z metres ahead.
const horizon = () => height * 0.56;
const half = () => Math.max(width * 0.62, 420);
const at = (x, z) => [width / 2 + (x * half()) / z, horizon() + (height - horizon()) / z];

function strip(x1, x2, z1, z2, fill, alpha = 1) {
  pen.globalAlpha = alpha;
  pen.fillStyle = fill;
  pen.beginPath();
  for (const [x, z] of [[x1, z1], [x2, z1], [x2, z2], [x1, z2]]) pen.lineTo(...at(x, z));
  pen.fill();
}

function draw() {
  pen.globalAlpha = 1;
  pen.clearRect(0, 0, width, height);
  pen.fillStyle = paint.verge;
  pen.fillRect(0, horizon(), width, height);
  strip(-1.12, 1.12, NEAR * 0.8, FAR * 4, paint.tar);
  strip(-1.03, -1, NEAR * 0.8, FAR, paint.yellow, 0.75);
  strip(1, 1.03, NEAR * 0.8, FAR, paint.white, 0.7);
  const shift = travelled % GAP;
  for (let z = FAR; z > -GAP; z -= GAP) {
    const from = Math.max(z - shift, NEAR * 0.8), to = z - shift + GAP * 0.45;
    if (to <= from) continue;
    const light = Math.min(1, 5 / from); // headlights fade with distance
    for (const x of [-0.34, 0.33]) strip(x, x + 0.018, from, to, paint.white, light * 0.85);
  }
  const fade = pen.createLinearGradient(0, height * 0.78, 0, height); // into the page below
  fade.addColorStop(0, "transparent");
  fade.addColorStop(1, paint.night);
  // Cat's eyes along both edges
  pen.fillStyle = paint.yellow;
  for (let z = FAR; z > 0; z -= GAP) {
    const near = z - (travelled % GAP);
    if (near < NEAR) continue;
    for (const x of [-1.07, 1.07]) {
      const [px, py] = at(x, near);
      pen.globalAlpha = Math.min(1, 7 / near);
      pen.beginPath();
      pen.arc(px, py, Math.max(0.9, 7 / near), 0, 7);
      pen.fill();
    }
  }
  pen.globalAlpha = 1;
  pen.fillStyle = fade;
  pen.fillRect(0, height * 0.78, width, height);
}

function tick(now) {
  frame = requestAnimationFrame(tick);
  if (now - last < 30) return; // about 30 pictures a second is plenty, and leaves the processor for the search
  const seconds = Math.min(0.05, (now - last) / 1000);
  last = now;
  speed += (target - speed) * Math.min(1, seconds * 2.5);
  travelled += speed * seconds;
  draw();
}

let visible = true;
function run() {
  cancelAnimationFrame(frame);
  if (visible && !still.matches) { last = performance.now(); frame = requestAnimationFrame(tick); } else draw();
}

new ResizeObserver(() => {
  const sharp = Math.min(devicePixelRatio, 1.5);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = width * sharp;
  canvas.height = height * sharp;
  pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  draw();
}).observe(canvas);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }).observe(canvas);
still.addEventListener("change", run);
