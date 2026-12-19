if (process.platform === "android") {
  process.env.VK_ICD_FILENAMES =
    process.env.PREFIX + "/share/vulkan/icd.d/lvp_icd.aarch64.json";
  process.env.FLAGS =
    "--use-gl=angle --use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface --ignore-gpu-blocklist";
}
if (process.platform === "android")
  Object.defineProperty(process, "platform", { value: "linux" });
module.exports = () =>
  require("playwright-core").chromium.launch({
    executablePath:
      process.env.CHROME || process.env.PREFIX + "/bin/chromium-browser",
    args: [
      "--no-sandbox",
      "--disable-gpu-watchdog",
      ...(process.env.FLAGS?.split(" ") || []),
      "--enable-unsafe-swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
