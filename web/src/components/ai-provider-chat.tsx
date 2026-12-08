import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Bot, Send, User } from "lucide-react";
import { Spin } from "antd";

import { Dialog, DialogContent, DialogHeader, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, UIButton, UITextarea } from "@/components/ui";
import { chatWithProvider, listProviders, type AIProvider, type ChatMessage } from "@/services/nova/api";

interface Props {
    open: boolean;
    onClose: () => void;
}

export function AIProviderChat({ open, onClose }: Props) {
    const { t } = useTranslation();
    const [providers, setProviders] = useState<AIProvider[]>([]);
    const [provider, setProvider] = useState<string>("");
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        listProviders()
            .then((list) => {
                setProviders(list);
                setProvider((prev) => prev || list[0]?.id || "");
            })
            .catch(() => setProviders([]));
    }, [open]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    const send = async () => {
        const text = input.trim();
        if (!text || loading) return;
        const next: ChatMessage[] = [...messages, { role: "user", content: text }];
        setMessages(next);
        setInput("");
        setLoading(true);
        try {
            const res = await chatWithProvider(provider, next);
            setMessages((prev) => [...prev, { role: "assistant", content: res.reply }]);
        } catch {
            setMessages((prev) => [...prev, { role: "assistant", content: t("aiChat.error") }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[560px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t("aiChat.title")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-3">
                    <Select value={provider || undefined} onValueChange={setProvider}>
                        <SelectTrigger className="w-full" aria-label={t("aiChat.providerPlaceholder")}>
                            <SelectValue placeholder={t("aiChat.providerPlaceholder")} />
                        </SelectTrigger>
                        <SelectContent>
                            {providers.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                    {`${p.name} · ${p.model}`}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <div className="thin-scrollbar h-80 overflow-y-auto rounded-xl border border-border bg-muted/30 p-3">
                        {messages.length === 0 && !loading && <p className="text-sm text-muted-foreground">{t("aiChat.emptyThread")}</p>}
                        {messages.map((m, i) => (
                            <div key={i} className={`mb-2 flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                                <div className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-muted">{m.role === "user" ? <User className="size-3.5" /> : <Bot className="size-3.5" />}</div>
                                <div className="max-w-[80%] whitespace-pre-wrap rounded-xl bg-[var(--nova-bg-panel-3)] px-3 py-2 text-sm">{m.content}</div>
                            </div>
                        ))}
                        {loading && <Spin className="mt-2" />}
                        <div ref={bottomRef} />
                    </div>
                    <div className="flex gap-2">
                        <UITextarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    void send();
                                }
                            }}
                            rows={2}
                            placeholder={t("aiChat.inputPlaceholder")}
                            className="min-h-0 flex-1 py-1.5"
                        />
                        <UIButton loading={loading} leadingIcon={<Send className="size-4" />} onClick={() => void send()}>
                            {t("aiChat.send")}
                        </UIButton>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
