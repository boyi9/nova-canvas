import { javascript } from "@codemirror/lang-javascript";
import CodeMirror from "@uiw/react-codemirror";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, UIButton } from "@/components/ui";
import { getPluginReturn, getPluginTemplates, getPluginVariables } from "@/services/api/model-plugin";
import type { ModelCapability } from "@/stores/use-config-store";

function isDarkMode() {
    return typeof document !== "undefined" && document.documentElement.classList.contains("dark");
}

export function ModelScriptEditor({ open, capability, modelName, value, onSave, onClose }: { open: boolean; capability: ModelCapability; modelName: string; value: string; onSave: (script: string) => void; onClose: () => void }) {
    const { t } = useTranslation();
    const [draft, setDraft] = useState(value);
    useEffect(() => {
        if (open) setDraft(value);
    }, [open, value]);

    const variables = getPluginVariables().filter((variable) => !variable.capabilities || variable.capabilities.includes(capability));
    const templates = getPluginTemplates()[capability];

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[1080px] gap-0 p-0">
                <DialogHeader className="px-5 pt-5">
                    <DialogTitle>
                        <div className="text-base font-semibold">
                            {t(`config.channelEditor.capabilities.${capability}`)}
                            {modelName ? ` - ${modelName}` : ""}
                        </div>
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-xs font-normal">{t("config.scriptEditor.description")}</DialogDescription>
                </DialogHeader>
                <div className="flex h-[60vh] min-h-[420px] flex-col">
                    <div className="flex min-h-0 flex-1 border-t border-border">
                        <aside className="thin-scrollbar flex w-[320px] shrink-0 flex-col overflow-y-auto border-r border-border bg-muted/30">
                            <div className="border-b border-border/70 px-4 py-3">
                                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("config.scriptEditor.returnRequirements")}</div>
                                <div className="text-xs leading-6 text-muted-foreground">{getPluginReturn(capability)}</div>
                            </div>
                            <div className="px-4 py-3">
                                <div className="mb-2.5 flex items-center justify-between">
                                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("config.scriptEditor.variables")}</span>
                                    <span className="text-[10px] text-muted-foreground">{t("config.scriptEditor.insert")}</span>
                                </div>
                                <div className="space-y-1.5">
                                    {variables.map((variable) => (
                                        <UIButton
                                            key={variable.name}
                                            type="button"
                                            variant="ghost"
                                            onClick={() => setDraft((current) => (current ? `${current}\n${variable.name}` : variable.name))}
                                            className="group block w-full rounded-lg border border-transparent px-2.5 py-2 text-left transition-colors hover:border-border hover:bg-accent h-auto"
                                        >
                                            <div className="flex flex-wrap items-baseline gap-1.5">
                                                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground group-hover:bg-[var(--nova-accent-dim)] group-hover:text-[var(--nova-accent)]">{variable.name}</code>
                                                <span className="font-mono text-[10px] text-muted-foreground">{variable.type}</span>
                                            </div>
                                            <div className="mt-1 text-xs leading-5 text-muted-foreground">{variable.desc}</div>
                                        </UIButton>
                                    ))}
                                </div>
                            </div>
                        </aside>
                        <div className="min-w-0 flex-1 overflow-hidden bg-background">
                            <CodeMirror
                                value={draft}
                                onChange={setDraft}
                                height="100%"
                                theme={isDarkMode() ? "dark" : "light"}
                                extensions={[javascript()]}
                                placeholder={t("config.scriptEditor.placeholder")}
                                style={{ height: "100%", fontSize: 13 }}
                                className="h-full [&_.cm-editor]:h-full [&_.cm-gutters]:border-none [&_.cm-scroller]:overflow-auto"
                            />
                        </div>
                    </div>
                    <DialogFooter className="flex-row items-center justify-between gap-2 border-t border-border px-5 py-4 sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                            {templates.map((template) => (
                                <UIButton key={template.label} size="sm" variant="soft" onClick={() => setDraft(template.script)}>
                                    {t("config.scriptEditor.insertTemplate", { name: template.label })}
                                </UIButton>
                            ))}
                            <UIButton size="sm" variant="danger" onClick={() => setDraft("")}>
                                {t("config.scriptEditor.restoreDefault")}
                            </UIButton>
                        </div>
                        <div className="flex items-center gap-2">
                            <UIButton variant="soft" onClick={onClose}>
                                {t("common.cancel")}
                            </UIButton>
                            <UIButton
                                onClick={() => {
                                    onSave(draft.trim());
                                    onClose();
                                }}
                            >
                                {t("common.save")}
                            </UIButton>
                        </div>
                    </DialogFooter>
                </div>
            </DialogContent>
        </Dialog>
    );
}
