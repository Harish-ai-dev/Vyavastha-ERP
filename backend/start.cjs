/**
 * Vyavastha ERP - Backend Uvicorn Runner for PM2 (Windows & Linux compatible)
 */
const fs = require("fs");
const { spawn } = require("child_process");
const path = require("path");

const isWin = process.platform === "win32";
const venvPython = path.join(
  __dirname,
  "venv",
  isWin ? "Scripts" : "bin",
  isWin ? "python.exe" : "python"
);
const pythonCmd = fs.existsSync(venvPython) ? venvPython : (isWin ? "python" : "python3");
const args = ["-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "20203"];

const child = spawn(pythonCmd, args, {
  cwd: __dirname,
  stdio: "inherit",
  shell: false,
  windowsHide: true,
  env: {
    ...process.env,
    PYTHONUNBUFFERED: "1"
  }
});

const cleanup = (code) => {
  if (child && !child.killed) {
    try {
      child.kill("SIGTERM");
    } catch {
      // Process already exited
    }
  }
  process.exit(code || 0);
};

process.on("SIGINT", () => cleanup(0));
process.on("SIGTERM", () => cleanup(0));
child.on("exit", (code) => process.exit(code || 0));
child.on("error", (err) => {
  console.error("[Vyavastha Backend PM2 Runner] Failed to start Python:", err);
  process.exit(1);
});
