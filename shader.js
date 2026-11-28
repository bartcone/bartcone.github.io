(function () {
  var canvas = document.getElementById("shader-bg");
  if (!canvas) return;

  var gl =
    canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }) ||
    canvas.getContext("experimental-webgl", { alpha: true, antialias: false, depth: false, stencil: false });

  if (!gl) {
    var fallbackBtn = document.getElementById("shader-toggle");
    if (fallbackBtn) fallbackBtn.hidden = true;
    return;
  }

  var vertSrc = [
    "attribute vec2 a_pos;",
    "varying vec2 v_uv;",
    "void main() {",
    "  v_uv = a_pos * 0.5 + 0.5;",
    "  gl_Position = vec4(a_pos, 0.0, 1.0);",
    "}"
  ].join("\n");

  var fragSrc = [
    "precision mediump float;",
    "varying vec2 v_uv;",
    "uniform vec2 u_res;",
    "uniform float u_time;",
    "uniform vec2 u_mouse;",
    "uniform float u_dark;",
    "uniform float u_mode;",
    "uniform float u_dpr;",
    "",
    "// Ashima 2D simplex noise",
    "vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }",
    "vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }",
    "vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }",
    "",
    "float snoise(vec2 v) {",
    "  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);",
    "  vec2 i = floor(v + dot(v, C.yy));",
    "  vec2 x0 = v - i + dot(i, C.xx);",
    "  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);",
    "  vec4 x12 = x0.xyxy + C.xxzz;",
    "  x12.xy -= i1;",
    "  i = mod289(i);",
    "  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));",
    "  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);",
    "  m = m * m;",
    "  m = m * m;",
    "  vec3 x = 2.0 * fract(p * C.www) - 1.0;",
    "  vec3 h = abs(x) - 0.5;",
    "  vec3 ox = floor(x + 0.5);",
    "  vec3 a0 = x - ox;",
    "  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);",
    "  vec3 g;",
    "  g.x = a0.x * x0.x + h.x * x0.y;",
    "  g.yz = a0.yz * x12.xz + h.yz * x12.yw;",
    "  return 130.0 * dot(m, g);",
    "}",
    "",
    "// 4x4 ordered Bayer threshold (WebGL1 compatible)",
    "float bayer4(vec2 p) {",
    "  vec2 c = mod(floor(p), 4.0);",
    "  float x = c.x;",
    "  float y = c.y;",
    "  float b0 = mod(x, 2.0);",
    "  float b1 = floor(x * 0.5);",
    "  float b2 = mod(y, 2.0);",
    "  float b3 = floor(y * 0.5);",
    "  float x0 = abs(b0 - b2);",
    "  float x1 = abs(b1 - b3);",
    "  float idx = b0 * 8.0 + x0 * 4.0 + b1 * 2.0 + x1;",
    "  return (idx + 0.5) / 16.0;",
    "}",
    "",
    "float grain(vec2 p) {",
    "  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);",
    "}",
    "",
    "void main() {",
    "  vec2 uv = v_uv;",
    "  float aspect = u_res.x / max(u_res.y, 1.0);",
    "  vec2 p = vec2((uv.x - 0.5) * min(aspect, 2.6), uv.y);",
    "",
    "  // Subtle pointer influence",
    "  vec2 m = vec2((u_mouse.x - 0.5) * min(aspect, 2.6), 1.0 - u_mouse.y);",
    "  float mDist = length(p - m);",
    "  vec2 mPull = (p - m) * exp(-mDist * 1.9) * 0.14;",
    "",
    "  float t = u_time * 0.11;",
    "",
    "  // Two-stage organic domain warp",
    "  vec2 q = vec2(",
    "    snoise(p * 1.15 + vec2(t * 0.7, -t * 0.4) - mPull),",
    "    snoise(p * 1.15 + vec2(-t * 0.5 + 4.2, t * 0.6 + 1.7) - mPull)",
    "  );",
    "  float f1 = snoise(p * 1.35 + q * 0.65 + vec2(t * 0.35, t * 0.25)) * 0.5 + 0.5;",
    "  float f2 = snoise(p * 1.65 - q * 0.55 + vec2(-t * 0.3 + 2.8, t * 0.45)) * 0.5 + 0.5;",
    "",
    "  // Vertical & radial fade so the shader dissolves invisibly into the page",
    "  float vFade = smoothstep(0.0, 0.96, uv.y);",
    "  vFade = vFade * vFade;",
    "",
    "  // Light palette (warm paper + mint emerald + pale sky + sunlit cream)",
    "  vec3 lightBg = vec3(0.9882, 0.9882, 0.9843);",
    "  vec3 lMint = vec3(0.55, 0.93, 0.80);",
    "  vec3 lSky = vec3(0.76, 0.90, 0.98);",
    "  vec3 lCream = vec3(0.98, 0.93, 0.84);",
    "  vec3 lightMesh = mix(lCream, lSky, smoothstep(0.18, 0.82, f1));",
    "  lightMesh = mix(lightMesh, lMint, smoothstep(0.28, 0.86, f2) * 0.78);",
    "  vec3 lightCol = mix(lightBg, lightMesh, vFade * 0.46);",
    "",
    "  // Dark palette (obsidian + luminous emerald + midnight indigo + deep teal)",
    "  vec3 darkBg = vec3(0.0549, 0.0549, 0.0588);",
    "  vec3 dEmerald = vec3(0.02, 0.44, 0.32);",
    "  vec3 dIndigo = vec3(0.07, 0.14, 0.28);",
    "  vec3 dTeal = vec3(0.04, 0.25, 0.26);",
    "  vec3 darkMesh = mix(dIndigo, dTeal, smoothstep(0.18, 0.82, f1));",
    "  darkMesh = mix(darkMesh, dEmerald, smoothstep(0.30, 0.88, f2) * 0.82);",
    "  vec3 darkCol = mix(darkBg, darkMesh, vFade * 0.56);",
    "",
    "  vec3 bg = mix(lightBg, darkBg, u_dark);",
    "  vec3 meshCol = mix(lightCol, darkCol, u_dark);",
    "",
    "  // Fine tactile paper grain on mesh mode",
    "  float g = (grain(gl_FragCoord.xy) - 0.5) * mix(0.022, 0.028, u_dark) * vFade;",
    "  meshCol += g;",
    "",
    "  // Mode 1: Paper-style ordered Bayer dither field",
    "  float cell = max(2.0, floor(2.5 * u_dpr));",
    "  vec2 cellCoord = floor(gl_FragCoord.xy / cell);",
    "  float threshold = bayer4(cellCoord);",
    "  float field = (f1 * 0.55 + f2 * 0.45) * vFade;",
    "  float dotMask = step(threshold, field * 0.92);",
    "  vec3 ditherAccentLight = vec3(0.00, 0.66, 0.46);",
    "  vec3 ditherAccentDark = vec3(0.06, 0.83, 0.60);",
    "  vec3 ditherAccent = mix(ditherAccentLight, ditherAccentDark, u_dark);",
    "  float ditherStrength = mix(0.20, 0.24, u_dark);",
    "  vec3 ditherCol = mix(bg, ditherAccent, dotMask * ditherStrength * smoothstep(0.04, 0.45, uv.y));",
    "",
    "  vec3 finalCol = mix(meshCol, ditherCol, u_mode);",
    "  float alpha = smoothstep(0.0, 0.24, uv.y);",
    "  gl_FragColor = vec4(finalCol * alpha, alpha);",
    "}"
  ].join("\n");

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  var vs = compile(gl.VERTEX_SHADER, vertSrc);
  var fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return;

  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  var aPos = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  var uRes = gl.getUniformLocation(prog, "u_res");
  var uTime = gl.getUniformLocation(prog, "u_time");
  var uMouse = gl.getUniformLocation(prog, "u_mouse");
  var uDark = gl.getUniformLocation(prog, "u_dark");
  var uMode = gl.getUniformLocation(prog, "u_mode");
  var uDpr = gl.getUniformLocation(prog, "u_dpr");

  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  function isDark() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }

  var storedMode = "mesh";
  try {
    var saved = localStorage.getItem("shader-mode");
    if (saved === "dither" || saved === "mesh") storedMode = saved;
  } catch (e) {}

  var darkVal = isDark() ? 1 : 0;
  var darkTarget = darkVal;
  var modeVal = storedMode === "dither" ? 1 : 0;
  var modeTarget = modeVal;
  var mouse = { x: 0.5, y: 0.35 };
  var mouseTarget = { x: 0.5, y: 0.35 };

  var elapsed = 12.0; // start in an interesting organic frame
  var lastTs = 0;
  var visible = true;
  var rafId = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    var h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  function draw() {
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, elapsed);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uDark, darkVal);
    gl.uniform1f(uMode, modeVal);
    gl.uniform1f(uDpr, dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(ts) {
    rafId = 0;
    if (!visible || document.hidden) return;

    if (lastTs) {
      var dt = Math.min((ts - lastTs) * 0.001, 0.05);
      if (!reducedMotion) elapsed += dt;
      var k = 1 - Math.exp(-dt * 6.0);
      darkVal += (darkTarget - darkVal) * k;
      modeVal += (modeTarget - modeVal) * k;
      mouse.x += (mouseTarget.x - mouse.x) * (1 - Math.exp(-dt * 3.5));
      mouse.y += (mouseTarget.y - mouse.y) * (1 - Math.exp(-dt * 3.5));
    }
    lastTs = ts;

    draw();

    var transitioning =
      Math.abs(darkTarget - darkVal) > 0.002 ||
      Math.abs(modeTarget - modeVal) > 0.002;

    if (!reducedMotion || transitioning) {
      rafId = requestAnimationFrame(frame);
    } else {
      lastTs = 0;
    }
  }

  function start() {
    if (!rafId && visible && !document.hidden) {
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    }
  }

  // Watch theme attribute changes
  var observer = new MutationObserver(function () {
    darkTarget = isDark() ? 1 : 0;
    if (reducedMotion) {
      darkVal = darkTarget;
      draw();
    } else {
      start();
    }
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // Mode toggle button
  var modeBtn = document.getElementById("shader-toggle");
  function syncModeLabel() {
    if (!modeBtn) return;
    var isDither = modeTarget > 0.5;
    modeBtn.setAttribute("aria-pressed", String(isDither));
    modeBtn.setAttribute("data-mode", isDither ? "dither" : "mesh");
    modeBtn.setAttribute("title", isDither ? "Shader: Dither (click for Mesh)" : "Shader: Mesh (click for Dither)");
    modeBtn.setAttribute("aria-label", isDither ? "Switch background shader to mesh" : "Switch background shader to dither");
  }
  syncModeLabel();

  if (modeBtn) {
    modeBtn.addEventListener("click", function () {
      modeTarget = modeTarget > 0.5 ? 0 : 1;
      try {
        localStorage.setItem("shader-mode", modeTarget > 0.5 ? "dither" : "mesh");
      } catch (e) {}
      syncModeLabel();
      if (reducedMotion) {
        modeVal = modeTarget;
        draw();
      } else {
        start();
      }
    });
  }

  // Subtle cursor tracking
  window.addEventListener(
    "pointermove",
    function (e) {
      if (reducedMotion) return;
      var rect = canvas.getBoundingClientRect();
      if (e.clientY <= rect.bottom + 140) {
        mouseTarget.x = Math.max(0, Math.min(1, e.clientX / Math.max(window.innerWidth, 1)));
        mouseTarget.y = Math.max(0, Math.min(1, e.clientY / Math.max(rect.height, 1)));
      }
    },
    { passive: true }
  );

  // Pause when scrolled out of view
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
    });
    io.observe(canvas);
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && visible) start();
  });

  window.addEventListener("resize", function () {
    resize();
    draw();
  });

  resize();
  canvas.classList.add("is-ready");
  draw();
  if (!reducedMotion) start();
})();
