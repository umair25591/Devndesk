/* -------------------------------------------

Portfolio page (portfolio_website.html)
1. Hero: the words "OUR WORK" drawn with WebGL particles. The cursor pushes them away
   (they turn lime while moving) and they drift back into the letters.
2. Project cards: 3D tilt that follows the cursor.

------------------------------------------- */

(function () {
    "use strict";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- 1. hero particles ---------- */
    function initHero() {
        const hero = document.querySelector(".pf-hero");
        const canvas = hero && hero.querySelector(".pf-hero-canvas");
        if (!canvas) return;

        const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
        if (!gl) {
            hero.classList.add("pf-no-webgl"); // CSS shows the plain <h1> instead
            return;
        }

        const isSmall = window.innerWidth < 768;
        const config = {
            words: ["OUR\nWORK", "DEV N\nDESK"],
            particleCount: isSmall ? 10000 : 30000,
            mouseRadius: 0.12,
            forceMultiplier: 0.0012,
            returnSpeed: 0.006,
            damping: 0.94,
            wordInterval: 9000
        };

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const particles = new Float32Array(config.particleCount * 6); // x, y, baseX, baseY, vx, vy
        const positions = new Float32Array(config.particleCount * 2);
        const speeds = new Float32Array(config.particleCount);
        const mouse = { x: -10, y: -10 };
        let wordIndex = 0;
        let running = false;
        let visible = true;

        // shaders: white particles that glow lime (#D8FF36) while they move
        const vs = `
            attribute vec2 a_position;
            attribute float a_speed;
            uniform float u_size;
            varying float v_speed;
            void main() {
                gl_PointSize = u_size;
                gl_Position = vec4(a_position, 0.0, 1.0);
                v_speed = a_speed;
            }`;
        const fs = `
            precision mediump float;
            varying float v_speed;
            void main() {
                vec3 rest = vec3(0.93);
                vec3 lime = vec3(0.847, 1.0, 0.212);
                gl_FragColor = vec4(mix(rest, lime, clamp(v_speed, 0.0, 1.0)), 1.0);
            }`;

        function shader(type, src) {
            const sh = gl.createShader(type);
            gl.shaderSource(sh, src);
            gl.compileShader(sh);
            return sh;
        }
        const program = gl.createProgram();
        gl.attachShader(program, shader(gl.VERTEX_SHADER, vs));
        gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fs));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            hero.classList.add("pf-no-webgl");
            return;
        }
        gl.useProgram(program);

        const aPosition = gl.getAttribLocation(program, "a_position");
        const aSpeed = gl.getAttribLocation(program, "a_speed");
        const uSize = gl.getUniformLocation(program, "u_size");
        const positionBuffer = gl.createBuffer();
        const speedBuffer = gl.createBuffer();
        gl.clearColor(0, 0, 0, 1);

        // sample the pixels of the word, drawn in the site font, as target points (clip space)
        function wordPoints(text) {
            const w = canvas.width, h = canvas.height;
            const ctx = document.createElement("canvas").getContext("2d");
            ctx.canvas.width = w;
            ctx.canvas.height = h;
            const lines = text.split("\n");
            const size = Math.min(w / (isSmall ? 3.5 : 4.2), h / (lines.length * 1.25)); // "WORK" is about 3.2 x size wide
            ctx.font = `800 ${size}px Outfit, sans-serif`;
            ctx.fillStyle = "#fff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const lineHeight = size * 1.05;
            const top = h / 2 - (lineHeight * (lines.length - 1)) / 2;
            lines.forEach((line, i) => ctx.fillText(line, w / 2, top + i * lineHeight));

            const data = ctx.getImageData(0, 0, w, h).data;
            const step = Math.max(2, Math.round(3 * dpr));
            const points = [];
            for (let y = 0; y < h; y += step) {
                for (let x = 0; x < w; x += step) {
                    if (data[(y * w + x) * 4 + 3] > 128) points.push((x / w) * 2 - 1, (y / h) * -2 + 1);
                }
            }
            return points;
        }

        function setTargets(scatter) {
            const pts = wordPoints(config.words[wordIndex]);
            if (!pts.length) return;
            for (let i = 0; i < config.particleCount; i++) {
                const k = Math.floor(Math.random() * (pts.length / 2)) * 2;
                const o = i * 6;
                particles[o + 2] = pts[k];
                particles[o + 3] = pts[k + 1];
                if (scatter) {
                    particles[o] = pts[k] + (Math.random() - 0.5) * 0.6;
                    particles[o + 1] = pts[k + 1] + (Math.random() - 0.5) * 0.6;
                }
            }
        }

        function resize() {
            const rect = hero.getBoundingClientRect();
            canvas.width = Math.round(rect.width * dpr);
            canvas.height = Math.round(rect.height * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.uniform1f(uSize, 2 * dpr);
        }

        function step() {
            const r = config.mouseRadius;
            for (let i = 0; i < config.particleCount; i++) {
                const o = i * 6;
                let x = particles[o], y = particles[o + 1], vx = particles[o + 4], vy = particles[o + 5];
                const dx = mouse.x - x, dy = mouse.y - y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < r && dist > 0) {
                    const force = ((r - dist) / r) * config.forceMultiplier * 10;
                    vx -= (dx / dist) * force + dy * force * 0.6; // push away, with a little swirl
                    vy -= (dy / dist) * force - dx * force * 0.6;
                } else {
                    vx += (particles[o + 2] - x) * config.returnSpeed;
                    vy += (particles[o + 3] - y) * config.returnSpeed;
                }
                vx *= config.damping;
                vy *= config.damping;
                x += vx;
                y += vy;
                particles[o] = x; particles[o + 1] = y; particles[o + 4] = vx; particles[o + 5] = vy;
                positions[i * 2] = x;
                positions[i * 2 + 1] = y;
                speeds[i] = Math.sqrt(vx * vx + vy * vy) * 120;
            }
        }

        function draw() {
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
            gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
            gl.enableVertexAttribArray(aPosition);
            gl.bindBuffer(gl.ARRAY_BUFFER, speedBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, speeds, gl.DYNAMIC_DRAW);
            gl.vertexAttribPointer(aSpeed, 1, gl.FLOAT, false, 0, 0);
            gl.enableVertexAttribArray(aSpeed);
            gl.drawArrays(gl.POINTS, 0, config.particleCount);
        }

        function frame() {
            if (!running) return;
            step();
            draw();
            requestAnimationFrame(frame);
        }

        function start() {
            if (running || !visible || reduceMotion) return;
            running = true;
            requestAnimationFrame(frame);
        }

        // reduced motion: draw the word once, settled, and never animate
        function drawStill() {
            for (let i = 0; i < config.particleCount; i++) {
                const o = i * 6;
                particles[o] = particles[o + 2];
                particles[o + 1] = particles[o + 3];
                positions[i * 2] = particles[o];
                positions[i * 2 + 1] = particles[o + 1];
                speeds[i] = 0;
            }
            draw();
        }

        // pointer position in clip space, relative to the canvas (works while scrolled)
        hero.addEventListener("pointermove", (e) => {
            const rect = canvas.getBoundingClientRect();
            mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            mouse.y = ((e.clientY - rect.top) / rect.height) * -2 + 1;
        });
        hero.addEventListener("pointerleave", () => { mouse.x = mouse.y = -10; });

        // only animate while the hero is on screen
        new IntersectionObserver((entries) => {
            visible = entries[0].isIntersecting;
            if (visible) start(); else running = false;
        }).observe(hero);

        let resizeTimer;
        window.addEventListener("resize", () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                resize();
                setTargets(false);
                if (reduceMotion) drawStill();
            }, 200);
        });

        const fontReady = document.fonts ? document.fonts.load("800 100px Outfit") : Promise.resolve();
        fontReady.catch(() => {}).then(() => {
            resize();
            setTargets(true);
            if (reduceMotion) {
                drawStill();
                return;
            }
            start();
            setInterval(() => {
                if (!visible) return;
                wordIndex = (wordIndex + 1) % config.words.length;
                setTargets(false);
            }, config.wordInterval);
        });
    }

    /* ---------- 2. card tilt ---------- */
    function initCards() {
        if (reduceMotion || !window.matchMedia("(hover: hover)").matches) return;
        const maxAngle = 12;

        document.querySelectorAll(".pf-card").forEach((card) => {
            let target = { x: 0, y: 0 };
            let current = { x: 0, y: 0 };
            let animating = false;

            function tick() {
                current.x += (target.x - current.x) * 0.12;
                current.y += (target.y - current.y) * 0.12;
                card.style.setProperty("--ry", current.x.toFixed(2) + "deg");
                card.style.setProperty("--rx", current.y.toFixed(2) + "deg");
                if (Math.abs(target.x - current.x) > 0.01 || Math.abs(target.y - current.y) > 0.01) {
                    requestAnimationFrame(tick);
                } else {
                    animating = false;
                }
            }
            function kick() {
                if (!animating) {
                    animating = true;
                    requestAnimationFrame(tick);
                }
            }

            card.addEventListener("pointermove", (e) => {
                const r = card.getBoundingClientRect();
                const px = (e.clientX - r.left) / r.width - 0.5;
                const py = (e.clientY - r.top) / r.height - 0.5;
                target = { x: px * 2 * maxAngle, y: -py * 2 * maxAngle };
                kick();
            });
            card.addEventListener("pointerleave", () => {
                target = { x: 0, y: 0 };
                kick();
            });
        });
    }

    initHero();
    initCards();
})();
