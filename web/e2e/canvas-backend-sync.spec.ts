import { expect, test, type Page } from "@playwright/test";

/**
 * 画布 ⇄ 后端联调验收：
 * - 画布数据可持久化到后端（编辑后防抖同步，可在后端 API 查到画布文档）；
 * - 刷新后不丢失；
 * - 清空本地存储（IndexedDB）后仍能从后端恢复 —— 证明数据真正落在后端而非本地缓存。
 *
 * 运行前提：真实 Go 后端在 8080，vite 以 MOCK_PORT=8080 启动使 /api/v1 代理到真实后端。
 */

const API = "http://localhost:8080/api/v1";
/** 与前端画布存储层一致的 IndexedDB 库名（web/src/stores/canvas 本地库），清库用。 */
const LOCAL_DB_NAME = "nova-canvas";
const email = `it-canvas-${Date.now()}@novacanvas.test`;
const password = "it-canvas-password-123";

let token = "";

test.beforeAll(async () => {
    const res = await fetch(`${API}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name: "IT Canvas" }),
    });
    let body = (await res.json().catch(() => ({}))) as { token?: string };
    if (!body.token) {
        const login = await fetch(`${API}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
        });
        body = (await login.json().catch(() => ({}))) as { token?: string };
    }
    token = body.token || "";
    expect(token, "backend should issue a token").toBeTruthy();
});

test.beforeEach(async ({ page }) => {
    await page.addInitScript(
        ([tok]) => {
            window.localStorage.setItem("nova_token", tok as string);
            window.localStorage.setItem("nova_onboarded", "1");
        },
        [token],
    );
    await page.setViewportSize({ width: 1280, height: 800 });
});

/** 轮询后端项目列表，直到出现画布内容包含指定标记的项目，返回其画布文档。 */
async function waitForBackendCanvas(marker: string, timeout = 15000): Promise<Record<string, unknown>> {
    const deadline = Date.now() + timeout;
    let last = "";
    while (Date.now() < deadline) {
        const res = await fetch(`${API}/projects?limit=100&offset=0`, { headers: { Authorization: `Bearer ${token}` } });
        const body = (await res.json()) as { projects?: Array<Record<string, unknown>> };
        for (const item of body.projects || []) {
            last = String(item.canvas_data || "");
            if (last.includes(marker)) return item;
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
    }
    throw new Error(`backend canvas never contained "${marker}"; last=${last.slice(0, 200)}`);
}

async function openNewCanvas(page: Page) {
    await page.goto("/canvas?mode=new");
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    const container = page.getByTestId("canvas-container");
    await expect(container).toBeVisible();
    return container;
}

test("画布数据持久化到后端，刷新与清空本地存储后均不丢失", async ({ page }) => {
    // 1. 新建画布 + 创建矩形图元
    await openNewCanvas(page);
    const rail = page.getByTestId("canvas-tool-rail");
    await rail.locator('[data-canvas-tool="rectangle"]').click();
    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    await expect(rectangle).toBeVisible();

    // 2. 防抖同步（1.2s）后，后端应能查到该图元
    const project = await waitForBackendCanvas('"type":"rectangle"');
    const remoteDoc = JSON.parse(String(project.canvas_data)) as { version: number; elements: Array<{ type: string }> };
    expect(remoteDoc.version).toBeGreaterThanOrEqual(1);
    expect(remoteDoc.elements.some((el) => el.type === "rectangle")).toBe(true);
    const remoteId = String(project.id);

    // 3. 普通刷新：数据不丢（本地或后端恢复均可）
    await page.reload();
    await expect(page.locator('[data-node-id^="rectangle-"]').first()).toBeVisible({ timeout: 10000 });

    // 4. 清空本地存储（localForage 的 IndexedDB 库）后再刷新：只能靠后端恢复
    await page.evaluate(([dbName]) => indexedDB.deleteDatabase(dbName as string), [LOCAL_DB_NAME]);
    await page.goto("/canvas");
    // 等待补拉完成：后端有内容但本地缺失的画布会在列表页本地重建
    await expect(page.locator("article")).toHaveCount(1, { timeout: 15000 });
    // 等待远端内容应用到重建的画布（卡片显示节点统计），避免点击后进入尚未应用的空画布。
    await expect(page.locator("article").first()).toContainText("1 个节点", { timeout: 15000 });
    await page.locator("article").first().click();
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    await expect(page.locator('[data-node-id^="rectangle-"]').first()).toBeVisible({ timeout: 15000 });

    // 5. 后端侧核对：文档版本随保存自增
    const res = await fetch(`${API}/projects/${remoteId}/canvas`, { headers: { Authorization: `Bearer ${token}` } });
    const doc = (await res.json()) as { version: number; elements: unknown[] };
    expect(res.ok).toBe(true);
    expect(doc.version).toBeGreaterThanOrEqual(remoteDoc.version);
    expect(doc.elements.length).toBeGreaterThan(0);
});
