(() => {
  const $ = (s) => document.querySelector(s);
  const form = $("#form");
  const status = $("#status");
  const btn = $("#convertBtn");

  function previewFile(input, img) {
    input?.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file || !img) return;
      const url = URL.createObjectURL(file);
      img.src = url;
    });
  }
  previewFile($("#logo"), $("#logoPreview"));
  previewFile($("#splashLogo"), $("#splashPreview"));
  $("#music")?.addEventListener("change", () => {
    const f = $("#music").files?.[0];
    $("#musicLabel").textContent = f ? f.name : "Default cyber chime · atau unggah MP3 sendiri";
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.className = "status mono";
    status.textContent = "Membangun APK WebView… ini bisa 1–3 menit.";
    btn.disabled = true;

    const fd = new FormData(form);
    try {
      const res = await fetch("/api/convert", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Gagal convert (HTTP ${res.status})`);
      }
      status.className = "status mono ok";
      status.textContent = `Selesai: ${data.appName} · mengunduh ${data.file}…`;
      // Auto download
      const a = document.createElement("a");
      a.href = data.downloadUrl;
      a.download = data.file;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      status.className = "status mono err";
      status.textContent = err.message || String(err);
    } finally {
      btn.disabled = false;
    }
  });

  // 3D-ish cyber particles + poly grid
  const canvas = $("#bg3d");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let w, h, dpr, t = 0;
  const nodes = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: Math.random() * 0.8 + 0.2,
    vx: (Math.random() - 0.5) * 0.00035,
    vy: (Math.random() - 0.5) * 0.00035,
  }));

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.width = innerWidth * dpr;
    h = canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
  }
  addEventListener("resize", resize);
  resize();

  function project(n) {
    const cx = w * 0.5, cy = h * 0.42;
    const scale = (0.55 + n.z * 0.9) * Math.min(w, h) * 0.45;
    return {
      x: cx + (n.x - 0.5) * scale * 1.6,
      y: cy + (n.y - 0.5) * scale,
      r: 1.5 * dpr + n.z * 2.5 * dpr,
    };
  }

  function frame() {
    t += 1;
    ctx.clearRect(0, 0, w, h);

    // radial glow
    const g = ctx.createRadialGradient(w * 0.5, h * 0.3, 0, w * 0.5, h * 0.4, Math.max(w, h) * 0.55);
    g.addColorStop(0, "rgba(14, 165, 233, 0.16)");
    g.addColorStop(0.45, "rgba(37, 99, 235, 0.06)");
    g.addColorStop(1, "rgba(2, 6, 23, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // rotating wire hex rings
    ctx.save();
    ctx.translate(w * 0.5, h * 0.38);
    for (let ring = 0; ring < 3; ring++) {
      const rad = (90 + ring * 55) * dpr;
      ctx.rotate((t * 0.002) * (ring % 2 ? -1 : 1));
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.12 - ring * 0.03})`;
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad * 0.55;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // nodes + links
    for (const n of nodes) {
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > 1) n.vx *= -1;
      if (n.y < 0 || n.y > 1) n.vy *= -1;
    }
    const pts = nodes.map(project);
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[i].x - pts[j].x;
        const dy = pts[i].y - pts[j].y;
        const dist = Math.hypot(dx, dy);
        if (dist < 140 * dpr) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.18 * (1 - dist / (140 * dpr))})`;
          ctx.lineWidth = dpr;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[j].x, pts[j].y);
          ctx.stroke();
        }
      }
    }
    for (const p of pts) {
      ctx.fillStyle = "rgba(125, 211, 252, 0.9)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(frame);
  }
  frame();
})();
