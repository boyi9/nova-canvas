import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 端到端全链路验收（真实 Go 后端 + Postgres + Vite 代理）：
 *  登录(注册) → 创建画布 → 编辑 → AI 辅助（智能关联 / 爆款裂变 / AI 模型对话）→ 保存（后端可查 + 刷新恢复 + 清库恢复）→ 分享基础流程。
 *
 * 运行前提：
 *  - Go 后端 :8080 已启动（Postgres 可用；无外部 AI Key 时走 mock/模板，不依赖外网）；
 *  - `MOCK_PORT=8080 pnpm exec playwright test e2e/full-flow.spec.ts`（vite 把 /api/v1 代理到真实后端）；
 *  - 分享步骤的 /api/collab/** 由测试内 page.route 打桩：仓库内协作服务是 Python 演示服务
 *    （独立进程 :8000、令牌体系与 Go JWT 不兼容、vite 无 /api/collab 代理），详见 docs/full-flow-e2e.md。
 */

const API_BASE = process.env.E2E_API_BASE || "http://localhost:8080";
const API = `${API_BASE}/api/v1`;

type Json = Record<string, any>;

async function backend(token: string, path: string): Promise<Json> {
    const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
    return (await res.json()) as Json;
}

async function waitForStableBox(page: Page, container: Locator) {
    let previous = await container.boundingBox();
    for (let i = 0; i < 40; i += 1) {
        await page.waitForTimeout(100);
        const next = await container.boundingBox();
        if (next && previous && Math.abs(next.width - previous.width) < 0.5 && Math.abs(next.height - previous.height) < 0.5) return next;
        previous = next;
    }
    return previous;
}

async function viewportState(page: Page) {
    const layer = page.getByTestId("canvas-world-layer");
    return {
        x: Number(await layer.getAttribute("data-viewport-x")),
        y: Number(await layer.getAttribute("data-viewport-y")),
        k: Number(await layer.getAttribute("data-viewport-k")),
    };
}

async function pageToWorld(page: Page, point: { x: number; y: number }) {
    const container = await page.getByTestId("canvas-container").boundingBox();
    if (!container) throw new Error("canvas container is not visible");
    const viewport = await viewportState(page);
    return { x: (point.x - container.x - viewport.x) / viewport.k, y: (point.y - container.y - viewport.y) / viewport.k };
}

async function createNodeAt(page: Page, x: number, y: number, type: string) {
    await page.mouse.dblclick(x, y);
    const menu = page.getByTestId("canvas-node-create-menu");
    await expect(menu).toBeVisible();
    await menu.locator(`[data-node-type="${type}"]`).first().click();
    await expect(menu).toBeHidden();
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem("nova_onboarded", "1"));
    await page.setViewportSize({ width: 1600, height: 900 });
});

test("全链路：登录→创建画布→编辑→AI辅助→保存→分享基础流程", async ({ page, context }) => {
    test.setTimeout(240_000);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    const unique = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const displayName = `E2E 用户 ${unique}`;
    const email = `e2e-${unique}@novacanvas.test`;
    const password = "e2e-password-123";

    // ───────────── 1. 登录（注册新账号）─────────────
    await page.goto("/login");
    await page.getByTestId("login-mode-toggle").click();
    await page.getByTestId("login-name").fill(displayName);
    await page.getByTestId("login-email").fill(email);
    await page.getByTestId("login-password").fill(password);
    await page.getByTestId("login-submit").click();

    await expect(page).not.toHaveURL(/\/login/, { timeout: 15000 });
    await expect(page.getByTestId("user-menu-trigger")).toBeVisible({ timeout: 15000 });
    const token = await page.evaluate(() => localStorage.getItem("nova_token"));
    expect(token, "登录后应写入 nova_token").toBeTruthy();
    const storedUser = await page.evaluate(() => JSON.parse(localStorage.getItem("nova-workbench-user") || "{}")?.state?.user);
    expect(storedUser?.email, "用户信息应持久化（邮箱）").toBe(email);
    expect(storedUser?.name, "用户信息应持久化（昵称）").toBe(displayName);

    // 用户信息正常展示：顶栏用户菜单
    await page.getByTestId("user-menu-trigger").click();
    await expect(page.getByTestId("user-menu-name")).toHaveText(displayName);
    await expect(page.getByTestId("user-menu-email")).toHaveText(email);
    await page.keyboard.press("Escape");

    // ───────────── 2. 创建画布 ─────────────
    await page.goto("/canvas?mode=new");
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/, { timeout: 15000 });
    const container = page.getByTestId("canvas-container");
    await expect(container).toBeVisible({ timeout: 15000 });
    const localId = /\/canvas\/([^/?]+)/.exec(page.url())?.[1] || "";
    expect(localId, "画布 URL 应包含本地项目 id").toBeTruthy();
    await waitForStableBox(page, container);

    // 后端项目映射（同步层首次 ensureBackendProject 为异步）
    let remoteId = "";
    await expect
        .poll(
            async () => {
                const map = await page.evaluate(() => JSON.parse(localStorage.getItem("nova-canvas:backend_sync:v1") || "{}"));
                remoteId = (map as Record<string, string>)[localId] || "";
                return remoteId;
            },
            { timeout: 20000 },
        )
        .toBeTruthy();
    const projects = await backend(token!, "/projects?limit=100&offset=0");
    expect(
        (projects.projects as Json[]).some((item) => item.id === remoteId),
        "后端应已创建对应画布项目",
    ).toBe(true);

    // ───────────── 3. 编辑：建矩形 → 属性面板改位置/宽度/填充 ─────────────
    const rail = page.getByTestId("canvas-tool-rail");
    await expect(rail).toBeVisible();
    const panel = page.getByTestId("canvas-property-panel");
    if ((await panel.count()) === 0) {
        await rail.locator('[data-canvas-tool="toggle-property-panel"]').click();
        await expect(panel).toBeVisible();
        await waitForStableBox(page, container);
    }

    await rail.locator('[data-canvas-tool="rectangle"]').click();
    const rectangle = page.locator('[data-node-id^="rectangle-"]').first();
    await expect(rectangle).toHaveCount(1);
    const rectBox = await rectangle.boundingBox();
    expect(rectBox).not.toBeNull();
    await page.mouse.click(rectBox!.x + rectBox!.width / 2, rectBox!.y + rectBox!.height / 2);
    await expect(panel.locator('[data-testid="property-position-x"]')).toBeVisible();

    const k = (await viewportState(page)).k;
    const beforeBox = await rectangle.boundingBox();
    const worldBefore = await pageToWorld(page, { x: beforeBox!.x, y: beforeBox!.y });
    const xInput = panel.locator('[data-testid="property-position-x"]');
    await xInput.fill(String(Math.round(worldBefore.x + 80)));
    await xInput.press("Enter");
    await expect
        .poll(
            async () => {
                const after = await rectangle.boundingBox();
                return after ? Math.abs(after.x - beforeBox!.x - 80 * k) : Number.POSITIVE_INFINITY;
            },
            { timeout: 5000 },
        )
        .toBeLessThan(2);

    const widthInput = panel.locator('[data-testid="property-size-x"]');
    await widthInput.fill("400");
    await widthInput.press("Enter");
    await expect
        .poll(
            async () => {
                const after = await rectangle.boundingBox();
                return after ? Math.abs(after.width - 400 * k) : Number.POSITIVE_INFINITY;
            },
            { timeout: 5000 },
        )
        .toBeLessThan(2);

    await panel.getByTestId("property-fill-color-trigger").click();
    await page.getByRole("button", { name: "#22c55e" }).click();
    await expect(rectangle.locator('svg[data-shape-kind="rect"] rect[data-shape-part="outline"]')).toHaveAttribute("fill", "#22c55e");
    await page.keyboard.press("Escape");

    // ───────────── 4. 编辑：双击建两个文本节点，@提及触发「智能关联」─────────────
    const box = await waitForStableBox(page, container);
    expect(box).not.toBeNull();
    await createNodeAt(page, box!.x + box!.width * 0.25, box!.y + box!.height * 0.72, "text");
    const textNodes = page.locator('[data-node-id^="text-"]');
    await expect(textNodes).toHaveCount(1);
    await createNodeAt(page, box!.x + box!.width * 0.72, box!.y + box!.height * 0.72, "text");
    await expect(textNodes).toHaveCount(2);

    const mentionNode = textNodes.last();
    await mentionNode.dblclick();
    const textarea = mentionNode.locator("textarea");
    await expect(textarea).toBeVisible();
    await textarea.fill("@文本 e2e 引用");
    await textarea.press("Escape");
    await expect(mentionNode.getByText("@文本 e2e 引用")).toBeVisible();

    await page.getByRole("button", { name: "智能关联" }).click();
    await expect(page.locator('path[data-connection-id^="autolink-"]')).toHaveCount(1);

    // ───────────── 5. AI 辅助：爆款裂变（模板生成 → 全部落到画布）─────────────
    const textCountBefore = await textNodes.count();
    await page.getByRole("button", { name: "爆款裂变" }).click();
    const fissionDialog = page.getByRole("dialog", { name: "爆款裂变" });
    await expect(fissionDialog).toBeVisible();
    await fissionDialog.getByPlaceholder("输入爆款素材 / 参考文案").fill("夏季冰丝防晒衣");
    await fissionDialog.getByRole("button", { name: "生成变体" }).click();
    await expect(fissionDialog.getByText("【变体1】").first()).toBeVisible({ timeout: 15000 });
    await fissionDialog.getByRole("button", { name: "全部生成到画布" }).click();
    await expect(fissionDialog).toBeHidden();
    await expect(textNodes).toHaveCount(textCountBefore + 10);

    // ───────────── 6. AI 辅助：AI 模型对话（无 Key 时走离线 mock 供应商）─────────────
    await page.getByRole("button", { name: "AI 模型对话" }).click();
    const chatDialog = page.getByRole("dialog", { name: "AI 模型对话" });
    await expect(chatDialog).toBeVisible();
    await chatDialog.getByPlaceholder("输入消息，Enter 发送，Shift+Enter 换行").fill("e2e 你好");
    const chatResponse = page.waitForResponse((response) => response.url().includes("/api/v1/ai/chat") && response.request().method() === "POST");
    await chatDialog.getByRole("button", { name: "发送" }).click();
    expect((await chatResponse).ok(), "AI 对话接口应成功（离线 mock）").toBe(true);
    await expect(chatDialog.getByText("e2e 你好").first()).toBeVisible();
    await expect(chatDialog.getByText(/\[mock\]/).first()).toBeVisible({ timeout: 15000 });
    await page.keyboard.press("Escape");
    await expect(chatDialog).toBeHidden();

    // ───────────── 7. 保存：防抖同步（1.2s）后后端可查到完整画布 ─────────────
    const expectedNodes = await page.locator("[data-node-id]").count();
    expect(expectedNodes, "应为 1 矩形 + 2 文本 + 10 裂变文本 = 13 个节点").toBe(13);

    let canvasDoc: Json | null = null;
    await expect
        .poll(
            async () => {
                try {
                    canvasDoc = await backend(token!, `/projects/${remoteId}/canvas`);
                } catch {
                    canvasDoc = null;
                }
                return Array.isArray(canvasDoc?.elements) ? (canvasDoc!.elements as Json[]).length : 0;
            },
            { timeout: 25000 },
        )
        .toBe(expectedNodes);

    const doc = canvasDoc!;
    expect(doc.version, "后端画布文档版本应 ≥ 1").toBeGreaterThanOrEqual(1);
    const elements = doc.elements as Json[];
    const savedRect = elements.find((el) => el.type === "rectangle");
    expect(savedRect, "后端应保存矩形节点").toBeTruthy();
    expect(savedRect!.width, "矩形宽度应保存为 400").toBe(400);
    expect((savedRect!.metadata || {}).fill, "矩形填充应保存为 #22c55e").toBe("#22c55e");
    expect(
        elements.some((el) => el.type === "text" && String((el.metadata || {}).content || "").includes("@文本 e2e 引用")),
        "后端应保存带 @提及的文本节点",
    ).toBe(true);
    expect(Array.isArray(doc.connections) && (doc.connections as Json[]).some((conn) => String(conn.id).startsWith("autolink-")), "后端应保存智能关联连线").toBe(true);

    // ───────────── 8. 保存：刷新页面后完整恢复 ─────────────
    await page.reload();
    await expect(page.getByTestId("canvas-container")).toBeVisible({ timeout: 15000 });
    await expect(page.locator("[data-node-id]")).toHaveCount(expectedNodes, { timeout: 15000 });
    await expect(page.locator('path[data-connection-id^="autolink-"]')).toHaveCount(1);
    await expect(page.locator('[data-node-id^="rectangle-"]')).toHaveCount(1);
    await expect(page.getByText("@文本 e2e 引用").first()).toBeVisible();

    // ───────────── 9. 保存：清空本地存储（IndexedDB）后仅靠后端恢复 ─────────────
    await page.evaluate(() => indexedDB.deleteDatabase("nova-canvas"));
    await page.goto("/canvas");
    await expect(page.locator("article")).toHaveCount(1, { timeout: 20000 });
    await expect(page.locator("article").first()).toContainText(`${expectedNodes} 个节点`, { timeout: 20000 });
    await page.locator("article").first().click();
    await expect(page).toHaveURL(/\/canvas\/[^/?]+/);
    await expect(page.getByTestId("canvas-container")).toBeVisible({ timeout: 15000 });
    await expect(page.locator("[data-node-id]")).toHaveCount(expectedNodes, { timeout: 15000 });
    await expect(page.locator('path[data-connection-id^="autolink-"]')).toHaveCount(1);

    // ───────────── 10. 分享基础流程：团队协作 → 分享链接 → 创建 → 复制 → 撤销 ─────────────
    // 协作服务是 Python 演示服务（未接入 Go JWT / vite 代理），此处打桩 /api/collab/** 驱动真实 UI 流程。
    let shares: Json[] = [];
    const collabCalls: Array<{ method: string; path: string; body?: Json }> = [];
    await page.route("**/api/collab/**", async (route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname.replace(/^\/api\/collab/, "");
        const method = request.method();
        let body: Json | undefined;
        try {
            body = request.postDataJSON() as Json;
        } catch {
            body = undefined;
        }
        collabCalls.push({ method, path, body });
        const json = (data: unknown) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(data) });
        if (method === "GET" && path.endsWith("/members/me")) return json({ user_id: "u-e2e-owner", role: "owner" });
        if (method === "GET" && path.endsWith("/members")) return json({ members: [{ user_id: "u-e2e-owner", role: "owner" }], total: 1 });
        if (method === "GET" && path.endsWith("/shares")) return json({ shares, total: shares.length });
        if (method === "POST" && path.endsWith("/shares")) {
            const share = { share_id: "shr_e2e", permission: "viewer", created_by: "u-e2e-owner", created_at: Math.floor(Date.now() / 1000), expires_at: null, revoked: false, view_count: 0 };
            shares = [share];
            return json({ share_id: share.share_id, token: "tok_e2e", permission: "viewer", url: "/share/tok_e2e", expires_at: null });
        }
        if (method === "DELETE" && /\/shares\/[^/]+$/.test(path)) {
            shares = shares.map((item) => ({ ...item, revoked: true }));
            return json({ message: "Share link revoked" });
        }
        if (method === "GET" && path.endsWith("/versions")) return json({ versions: [], total: 0 });
        if (method === "GET" && path.endsWith("/approvals")) return json({ approvals: [], total: 0 });
        if (method === "GET" && path.endsWith("/schedules")) return json({ schedules: [], total: 0, now: 0 });
        return json({});
    });

    await page.getByRole("button", { name: "打开画布菜单" }).click();
    await page.getByRole("menuitem", { name: "团队协作" }).click();
    const collab = page.getByRole("dialog", { name: "团队协作" });
    await expect(collab).toBeVisible();
    await collab.getByRole("tab", { name: /分享链接/ }).click();
    await expect(collab.getByText("任何持有链接的人可访问，谨慎分享")).toBeVisible();
    await collab.getByRole("button", { name: "创建链接" }).click();

    // 创建后列表出现分享链接（URL 展示用 share_id），请求体为 viewer 权限。
    await expect(collab.locator("code").filter({ hasText: "/share/shr_e2e" })).toBeVisible({ timeout: 10000 });
    const createCall = collabCalls.find((call) => call.method === "POST" && call.path.endsWith("/shares"));
    expect(createCall?.body, "创建分享链接的请求体").toEqual({ permission: "viewer" });
    await expect(collab.getByText("访问 0 次")).toBeVisible();

    // 创建后自动复制分享 URL（返回的 url 为 /share/<token>）；如浏览器拒绝剪贴板则出现“复制失败”回退弹窗。
    const clipboard = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
    if (!clipboard.includes("/share/tok_e2e")) {
        const fallback = page.getByRole("dialog", { name: "复制失败" });
        await expect(fallback).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(fallback).toBeHidden();
    }

    // 撤销分享链接 → 列表显示已撤销，且发出 DELETE 请求。
    await collab.getByRole("button", { name: "撤销 shr_e2e" }).click();
    await expect(collab.getByText("已撤销")).toBeVisible({ timeout: 10000 });
    expect(
        collabCalls.some((call) => call.method === "DELETE" && call.path.endsWith("/shares/shr_e2e")),
        "撤销应发出 DELETE /shares/shr_e2e",
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(collab).toBeHidden();
});
