import { expect, test, type Page } from "@playwright/test";

const CANVAS_STORE_DB = "nova-canvas";
const CANVAS_STORE_TABLE = "app_state";

/** 轮询 IndexedDB，直到画布持久化数据中出现目标标题（localforage 防抖写盘完成）。 */
async function waitForPersistedTitle(page: Page, title: string) {
    await expect
        .poll(
            async () =>
                page.evaluate(
                    async ({ dbName, storeName, needle }) => {
                        const db = await new Promise<IDBDatabase | null>((resolve) => {
                            const request = indexedDB.open(dbName);
                            request.onsuccess = () => resolve(request.result);
                            request.onerror = () => resolve(null);
                        });
                        if (!db || !db.objectStoreNames.contains(storeName)) {
                            db?.close();
                            return false;
                        }
                        try {
                            const values = await new Promise<unknown[]>((resolve) => {
                                const request = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
                                request.onsuccess = () => resolve(request.result as unknown[]);
                                request.onerror = () => resolve([]);
                            });
                            return JSON.stringify(values).includes(needle);
                        } finally {
                            db.close();
                        }
                    },
                    { dbName: CANVAS_STORE_DB, storeName: CANVAS_STORE_TABLE, needle: title },
                ),
            { timeout: 15000 },
        )
        .toBe(true);
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1280, height: 900 });
});

test("command center shows stats and supports canvas create, read, rename and delete", async ({ page }) => {
    await page.goto("/command-center");
    await expect(page.getByTestId("command-center")).toBeVisible();
    await expect(page.getByTestId("command-center").getByRole("heading", { level: 1, name: "指挥中心" })).toBeVisible();

    // 等待本地存储水合完成：初始无画布
    await expect(page.getByTestId("stat-canvas-count-value")).toHaveText("0");
    await expect(page.getByTestId("canvas-list")).toContainText("还没有画布");

    // 新建画布 → 进入画布页
    await page.getByTestId("command-center-create").click();
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);

    // 等待防抖写盘完成后回到指挥中心：列表 / 最近项目 / 统计卡片联动更新
    await waitForPersistedTitle(page, "无限画布 1");
    await page.goto("/command-center");
    await expect(page.getByTestId("stat-canvas-count-value")).toHaveText("1");
    await expect(page.getByTestId("recent-project")).toHaveCount(1);
    const row = page.getByTestId("canvas-row");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("无限画布 1");

    // 打开画布（读取）
    await row.getByTestId("canvas-open").click();
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    await page.goto("/command-center");
    await expect(page.getByTestId("canvas-row")).toContainText("无限画布 1");

    // 重命名（修改）
    await page
        .getByTestId("canvas-row")
        .getByRole("button", { name: /重命名/ })
        .click();
    await page.getByTestId("canvas-rename-input").fill("新品发布画布");
    await page.getByTestId("canvas-rename-save").click();
    await expect(page.getByTestId("canvas-row")).toContainText("新品发布画布");
    await expect(page.getByTestId("recent-project")).toContainText("新品发布画布");

    // 刷新后仍保持
    await waitForPersistedTitle(page, "新品发布画布");
    await page.reload();
    await expect(page.getByTestId("canvas-row")).toContainText("新品发布画布");

    // 搜索过滤
    await page.getByTestId("canvas-search").fill("不存在");
    await expect(page.getByTestId("canvas-list-empty")).toBeVisible();
    await page.getByTestId("canvas-search").fill("发布");
    await expect(page.getByTestId("canvas-row")).toHaveCount(1);

    // 删除（带确认弹窗）
    await page.getByTestId("canvas-row").getByRole("button", { name: /删除/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("删除画布");
    await dialog.getByRole("button", { name: "删除" }).click();
    await expect(page.getByTestId("stat-canvas-count-value")).toHaveText("0");
    await expect(page.getByTestId("canvas-list")).toContainText("还没有画布");
});
