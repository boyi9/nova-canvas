import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { App, Checkbox, Popconfirm, Tabs } from "antd";
import { AlertTriangle, Download, Puzzle, RefreshCw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogHeader, DialogTitle, UIButton, UICallout, UIInput, UISwitch, UITextarea } from "@/components/ui";
import { canvasThemes } from "@/lib/canvas-theme";
import { installPluginFromUrl, setPluginEnabled, uninstallPlugin, updatePlugin } from "@/lib/canvas/plugin-loader";
import { loadIframePluginFromUrl, subscribeAllPluginEvents, getIframePlugin, runIframeScript, type PluginEvent } from "@/lib/canvas/plugin-iframe-loader";
import { useSandboxPanelStore } from "@/stores/canvas/use-sandbox-panel-store";
import { fetchOfficialPlugins, hasUpgrade, type OfficialPluginEntry } from "@/lib/canvas/plugin-registry";
import { useThemeStore } from "@/stores/use-theme-store";
import { usePluginStore, type InstalledPlugin } from "@/stores/canvas/use-plugin-store";

// 生图脚本可调用的能力选项（声明式勾选，安装时写入 manifest.capabilities）。
const SCRIPT_CAPABILITY_OPTIONS = [
    { label: "canvas:read", value: "canvas:read" },
    { label: "canvas:write", value: "canvas:write" },
    { label: "ai:generate", value: "ai:generate" },
    { label: "ui:render", value: "ui:render" },
    { label: "storage:read", value: "storage:read" },
    { label: "storage:write", value: "storage:write" },
];

export function CanvasPluginManagerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { t } = useTranslation();
    const theme = canvasThemes[useThemeStore((state) => state.theme)];
    const { message } = App.useApp();
    const plugins = usePluginStore((state) => state.plugins);
    const [url, setUrl] = useState("");
    const [installing, setInstalling] = useState(false);
    const [sandbox, setSandbox] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    // 实时显示沙箱插件通过 app.emit 回传的事件。
    const [events, setEvents] = useState<Array<{ key: number; pluginId: string; event: PluginEvent; at: number }>>([]);
    const eventIdRef = useRef(0);

    const [official, setOfficial] = useState<OfficialPluginEntry[]>([]);
    const [loadingOfficial, setLoadingOfficial] = useState(false);
    const [officialError, setOfficialError] = useState<string | null>(null);

    // 生图脚本（沙箱）状态：源码 / URL / 名称 / 申请能力 / 运行中。
    const [scriptName, setScriptName] = useState("");
    const [scriptSource, setScriptSource] = useState("");
    const [scriptUrl, setScriptUrl] = useState("");
    const [scriptCaps, setScriptCaps] = useState<string[]>(["canvas:read", "canvas:write", "ai:generate", "ui:render"]);
    const [scriptRunning, setScriptRunning] = useState(false);

    const scriptExamples = [
        { label: `${t("canvas.plugins.scriptExample")}：批量主图生成`, url: "/plugins/scripts/batch-main-image.js" },
        { label: `${t("canvas.plugins.scriptExample")}：参考图编辑`, url: "/plugins/scripts/reference-edit.js" },
        { label: `${t("canvas.plugins.scriptExample")}：多模型对比`, url: "/plugins/scripts/multi-model-compare.js" },
    ];

    const loadExample = async (url: string) => {
        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const text = await res.text();
            setScriptSource(text);
            setScriptName(url.split("/").pop()?.replace(/\.js$/, "") || "script");
            message.success(t("canvas.plugins.scriptLoadUrl"));
        } catch (error) {
            message.error(t("canvas.plugins.installFailed", { error: error instanceof Error ? error.message : String(error) }));
        }
    };

    const handleRunScript = async () => {
        const source = scriptSource.trim();
        if (!source) {
            message.warning(t("canvas.plugins.scriptNoSource"));
            return;
        }
        const name = scriptName.trim() || "script";
        const id = `script:${name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
        setScriptRunning(true);
        try {
            await runIframeScript({ id, name, source, capabilities: scriptCaps, url: scriptUrl.trim() || undefined });
            message.success(t("canvas.plugins.scriptLoaded", { name }));
        } catch (error) {
            message.error(t("canvas.plugins.installFailed", { error: error instanceof Error ? error.message : String(error) }));
        } finally {
            setScriptRunning(false);
        }
    };

    const recordById = useMemo(() => new Map(plugins.map((item) => [item.id, item])), [plugins]);
    const localPlugins = useMemo(() => plugins.filter((item) => item.local), [plugins]);
    const thirdPartyPlugins = useMemo(() => plugins.filter((item) => !item.local && !item.official), [plugins]);

    const loadOfficial = useCallback(async () => {
        setLoadingOfficial(true);
        setOfficialError(null);
        try {
            setOfficial(await fetchOfficialPlugins());
        } catch (error) {
            setOfficialError(error instanceof Error ? error.message : String(error));
        } finally {
            setLoadingOfficial(false);
        }
    }, []);

    // Fetch the official registry when opening the panel, but only if it has not been loaded yet.
    useEffect(() => {
        if (open && official.length === 0 && !loadingOfficial && !officialError) void loadOfficial();
    }, [open, official.length, loadingOfficial, officialError, loadOfficial]);

    // 订阅沙箱插件事件回传，展示在第三方插件页的实时事件面板。
    useEffect(() => {
        if (!open) return;
        const unsub = subscribeAllPluginEvents((pluginId, ev) => {
            setEvents((prev) => {
                const next = [...prev, { key: eventIdRef.current++, pluginId, event: ev, at: Date.now() }];
                return next.length > 30 ? next.slice(next.length - 30) : next;
            });
        });
        return unsub;
    }, [open]);

    const handleInstallUrl = async () => {
        const target = url.trim();
        if (!target) return;
        setInstalling(true);
        try {
            if (sandbox) {
                // Untrusted source runs inside an iframe sandbox; URL must return a JSON envelope.
                const plugin = await loadIframePluginFromUrl(target);
                message.success(t("canvas.plugins.installedPlugin", { name: plugin.id }));
            } else {
                const plugin = await installPluginFromUrl(target);
                message.success(t("canvas.plugins.installedPlugin", { name: plugin.name }));
            }
            setUrl("");
        } catch (error) {
            message.error(t("canvas.plugins.installFailed", { error: error instanceof Error ? error.message : String(error) }));
        } finally {
            setInstalling(false);
        }
    };

    const handleInstallOfficial = async (entry: OfficialPluginEntry) => {
        setBusyId(entry.id);
        try {
            const plugin = await installPluginFromUrl(entry.url, { official: true });
            message.success(t("canvas.plugins.installed", { name: plugin.name }));
        } catch (error) {
            message.error(t("canvas.plugins.installFailed", { error: error instanceof Error ? error.message : String(error) }));
        } finally {
            setBusyId(null);
        }
    };

    const runOnPlugin = async (record: InstalledPlugin, action: () => Promise<void>, successText: string) => {
        setBusyId(record.id);
        try {
            await action();
            message.success(successText);
        } catch (error) {
            message.error(`${error instanceof Error ? error.message : String(error)}`);
        } finally {
            setBusyId(null);
        }
    };

    // Installed plugin actions: enable toggle plus update/uninstall for non-local plugins.
    // Highlight the update action when a newer remote version is available.
    const installedControls = (record: InstalledPlugin, upgradable = false) => (
        <>
            <UISwitch checked={record.enabled} disabled={busyId === record.id} onCheckedChange={(checked) => runOnPlugin(record, () => setPluginEnabled(record, checked), t(checked ? "canvas.plugins.enabled" : "canvas.plugins.disabled"))} />
            {!record.local && (
                <>
                    <UIButton
                        variant={upgradable ? "primary" : "ghost"}
                        size="xs"
                        leadingIcon={<RefreshCw className="size-3.5" />}
                        loading={busyId === record.id}
                        title={t(upgradable ? "canvas.plugins.upgradeAvailable" : "canvas.plugins.updateFromSource")}
                        onClick={() =>
                            runOnPlugin(
                                record,
                                async () => {
                                    if (record.sandbox) await loadIframePluginFromUrl(record.url, { bustCache: true });
                                    else await updatePlugin(record);
                                },
                                t("canvas.plugins.updated"),
                            )
                        }
                        aria-label={t(upgradable ? "canvas.plugins.upgradeAvailable" : "canvas.plugins.updateFromSource")}
                    />
                    <Popconfirm title={t("canvas.plugins.uninstallTitle")} okText={t("canvas.plugins.uninstall")} cancelText={t("canvas.editors.cancel")} onConfirm={() => uninstallPlugin(record.id)}>
                        <UIButton variant="ghost" size="xs" className="text-destructive" leadingIcon={<Trash2 className="size-4" />} title={t("canvas.plugins.uninstall")} />
                    </Popconfirm>
                </>
            )}
        </>
    );

    // Add a green dot at the icon's top-right corner when an update is available.
    // A card-colored box shadow separates the dot visually from the icon.
    const withUpgradeDot = (icon: ReactNode) => (
        <span className="relative inline-flex">
            {icon}
            <span className="absolute -right-1 -top-1 size-2 rounded-full" style={{ background: "#22c55e", boxShadow: `0 0 0 2px ${theme.node.fill}` }} title={t("canvas.plugins.newVersion")} />
        </span>
    );

    const versionTag = (version: string) => (
        <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px]" style={{ background: theme.toolbar.activeBg, color: theme.node.muted }}>
            v{version}
        </span>
    );

    const emptyHint = (text: string) => (
        <div className="py-10 text-center text-sm" style={{ color: theme.node.muted }}>
            {text}
        </div>
    );

    // Shared plugin row: icon, title with name and version, description, and actions.
    const row = (key: string, icon: ReactNode, name: string, version: string, subtitle: string | undefined, right: ReactNode) => (
        <div key={key} className="flex items-center gap-3 rounded-xl border px-3 py-2.5" style={{ borderColor: theme.node.stroke, background: theme.node.fill }}>
            <span className="grid size-9 shrink-0 place-items-center rounded-lg text-base" style={{ background: theme.toolbar.activeBg, color: theme.node.muted }}>
                {icon}
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2 text-sm font-medium" style={{ color: theme.node.text }}>
                    <span className="truncate">{name}</span>
                    {versionTag(version)}
                </div>
                {subtitle ? (
                    <div className="mt-0.5 truncate text-xs" style={{ color: theme.node.muted }}>
                        {subtitle}
                    </div>
                ) : null}
            </div>
            {right}
        </div>
    );

    const officialTab = (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <div className="text-xs" style={{ color: theme.node.muted }}>
                    {t("canvas.plugins.officialDescription")}
                </div>
                <UIButton size="xs" variant="ghost" leadingIcon={<RefreshCw className={`size-3.5 ${loadingOfficial ? "animate-spin" : ""}`} />} onClick={loadOfficial} disabled={loadingOfficial}>
                    {t("canvas.plugins.refresh")}
                </UIButton>
            </div>
            {officialError ? (
                <div className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: theme.node.stroke, color: theme.node.muted }}>
                    {t("canvas.plugins.loadFailed", { error: officialError })}
                </div>
            ) : loadingOfficial && official.length === 0 ? (
                emptyHint(t("canvas.plugins.loadingOfficial"))
            ) : official.length === 0 ? (
                emptyHint(t("canvas.plugins.noOfficial"))
            ) : (
                <div className="thin-scrollbar max-h-[46vh] space-y-2 overflow-auto">
                    {official.map((entry) => {
                        const record = recordById.get(entry.id);
                        // Show the update dot and highlight the action when the remote version is newer.
                        const upgradable = Boolean(record && hasUpgrade(record.version, entry.version));
                        const icon = entry.icon || <Puzzle className="size-4" />;
                        return row(
                            entry.id,
                            upgradable ? withUpgradeDot(icon) : icon,
                            entry.name,
                            // Show local and remote versions in the title so the update target is explicit.
                            upgradable && record ? `${record.version} → ${entry.version}` : entry.version,
                            entry.description,
                            record ? (
                                installedControls(record, upgradable)
                            ) : (
                                <UIButton size="sm" leadingIcon={<Download className="size-3.5" />} loading={busyId === entry.id} onClick={() => handleInstallOfficial(entry)}>
                                    {t("canvas.plugins.install")}
                                </UIButton>
                            ),
                        );
                    })}
                </div>
            )}
        </div>
    );

    const localTab = (
        <div className="thin-scrollbar max-h-[52vh] space-y-2 overflow-auto">{localPlugins.map((record) => row(record.id, <Puzzle className="size-4" />, record.name, record.version, record.description || record.url, installedControls(record)))}</div>
    );

    const formatPayload = (payload?: unknown): string => {
        if (payload == null) return "";
        if (typeof payload === "string") return " — " + payload;
        if (typeof payload === "object") {
            const obj = payload as Record<string, unknown>;
            if (typeof obj.summary === "string") return " — " + obj.summary;
            try {
                const s = JSON.stringify(payload);
                return " — " + (s.length > 120 ? s.slice(0, 120) + "…" : s);
            } catch {
                return "";
            }
        }
        return " — " + String(payload);
    };

    const thirdPartyTab = (
        <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs" style={{ color: theme.node.muted }}>
                <UISwitch checked={sandbox} onCheckedChange={setSandbox} />
                <span title={t("canvas.plugins.sandboxHint")}>{t("canvas.plugins.sandbox")}</span>
            </div>
            <div className="flex gap-2">
                <UIInput placeholder={t("canvas.plugins.urlPlaceholder")} value={url} onChange={(event) => setUrl(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void handleInstallUrl()} />
                <UIButton leadingIcon={<Puzzle className="size-4" />} loading={installing} onClick={handleInstallUrl}>
                    {t("canvas.plugins.install")}
                </UIButton>
            </div>
            <div className="thin-scrollbar max-h-[42vh] space-y-2 overflow-auto">
                {thirdPartyPlugins.length === 0
                    ? emptyHint(t("canvas.plugins.noThirdParty"))
                    : thirdPartyPlugins.map((record) => row(record.id, <Puzzle className="size-4" />, record.name, record.version, record.description || record.url, installedControls(record)))}
            </div>
            <div className="space-y-1.5 rounded-lg border px-3 py-2" style={{ borderColor: theme.node.stroke, background: theme.node.fill }}>
                <div className="flex items-center justify-between">
                    <span className="text-xs font-medium" style={{ color: theme.node.text }}>
                        {t("canvas.plugins.events")}
                    </span>
                    {events.length > 0 && (
                        <UIButton size="xs" variant="ghost" onClick={() => setEvents([])}>
                            {t("canvas.plugins.eventsClear")}
                        </UIButton>
                    )}
                </div>
                <div className="thin-scrollbar max-h-[16vh] space-y-1 overflow-auto">
                    {events.length === 0
                        ? emptyHint(t("canvas.plugins.eventsEmpty"))
                        : events
                              .slice()
                              .reverse()
                              .map((e) => (
                                  <div key={e.key} className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: theme.node.stroke, color: theme.node.muted }}>
                                      <span className="font-medium" style={{ color: theme.node.text }}>
                                          {recordById.get(e.pluginId)?.name ?? e.pluginId}
                                      </span>
                                      <span> · {e.event.type}</span>
                                      <span>{formatPayload(e.event.payload)}</span>
                                  </div>
                              ))}
                </div>
            </div>
        </div>
    );

    const scriptTab = (
        <div className="space-y-3">
            <div className="text-xs" style={{ color: theme.node.muted }}>
                {t("canvas.plugins.scriptDescription")}
            </div>
            <div className="flex gap-2">
                <UIInput placeholder={t("canvas.plugins.scriptUrl")} value={scriptUrl} onChange={(event) => setScriptUrl(event.target.value)} />
                <UIButton variant="soft" disabled={!scriptUrl.trim()} onClick={() => void loadExample(scriptUrl.trim())} leadingIcon={<Download className="size-4" />}>
                    {t("canvas.plugins.scriptLoadUrl")}
                </UIButton>
            </div>
            <UIInput placeholder={t("canvas.plugins.scriptName")} value={scriptName} onChange={(event) => setScriptName(event.target.value)} />
            <UITextarea placeholder={t("canvas.plugins.scriptSourcePlaceholder")} value={scriptSource} onChange={(event) => setScriptSource(event.target.value)} rows={8} className="font-mono" />
            <div>
                <div className="mb-1 text-xs" style={{ color: theme.node.muted }}>
                    {t("canvas.plugins.scriptCapabilities")}
                </div>
                <Checkbox.Group value={scriptCaps} onChange={(value) => setScriptCaps(value as string[])} options={SCRIPT_CAPABILITY_OPTIONS} />
            </div>
            <div className="flex flex-wrap gap-2">
                {scriptExamples.map((example) => (
                    <UIButton key={example.url} size="xs" variant="soft" onClick={() => void loadExample(example.url)}>
                        {example.label}
                    </UIButton>
                ))}
            </div>
            <UIButton block loading={scriptRunning} onClick={handleRunScript} leadingIcon={<Puzzle className="size-4" />}>
                {t("canvas.plugins.scriptRun")}
            </UIButton>
            <div className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: theme.node.stroke, background: theme.node.fill, color: theme.node.muted }}>
                {t("canvas.plugins.scriptHint")}
            </div>
        </div>
    );

    const panels = useSandboxPanelStore((s) => s.panels);
    const panelTab = (
        <div className="thin-scrollbar max-h-[52vh] space-y-2 overflow-auto">
            {Object.keys(panels).length === 0
                ? emptyHint(t("canvas.plugins.panelEmpty"))
                : Object.entries(panels).map(([pluginId, view]) => {
                      const name = recordById.get(pluginId)?.name ?? pluginId;
                      return (
                          <div key={pluginId} className="rounded-lg border px-3 py-2" style={{ borderColor: theme.node.stroke, background: theme.node.fill }}>
                              <div className="text-sm font-medium" style={{ color: theme.node.text }}>
                                  {view.title || name}
                              </div>
                              {view.description ? (
                                  <div className="mt-0.5 text-xs" style={{ color: theme.node.muted }}>
                                      {view.description}
                                  </div>
                              ) : null}
                              {view.image ? <img src={view.image} alt={view.title || name} className="mt-2 max-h-44 rounded-lg border" style={{ borderColor: theme.node.stroke }} /> : null}
                              {view.actions && view.actions.length > 0 ? (
                                  <div className="mt-2 flex flex-wrap gap-2">
                                      {view.actions.map((a) => (
                                          <UIButton
                                              key={a.id}
                                              size="sm"
                                              variant={a.kind === "primary" ? "primary" : "soft"}
                                              onClick={() => {
                                                  void getIframePlugin(pluginId)?.sandbox.call("onPanelAction", { actionId: a.id });
                                              }}
                                          >
                                              {a.label}
                                          </UIButton>
                                      ))}
                                  </div>
                              ) : null}
                          </div>
                      );
                  })}
        </div>
    );

    const tabs = [
        { key: "official", label: t("canvas.plugins.official"), children: officialTab },
        ...(localPlugins.length > 0 ? [{ key: "local", label: t("canvas.plugins.local"), children: localTab }] : []),
        { key: "third", label: t("canvas.plugins.thirdParty"), children: thirdPartyTab },
        { key: "script", label: t("canvas.plugins.script"), children: scriptTab },
        { key: "panel", label: t("canvas.plugins.panel"), children: panelTab },
    ];

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[640px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("canvas.plugins.title")}</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                    <UICallout tone="warn" icon={<AlertTriangle />}>
                        {t("canvas.plugins.warning")}
                    </UICallout>
                    <Tabs defaultActiveKey="official" items={tabs} />
                </div>
            </DialogContent>
        </Dialog>
    );
}
