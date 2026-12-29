
      (function () {
        const NS = "http://www.w3.org/2000/svg", $ = (id) => document.getElementById(id);
        const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; };
        const MU = 4e-7 * Math.PI, BUB = 50, PMAX = 70, BCRIT = 13.0, PDYN = 0.85, PFLUX = 1.0;
        const S = { rpm: 50000, B: 50 };
        const stage = () => (S.rpm <= 0 ? 0 : S.rpm < 50000 ? 1 : S.B >= BUB ? 3 : 2);
        const fmt = (n) => n.toLocaleString("en-US");
        const sig = (x) => (x === 0 ? "0" : x >= 100 ? fmt(Math.round(x)) : x >= 0.01 ? x.toFixed(x >= 10 ? 1 : 2) : x.toExponential(1));
        const dynAt = () => PDYN * (S.rpm / 50000) ** 2;

        /* ---- sound: soundtrack + UI effects ---- */
        const bgm = $("bgm"), vol = $("vol"), hint = document.querySelector(".x-hint");
        let on = false, ac = null, fr = 0, lastHum = 0;
        const ramp = (to, ms, done) => {
          cancelAnimationFrame(fr);
          const v0 = bgm.volume, t0 = performance.now();
          const f = (n) => { const k = Math.min(1, (n - t0) / ms); bgm.volume = v0 + (to - v0) * k; if (k < 1) fr = requestAnimationFrame(f); else if (done) done(); };
          fr = requestAnimationFrame(f);
        };
        const ui = () => { $("snd").setAttribute("aria-pressed", on); $("sndbox").classList.toggle("is-open", on); if (hint) hint.textContent = on ? "♪ Sound on" : "♪ Tap for sound"; };
        let retry = null;
        const unretry = () => { if (retry) { document.removeEventListener("pointerdown", retry, true); document.removeEventListener("keydown", retry, true); retry = null; } };
        /* must run synchronously inside the user's tap: play first, nothing awaited before it */
        function start() {
          cancelAnimationFrame(fr);
          bgm.muted = false;
          const target = +vol.value;
          if (bgm.paused || bgm.volume < 0.15) try { bgm.volume = Math.min(0.15, target); } catch (e) {}
          let p; try { p = bgm.play(); } catch (e) {}
          try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume(); } catch (e) {}
          if (p && p.catch) p.then(unretry, () => {
            if (!on || retry) return;
            retry = (e) => { if (e.target.closest && e.target.closest("[data-snd],#vol")) return; unretry(); if (on && bgm.paused) start(); };
            document.addEventListener("pointerdown", retry, true); document.addEventListener("keydown", retry, true);
          });
          ramp(target, 2500);
        }
        function sound(want) {
          on = want;
          ui();
          if (on) start();
          else { unretry(); ramp(0, 1500, () => { if (!on) bgm.pause(); }); }
        }
        document.querySelectorAll("[data-snd]").forEach((b) => b.addEventListener("click", () => sound(!(on && !bgm.paused))));
        vol.addEventListener("input", () => vol.setAttribute("aria-valuetext", Math.round(+vol.value * 100) + " percent"));
        vol.addEventListener("input", () => { if (on) { cancelAnimationFrame(fr); bgm.volume = +vol.value; if (bgm.paused) start(); } });
        /* shared FX bus: dry + convolver reverb (2.5 s decaying-noise IR) into a gentle compressor */
        let busIn = null;
        const bus = () => {
          if (busIn) return busIn;
          const comp = ac.createDynamicsCompressor();
          comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.25;
          comp.connect(ac.destination);
          const len = Math.floor(ac.sampleRate * 2.5), ir = ac.createBuffer(2, len, ac.sampleRate);
          for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
          const cv = ac.createConvolver(), wet = ac.createGain(), dry = ac.createGain();
          cv.buffer = ir; wet.gain.value = 0.32; dry.gain.value = 0.85;
          busIn = ac.createGain();
          busIn.connect(dry).connect(comp); busIn.connect(cv).connect(wet).connect(comp);
          return busIn;
        };
        const env = (g, t, peak, att, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
        const osc = (type, f0, f1, t, dur, peak, att = 0.005) => {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
          env(g, t, peak, att, dur); o.connect(g).connect(bus()); o.start(t); o.stop(t + dur + 0.05);
          return o;
        };
        const fm = (c0, c1, ratio, i0, i1, t, dur, peak, att) => {
          const o = osc("sine", c0, c1, t, dur, peak, att), m = ac.createOscillator(), mg = ac.createGain();
          m.frequency.setValueAtTime(c0 * ratio, t); m.frequency.exponentialRampToValueAtTime(c1 * ratio, t + dur);
          mg.gain.setValueAtTime(c0 * i0, t); mg.gain.exponentialRampToValueAtTime(Math.max(1, c1 * i1), t + dur);
          m.connect(mg).connect(o.frequency); m.start(t); m.stop(t + dur + 0.05);
        };
        const nz = (t, dur, type, f0, f1, q, peak, att) => {
          const b = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
          s.buffer = b; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
          env(g, t, peak, att, dur); s.connect(f).connect(g).connect(bus()); s.start(t);
        };
        const duck = () => {
          if (!on) return;
          cancelAnimationFrame(fr);
          bgm.volume = +vol.value * 0.7;
          setTimeout(() => { if (on) ramp(+vol.value, 400); }, 800);
        };
        const SFX = {
          blip: (t) => { osc("sine", 1320, 760, t, 0.16, 0.06, 0.003); osc("sine", 1329, 768, t, 0.16, 0.05, 0.003); osc("sine", 5280, 5310, t + 0.02, 0.3, 0.01, 0.01); osc("triangle", 3960, 3990, t + 0.04, 0.32, 0.006, 0.01); },
          lock: (t) => { nz(t, 1, "bandpass", 250, 5200, 2.5, 0.14, 0.7); fm(180, 760, 2, 3, 0.4, t, 0.95, 0.05, 0.5); },
          boom: (t) => {
            duck();
            osc("sine", 60, 35, t, 1.5, 0.4, 0.01);
            nz(t, 0.55, "lowpass", 2400, 180, 0.7, 0.16, 0.004);
            fm(880, 880, 1.4, 5, 0.15, t + 0.06, 1.8, 0.035, 0.004);
            fm(1318, 1318, 1.4, 3, 0.1, t + 0.14, 1.5, 0.02, 0.004);
          },
          hum: (t) => {
            const o = ac.createOscillator(), bp = ac.createBiquadFilter(), tr = ac.createGain(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
            o.type = "sawtooth"; o.frequency.value = 55; bp.type = "bandpass"; bp.frequency.value = 230; bp.Q.value = 3;
            tr.gain.value = 0.6; l.frequency.value = 9; lg.gain.value = 0.4; l.connect(lg).connect(tr.gain);
            env(g, t, 0.22, 0.06, 0.6); o.connect(bp).connect(tr).connect(g).connect(bus());
            o.start(t); l.start(t); o.stop(t + 0.65); l.stop(t + 0.65);
          },
        };
        const sfx = (k) => { if (on && ac && ac.state === "running") try { SFX[k](ac.currentTime + 0.01); } catch (e) {} };

        /* intro gate removed Dec 29, 2026: the site opens straight to the content */
        /* ---- reading progress ---- */
        const bar = $("progress");
        let pq = 0;
        const prog = () => { pq = 0; const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = "scaleX(" + (h > 0 ? Math.min(1, scrollY / h) : 0).toFixed(4) + ")"; };
        addEventListener("scroll", () => { if (!pq) pq = requestAnimationFrame(prog); }, { passive: true });
        addEventListener("resize", prog);
        prog();

        /* ---- simulator ---- */
        const offs = [-150, -116, -84, -56, -32, -12, 12, 32, 56, 84, 116, 150];
        const lines = offs.map(() => el("path", { class: "x-flow" }, $("sim-lines")));
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * 2 * Math.PI, f = i % 2 ? 0.9 : 0.74;
          el("circle", { cx: (180 + Math.cos(a) * 88 * f).toFixed(1), cy: (150 + Math.sin(a) * 112 * f).toFixed(1), r: 2.2 }, $("sim-lat"));
        }
        const draw = (s) => offs.forEach((d, k) => {
          const p = [];
          for (let y = 0; y <= 280; y += 10) {
            const w = 88 * Math.sqrt(Math.max(0, 1 - ((y - 150) / 112) ** 2));
            p.push((180 + Math.sign(d) * Math.sqrt(d * d + (s * (w + 4)) ** 2)).toFixed(1) + "," + y);
          }
          lines[k].setAttribute("d", "M" + p.join(" L"));
        });
        const TXT = [
          ["Cold", "The mercury is cold and still. The river flows straight through the craft."],
          ["Plasma spinning", "Below 50,000 RPM the core has not passed Ω_c: no vortex lattice nucleates."],
          ["Vacuum lattice forms", "Ω ≥ 50,000 RPM exceeds Ω_c: a vortex lattice nucleates. The bubble closes when the pinch reaches 50 T."],
          ["Bubble closed", "One field, three jobs: the pinch confines the plasma, keeps the shear layer laminar and holds the Avatar Bubble. The river flows around the separatrix; inside, g_int ≡ 0."],
        ];
        let lastS = -1;
        function update() {
          const st = stage(), pb = (S.B * S.B) / (2 * MU) / 1e9, dyn = dynAt();
          const red = st === 3 ? 89 * (0.5 + 0.5 * Math.min(1, Math.max(0, ((S.B - BUB) / (PMAX - BUB) + (S.rpm - 50000) / 10000) / 2))) : 0, w = 100 - red;
          $("o-rpm").textContent = fmt(S.rpm) + " RPM";
          $("o-b").textContent = S.B.toFixed(1) + " T";
          $("i-rpm").setAttribute("aria-valuetext", fmt(S.rpm) + " RPM");
          $("i-b").setAttribute("aria-valuetext", S.B.toFixed(1) + " tesla");
          $("r-pb").textContent = pb.toFixed(2) + " GPa";
          $("r-ratio").textContent = (pb / PFLUX).toFixed(2);
          $("r-ch").textContent = S.B >= BCRIT ? "Pass" : "Fail";
          const gp = (x) => (x >= 0.1 || x === 0 ? sig(x) + " GPa" : sig(x * 1000) + " MPa");
          $("r-wall").textContent = S.rpm === 0 ? "Idle" : (pb >= dyn ? "Safe" : "Breach") + " · " + gp(pb) + " vs " + gp(dyn);
          $("r-w").textContent = Math.round(w) + "%";
          const warn = $("sim-warn");
          warn.hidden = !(S.rpm > 0 && S.B < BCRIT);
          warn.textContent = "Chandrasekhar check fails: pinch " + S.B.toFixed(1) + " T is below the source's B_crit ≈ 13.0 T for ΔU ≈ 2,000 m/s.";
          if (st !== lastS) {
            $("sim-stage").textContent = "Stage " + st + " · " + TXT[st][0];
            $("sim-msg").textContent = TXT[st][1];
            $("sim-tag").textContent = TXT[st][0];
            draw(st === 3 ? 1 : st === 2 ? 0.4 : 0);
            $("sim-lat").style.opacity = st >= 2 ? 1 : 0;
            $("sim-half").style.opacity = st === 2 ? 1 : 0;
            $("sim-bub").style.opacity = st === 3 ? 1 : 0;
            document.querySelectorAll(".x-track li").forEach((li, i) => li.classList.toggle("is-on", i <= st));
            if (lastS >= 0) { if (st >= 2 && lastS < 2) sfx("lock"); if (st === 3) sfx("boom"); }
            lastS = st;
            base();
          }
          $("sim-craft").style.transform = "translateY(" + (st === 3 ? -6 - (10 * red) / 89 : 0) + "px)";
          const sp = Math.min(S.rpm, 60000) / 60000;
          $("sim-core").style.fillOpacity = S.rpm > 0 ? 0.2 + 0.4 * sp : 0.08;
          const ring = $("sim-ring");
          ring.style.display = S.rpm > 0 ? "" : "none";
          ring.style.animationDuration = (1.6 - 1.35 * sp).toFixed(2) + "s";
        }
        const iR = $("i-rpm"), iB = $("i-b");
        let raf = 0;
        const set = (r, b) => { S.rpm = r; S.B = b; iR.value = r; iB.value = b; update(); };
        const stop = () => { cancelAnimationFrame(raf); raf = 0; };
        iR.addEventListener("input", () => { stop(); S.rpm = +iR.value; update(); });
        iB.addEventListener("input", () => { stop(); S.B = +iB.value; update(); });
        $("sim-reset").addEventListener("click", () => { stop(); set(0, 0); });
        $("sim-src").addEventListener("click", () => { stop(); set(50000, 50); });
        $("sim-auto").addEventListener("click", () => {
          stop();
          if (RM) return set(60000, 70);
          const t0 = performance.now();
          const step = (now) => {
            const t = Math.min(1, (now - t0) / 7000);
            const r = Math.round((60000 * Math.min(1, t / 0.55)) / 500) * 500;
            const b = Math.round((t < 0.55 ? (15 * t) / 0.55 : 15 + (55 * (t - 0.55)) / 0.45) * 2) / 2;
            set(r, b);
            raf = t < 1 ? requestAnimationFrame(step) : 0;
          };
          raf = requestAnimationFrame(step);
        });
        $("base-close").addEventListener("click", () => { stop(); set(60000, 70); });

        /* ---- cutaway ---- */
        const P = [
          ["Crew", "Crew compartment", "Sits inside the closed bubble, where the interior g → 0: the crew feels no acceleration.", 180, 80],
          ["Quartz column", "Fused-quartz amphora-venturi column", "A waisted fused-quartz column on the axis that shapes and guides the plasma flow through the core.", 180, 112],
          ["Plasma", "Mercury / 1% barium plasma", "Cold Penning-ionized mercury seeded with barium, conducting at σ ≥ 10⁶ S/m, so magnets can spin it.", 158, 140],
          ["Cylinders", "Counter-rotating cylinders", "Layers spun in opposite directions; magnetic tension keeps their shear layers smooth.", 222, 140],
          ["Pinch coils", "50–70 T pinch coils", "The theta-pinch, P_B ≈ 1.0–1.9 GPa. One field, three jobs: it confines the plasma (1.0–1.9 GPa ≥ 0.85 GPa), exceeds the 13.0 T Chandrasekhar criterion and closes the bubble by stress balance (~50 T).", 120, 140],
          ["Cathode–anode", "Cathode–anode column", "The axial electrode pair that sets the radial field E_r driving the spin.", 180, 162],
          ["48-sector base", "48-sector base", "Wedge-shaped asymmetric capacitors under the hull. Fired in groups, they steer the bubble.", 180, 192],
          ["Marx generator", "Marx pulse generator", "About 100 kW of pulsed high voltage for the base plates.", 76, 148],
          ["Turboshaft APU", "Turboshaft APU", "Primary onboard power: with the Marx generator, 450 kW gross; about 312 kW Ohmic to the core.", 273, 147],
          ["Casimir cells", "Casimir cells", "Proposed cavities for long-duration energy recapture, not primary power.", 308, 130],
        ];
        const mks = [], btns = [];
        function pick(i) {
          mks.forEach((m, k) => m.classList.toggle("is-on", k === i));
          btns.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
          $("part-n").textContent = "Part " + (i + 1) + " of 10";
          $("part-t").textContent = P[i][1];
          $("part-d").textContent = P[i][2];
        }
        P.forEach((p, i) => {
          const g = el("g", { class: "x-mk", "aria-hidden": "true" }, $("cut-mk"));
          el("circle", { cx: p[3], cy: p[4], r: 10 }, g);
          el("text", { x: p[3], y: p[4] + 4, "text-anchor": "middle" }, g).textContent = i + 1;
          g.addEventListener("click", () => { pick(i); sfx("blip"); });
          mks.push(g);
          const b = document.createElement("button");
          b.type = "button"; b.className = "btn"; b.textContent = i + 1 + " " + p[0];
          b.addEventListener("click", () => { pick(i); sfx("blip"); });
          $("cut-btns").appendChild(b); btns.push(b);
        });
        pick(0);

        /* ---- base ---- */
        const F = new Array(48).fill(false), secs = [], ang = (i) => (i * 2 * Math.PI) / 48 - Math.PI / 2;
        const pt = (a, r) => (180 + Math.cos(a) * r).toFixed(1) + "," + (120 + Math.sin(a) * r).toFixed(1);
        for (let i = 0; i < 48; i++) {
          const a0 = ang(i) - Math.PI / 48, a1 = ang(i) + Math.PI / 48;
          const s = el("path", { class: "x-sec", d: `M${pt(a0, 26)} L${pt(a0, 92)} A92,92 0 0 1 ${pt(a1, 92)} L${pt(a1, 26)} A26,26 0 0 0 ${pt(a0, 26)} Z` }, $("base-sec"));
          s.addEventListener("click", () => { F[i] = !F[i]; dir(null); base(); sfx("blip"); fire(); });
          secs.push(s);
        }
        const D = [["NW", -135], ["N", -90], ["NE", -45], ["W", 180], ["Off", null], ["E", 0], ["SW", 135], ["S", 90], ["SE", 45]];
        const cb = D.map(([n, deg]) => {
          const b = document.createElement("button");
          b.type = "button"; b.className = "btn"; b.textContent = n;
          b.setAttribute("aria-label", deg === null ? "Stop firing" : "Move " + n);
          b.addEventListener("click", () => {
            for (let i = 0; i < 48; i++) {
              const back = ((deg + 180) * Math.PI) / 180, d = Math.atan2(Math.sin(ang(i) - back), Math.cos(ang(i) - back));
              F[i] = deg !== null && Math.abs(d) < 0.41;
            }
            dir(deg === null ? null : n); base(); fire();
          });
          $("base-comp").appendChild(b);
          return b;
        });
        const fire = () => { const n = performance.now(); if (stage() === 3 && F.some(Boolean) && n - lastHum > 400) { lastHum = n; sfx("hum"); } };
        const dir = (n) => cb.forEach((b) => b.setAttribute("aria-pressed", b.textContent === n));
        const HEAD = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
        function base() {
          const on = stage() === 3;
          let fx = 0, fy = 0, n = 0;
          const puffs = $("base-puff");
          puffs.innerHTML = "";
          F.forEach((f, i) => {
            secs[i].classList.toggle("is-on", f);
            if (!f) return;
            n++; fx -= Math.cos(ang(i)); fy -= Math.sin(ang(i));
            if (!on) {
              const c = el("circle", { class: "x-puff", r: 4, cx: pt(ang(i), 98).split(",")[0], cy: pt(ang(i), 98).split(",")[1] }, puffs);
              c.style.setProperty("--dx", (Math.cos(ang(i)) * 18).toFixed(1) + "px");
              c.style.setProperty("--dy", (Math.sin(ang(i)) * 18).toFixed(1) + "px");
              c.style.animationDelay = ((i % 4) * 0.25).toFixed(2) + "s";
            }
          });
          const m = Math.hypot(fx, fy), k = Math.min(1, m / 7), ar = $("base-arrow");
          ar.style.visibility = m > 0.05 ? "visible" : "hidden";
          ar.setAttribute("x2", (180 + (fx / (m || 1)) * (30 + 60 * k)).toFixed(1));
          ar.setAttribute("y2", (120 + (fy / (m || 1)) * (30 + 60 * k)).toFixed(1));
          ar.style.opacity = on ? 1 : 0.35;
          ar.setAttribute("stroke-dasharray", on ? "none" : "4 4");
          $("base-g").style.transform = on && m > 0.05 ? `translate(${((fx / m) * 16 * k).toFixed(1)}px,${((fy / m) * 16 * k).toFixed(1)}px)` : "";
          $("base-tag").textContent = n === 0 ? "" : on ? "Bubble up: propellantless vectoring" : "No bubble: just ionic discharge, no lift or vectoring";
          $("base-stage").textContent = on ? "Bubble closed" : "Bubble open (stage " + stage() + ")";
          $("base-close").hidden = on;
          const h = HEAD[((Math.round(Math.atan2(fy, fx) / (Math.PI / 4)) % 8) + 8) % 8];
          $("base-read").textContent = n === 0 ? "No sectors fired." : n + " of 48 sectors fired · net thrust " + Math.round(k * 100) + "% of a full 7-sector burst" + (m > 0.05 ? " · heading " + h : " · balanced, no net push") + (on ? "" : " · no motion");
        }
        update();
      })();
    