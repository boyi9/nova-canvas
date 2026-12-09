import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Play, Save, Terminal } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, UIButton, UIInput, UITextarea, UITag } from "@/components/ui";
import { listScripts, runScript, runScriptInline, saveScript, type ScriptDef } from "@/services/nova/api";

interface Props {
    open: boolean;
    onClose: () => void;
}

const DEFAULT_SOURCE: Record<string, string> = {
    javascript: "const product = { name: '精华水', price: 99 };\nconsole.log('generating', product.name);\nresult = { prompt: `电商主图：${product.name} ${product.price}元`, ok: true };\nresult;",
    python: "print('hello from python')\n",
    bash: "echo 'hello from bash'\n",
};

export function ScriptRunner({ open, onClose }: Props) {
    const { t } = useTranslation();
    const [scripts, setScripts] = useState<ScriptDef[]>([]);
    const [name, setName] = useState("");
    const [language, setLanguage] = useState("javascript");
    const [source, setSource] = useState(DEFAULT_SOURCE.javascript);
    const [running, setRunning] = useState(false);
    const [result, setResult] = useState<{ status: string; output: string; error: string; duration_ms: number } | null>(null);

    useEffect(() => {
        if (!open) return;
        listScripts()
            .then(setScripts)
            .catch(() => setScripts([]));
    }, [open]);

    const onLanguageChange = (value: string) => {
        setLanguage(value);
        setSource(DEFAULT_SOURCE[value] ?? "");
    };

    const save = async () => {
        if (!name.trim()) return;
        await saveScript(name.trim(), { language, source });
        const list = await listScripts();
        setScripts(list);
    };

    const runInline = async () => {
        setRunning(true);
        setResult(null);
        try {
            const res = await runScriptInline({ language, source });
            setResult({ status: res.status, output: res.output, error: res.error, duration_ms: res.duration_ms });
        } catch {
            setResult({ status: "failed", output: "", error: t("scripts.error"), duration_ms: 0 });
        } finally {
            setRunning(false);
        }
    };

    const runSaved = async (id: string) => {
        setRunning(true);
        setResult(null);
        try {
            const res = await runScript(id);
            setResult({ status: res.status, output: res.output, error: res.error, duration_ms: res.duration_ms });
        } catch {
            setResult({ status: "failed", output: "", error: t("scripts.error"), duration_ms: 0 });
        } finally {
            setRunning(false);
        }
    };

    const loadSaved = (def: ScriptDef) => {
        setName(def.name);
        setLanguage(def.config.language);
        setSource(def.config.source);
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[760px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("scripts.title")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <UIInput className="w-44" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("scripts.namePlaceholder")} />
                        <Select value={language} onValueChange={onLanguageChange}>
                            <SelectTrigger className="w-36" aria-label={t("scripts.language")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[
                                    { value: "javascript", label: "JavaScript" },
                                    { value: "python", label: "Python" },
                                    { value: "bash", label: "Bash" },
                                ].map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <UIButton variant="soft" leadingIcon={<Save className="size-4" />} onClick={() => void save()}>
                            {t("scripts.save")}
                        </UIButton>
                        <UIButton loading={running} leadingIcon={running ? undefined : <Play className="size-4" />} onClick={() => void runInline()}>
                            {t("scripts.run")}
                        </UIButton>
                    </div>

                    <UITextarea value={source} onChange={(e) => setSource(e.target.value)} rows={10} spellCheck={false} className="resize-y bg-muted/30 font-mono text-xs" />

                    {result && (
                        <div className="rounded-xl border border-border p-3 text-sm">
                            <div className="mb-1 flex items-center gap-2">
                                <UITag tone={result.status === "success" ? "ok" : "danger"}>{result.status}</UITag>
                                <span className="text-muted-foreground">{result.duration_ms} ms</span>
                            </div>
                            {result.output && <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-xs">{result.output}</pre>}
                            {result.error && <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap text-xs text-destructive">{result.error}</pre>}
                        </div>
                    )}

                    {scripts.length > 0 && (
                        <div>
                            <p className="mb-1 text-xs text-muted-foreground">{t("scripts.saved")}</p>
                            <div className="flex flex-wrap gap-2">
                                {scripts.map((def) => (
                                    <div key={def.id} className="flex items-center gap-1 rounded-xl border border-border px-2 py-1 text-xs">
                                        <Terminal className="size-3.5" />
                                        <UIButton variant="ghost" type="button" className="underline h-auto p-0" onClick={() => loadSaved(def)}>
                                            {def.name}
                                        </UIButton>
                                        <UIButton size="xs" variant="ghost" className="text-primary underline-offset-2 hover:underline" onClick={() => void runSaved(def.id)}>
                                            {t("scripts.run")}
                                        </UIButton>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
