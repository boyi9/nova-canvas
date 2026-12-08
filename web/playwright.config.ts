import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "./e2e",
    // 视觉回归用例单独用 playwright.visual.config.ts 运行，需先生成基线，排除在默认功能 E2E 之外。
    testIgnore: ["**/visual/**"],
    timeout: 60000,
    expect: { timeout: 10000 },
    fullyParallel: false,
    reporter: [["list"]],
    use: {
        baseURL: "http://localhost:4173",
        headless: true,
    },
    webServer: {
        command: "npx vite --host 127.0.0.1 --port 4173 --strictPort",
        url: "http://localhost:4173",
        reuseExistingServer: false,
        timeout: 120000,
    },
});
