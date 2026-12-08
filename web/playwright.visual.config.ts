import { defineConfig } from "@playwright/test";

/**
 * 视觉回归配置：单独目录、单独基线，默认功能 E2E 不包含，需先 `pnpm test:visual -- --update-snapshots` 生成基线。
 */
export default defineConfig({
    testDir: "./e2e/visual",
    timeout: 60000,
    expect: { timeout: 10000 },
    fullyParallel: false,
    reporter: [["list"]],
    // 原型像素比对对环境字体/抗锯齿敏感，给小容差；1:1 严格比对应在锁定渲染环境时用 0 容差。
    snapshotDir: "./e2e/visual/__screenshots__",
    use: {
        baseURL: "http://localhost:4173",
        headless: true,
        viewport: { width: 1280, height: 900 },
        screenshot: "off",
    },
    webServer: {
        command: "npx vite --host 127.0.0.1 --port 4173 --strictPort",
        url: "http://localhost:4173",
        reuseExistingServer: false,
        timeout: 120000,
    },
});
