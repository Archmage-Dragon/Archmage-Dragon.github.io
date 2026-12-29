
      (function () {
        const p = Hark.data("rotation-data"), GM = p.G * p.M * p.Msun, rt = GM / p.alpha / p.kpc;
        const rs = []; for (let r = p.rmin; r <= p.rmax + 1e-9; r += p.step) rs.push(+r.toFixed(2));
        const vN = (r) => Math.sqrt(GM / (r * p.kpc)) / 1000, vV = (r) => Math.sqrt(GM / (r * p.kpc) + p.alpha) / 1000, flat = Math.sqrt(p.alpha) / 1000;
        new Chart(document.getElementById("rotation"), {
          type: "line",
          data: {
            datasets: [
              { label: "VGUFT", data: rs.map((r) => ({ x: r, y: vV(r) })) },
              { label: "Newton only", data: rs.map((r) => ({ x: r, y: vN(r) })) },
              { label: "Transition r_t", type: "scatter", data: [{ x: rt, y: vV(rt), label: "r_t ≈ " + rt.toFixed(1) + " kpc" }], pointRadius: 5, backgroundColor: "var(--chart-ink)", borderColor: "var(--chart-ink)" },
              { label: "√α = " + Math.round(flat) + " km/s", data: [{ x: p.rmin, y: flat }, { x: p.rmax, y: flat }], borderColor: "var(--chart-reference)", borderDash: [3, 4], borderWidth: 1, pointRadius: 0 },
            ],
          },
          options: {
            scales: {
              x: { type: "linear", min: 0, max: p.rmax, title: { display: true, text: "Radius from centre (kpc)" } },
              y: { min: 0, title: { display: true, text: "Circular speed (km/s)" } },
            },
            plugins: {
              datalabels: { ...Hark.labels.names, display: (c) => c.datasetIndex === 2 },
              tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${Math.round(c.parsed.y)} km/s at ${c.parsed.x.toFixed(1)} kpc` } },
            },
          },
        });
      })();
    