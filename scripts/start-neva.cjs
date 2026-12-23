const { spawn } = require("node:child_process");
const { networkInterfaces } = require("node:os");
const { setTimeout: delay } = require("node:timers/promises");

const addresses = Object.values(networkInterfaces())
  .flat()
  .filter(
    (ip) =>
      ip.family === "IPv4" &&
      !ip.internal &&
      !ip.address.startsWith("169.254."),
  )
  .map((ip) => ip.address);
const lan = addresses.includes(process.env.NEVA_LAN_IP)
  ? process.env.NEVA_LAN_IP
  : addresses.length === 1
    ? addresses[0]
    : undefined;

async function ready(host) {
  try {
    const response = await fetch(`http://${host}:8787/api/me`, {
      signal: AbortSignal.timeout(1500),
    });
    return (
      response.status === 401 &&
      (await response.json()).message === "Vui lòng đăng nhập lại."
    );
  } catch {
    return false;
  }
}

let backend;
async function start() {
  if (!(await ready("127.0.0.1"))) {
    backend = spawn(
      process.execPath,
      [
        "--env-file-if-exists=.env",
        "--env-file-if-exists=.env.risk.local",
        "server/index.js",
        "--web",
      ],
      { stdio: "inherit", env: { ...process.env, NEVA_LAN_IP: lan || "" } },
    );
    for (let i = 0; i < 40 && !(await ready("127.0.0.1")); i++) {
      if (backend.exitCode !== null)
        throw Error("Không thể khởi động máy chủ NEVA.");
      await delay(250);
    }
    if (!(await ready("127.0.0.1")))
      throw Error("NEVA chưa phản hồi trên cổng 8787.");
  }
  if (!lan || !(await ready(lan))) {
    console.warn(
      "Kiểm tra NEVA_LAN_IP trong .env.mobile.local để kết nối điện thoại.",
    );
  }
  const expo = spawn(
    process.execPath,
    [require.resolve("expo/bin/cli"), "start", ...process.argv.slice(2)],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        ...(lan && { REACT_NATIVE_PACKAGER_HOSTNAME: lan }),
      },
    },
  );
  expo.once("exit", (code) => {
    backend?.kill();
    process.exitCode = code ?? 0;
  });
}
start().catch((error) => {
  backend?.kill();
  console.error(error.message);
  process.exitCode = 1;
});
