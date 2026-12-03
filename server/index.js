/**
 * LuxiDev Apps Converter
 * Web → Android WebView APK (minSdk 22 / Android 5.1.1 → target 34+)
 */
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const fsp = require("fs/promises");
const { execFile } = require("child_process");
const { promisify } = require("util");
const { randomUUID } = require("crypto");

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const ASSETS = path.join(ROOT, "assets");
const TEMPLATE = path.join(ROOT, "android-template");
const WORK = path.join(ROOT, "work");
const OUTPUT = path.join(ROOT, "output");

const ANDROID_HOME = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || "/tmp/android-sdk";
const PORT = Number(process.env.PORT || 3080);

for (const dir of [WORK, OUTPUT]) {
  fs.mkdirSync(dir, { recursive: true });
}

const app = express();
app.set("trust proxy", true);
app.use(express.json({ limit: "2mb" }));
app.use(express.static(PUBLIC));
app.use("/brand", express.static(ASSETS));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

function safeName(name) {
  return String(name || "LuxiApp")
    .replace(/[^\w\s\-_.()+]/g, "")
    .trim()
    .slice(0, 40) || "LuxiApp";
}

function packageIdFromName(name) {
  const slug = String(name || "app")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 20) || "app";
  const suffix = randomUUID().replace(/-/g, "").slice(0, 8);
  return `com.luxidev.${slug}${suffix}`;
}

function normalizeUrl(url) {
  let u = String(url || "").trim();
  if (!u) throw new Error("Link website wajib diisi");
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const parsed = new URL(u);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("URL tidak valid");
    return parsed.toString();
  } catch {
    throw new Error("Format link website tidak valid");
  }
}

async function copyDir(src, dest) {
  await fsp.mkdir(dest, { recursive: true });
  const entries = await fsp.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "build" || entry.name === ".gradle" || entry.name === "local.properties") continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) await copyDir(s, d);
    else await fsp.copyFile(s, d);
  }
}

async function writePng(buffer, destPath, size) {
  await fsp.mkdir(path.dirname(destPath), { recursive: true });
  // Prefer ImageMagick convert when available
  const tmp = destPath + ".src";
  await fsp.writeFile(tmp, buffer);
  try {
    await execFileAsync("convert", [tmp, "-resize", `${size}x${size}`, destPath]);
  } catch {
    await fsp.copyFile(tmp, destPath);
  }
  try { await fsp.unlink(tmp); } catch { /* ignore */ }
}

async function buildApk({ appName, url, logoBuf, splashBuf, musicBuf }) {
  const jobId = randomUUID();
  const jobDir = path.join(WORK, jobId);
  await copyDir(TEMPLATE, jobDir);

  const pkg = packageIdFromName(appName);
  const displayName = safeName(appName);

  // local.properties
  await fsp.writeFile(path.join(jobDir, "local.properties"), `sdk.dir=${ANDROID_HOME.replace(/\\/g, "/")}\n`);

  // config + name
  await fsp.writeFile(
    path.join(jobDir, "app/src/main/assets/config.json"),
    JSON.stringify({ url, appName: displayName }, null, 2),
  );
  await fsp.writeFile(
    path.join(jobDir, "app/src/main/res/values/strings.xml"),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">${displayName.replace(/[&<>]/g, "")}</string>\n</resources>\n`,
  );

  // applicationId
  const gradlePath = path.join(jobDir, "app/build.gradle");
  let gradle = await fsp.readFile(gradlePath, "utf8");
  gradle = gradle.replace(/applicationId\s+"[^"]+"/, `applicationId "${pkg}"`);
  await fsp.writeFile(gradlePath, gradle);

  // icons / splash / music
  const logo = logoBuf && logoBuf.length ? logoBuf : await fsp.readFile(path.join(ASSETS, "logo-main.png"));
  const splash = splashBuf && splashBuf.length ? splashBuf : await fsp.readFile(path.join(ASSETS, "logo-splash.png"));
  const music = musicBuf && musicBuf.length ? musicBuf : await fsp.readFile(path.join(ASSETS, "splash-default.mp3"));

  await writePng(logo, path.join(jobDir, "app/src/main/res/mipmap-hdpi/ic_launcher.png"), 192);
  await writePng(splash, path.join(jobDir, "app/src/main/res/drawable/splash_logo.png"), 512);
  await fsp.writeFile(path.join(jobDir, "app/src/main/assets/splash.mp3"), music);

  // build
  const gradlew = path.join(jobDir, "gradlew");
  await fsp.chmod(gradlew, 0o755).catch(() => {});
  try {
    await execFileAsync("bash", [gradlew, "assembleRelease", "--no-daemon"], {
      cwd: jobDir,
      env: { ...process.env, ANDROID_HOME, ANDROID_SDK_ROOT: ANDROID_HOME },
      timeout: 300000,
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch (error) {
    const detail = (error.stderr || error.stdout || error.message || "").toString().slice(-4000);
    throw new Error(`Build APK gagal. Pastikan Android SDK tersedia.\n${detail}`);
  }

  const apkSrc = path.join(jobDir, "app/build/outputs/apk/release/app-release.apk");
  if (!fs.existsSync(apkSrc)) {
    // some agp names
    const alt = path.join(jobDir, "app/build/outputs/apk/release/app-release-unsigned.apk");
    if (fs.existsSync(alt)) {
      // shouldn't happen with signingConfig
    }
    throw new Error("File APK tidak ditemukan setelah build");
  }

  const outName = `${displayName.replace(/\s+/g, "_")}_${jobId.slice(0, 8)}.apk`;
  const outPath = path.join(OUTPUT, outName);
  await fsp.copyFile(apkSrc, outPath);

  // cleanup job dir async
  fsp.rm(jobDir, { recursive: true, force: true }).catch(() => {});

  return { outName, outPath, packageId: pkg, appName: displayName, url };
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    app: "LuxiDev Apps Converter",
    minSdk: 22,
    android: "5.1.1 – 14/15 (target 34)",
    sdk: fs.existsSync(ANDROID_HOME),
  });
});

app.post(
  "/api/convert",
  upload.fields([
    { name: "logo", maxCount: 1 },
    { name: "splashLogo", maxCount: 1 },
    { name: "music", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const appName = safeName(req.body?.appName);
      const url = normalizeUrl(req.body?.url);
      const logoBuf = req.files?.logo?.[0]?.buffer;
      const splashBuf = req.files?.splashLogo?.[0]?.buffer || logoBuf;
      const musicBuf = req.files?.music?.[0]?.buffer;

      const result = await buildApk({ appName, url, logoBuf, splashBuf, musicBuf });
      res.json({
        ok: true,
        file: result.outName,
        downloadUrl: `/api/download/${encodeURIComponent(result.outName)}`,
        packageId: result.packageId,
        appName: result.appName,
        url: result.url,
      });
    } catch (error) {
      console.error("[convert]", error);
      res.status(500).json({ ok: false, error: error.message || String(error) });
    }
  },
);

app.get("/api/download/:file", (req, res) => {
  const name = path.basename(req.params.file);
  const filePath = path.join(OUTPUT, name);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "File tidak ditemukan" });
  res.download(filePath, name);
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(PUBLIC, "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`LuxiDev Apps Converter → http://localhost:${PORT}`);
  console.log(`ANDROID_HOME=${ANDROID_HOME} exists=${fs.existsSync(ANDROID_HOME)}`);
});
