import { App, Empty, Table } from "antd";
import { Copy, FolderPlus, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogHeader, DialogTitle, UIButton, UITag } from "@/components/ui";
import { PromptDetailDialog } from "@/pages/prompts/components/prompt-detail-dialog";
import { useCopyText } from "@/hooks/use-copy-text";
import { useAssetStore } from "@/stores/use-asset-store";
import { fetchSourcePrompts, refreshSource, type Prompt } from "@/services/api/prompts";
import type { PromptSource } from "@/services/api/prompt-source-presets";

export function PromptSourceContentModal({ source, onClose }: { source: PromptSource | null; onClose: () => void }) {
    const { message } = App.useApp();
    const { t } = useTranslation();
    const [items, setItems] = useState<Prompt[]>([]);
    const [loading, setLoading] = useState(false);
    const [detail, setDetail] = useState<Prompt | null>(null);
    const copyText = useCopyText();
    const addAsset = useAssetStore((state) => state.addAsset);

    const load = useCallback(
        async (force: boolean) => {
            if (!source) return;
            setLoading(true);
            try {
                setItems(force ? await refreshSourceItems(source.id) : await fetchSourcePrompts(source.id));
            } catch (error) {
                message.error(error instanceof Error ? error.message : t("config.promptSources.content.loadFailed"));
            } finally {
                setLoading(false);
            }
        },
        [source, message, t],
    );

    useEffect(() => {
        if (source) void load(false);
        else setItems([]);
    }, [source, load]);

    const saveAsset = (item: Prompt) => {
        addAsset({ kind: "text", title: item.title, coverUrl: item.coverUrl, tags: item.tags, source: item.category, data: { content: item.prompt }, metadata: { source: "prompt-library", promptId: item.id, githubUrl: item.githubUrl } });
        message.success(t("common.addedToAssets"));
    };

    return (
        <>
            <Dialog open={Boolean(source)} onOpenChange={(next) => !next && onClose()}>
                <DialogContent className="max-w-[980px]" aria-describedby={undefined}>
                    <DialogHeader>
                        <DialogTitle>
                            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                                <div>
                                    <div className="text-base font-semibold">{t("config.promptSources.content.title", { name: source?.name || "" })}</div>
                                    <div className="mt-0.5 text-xs font-normal text-muted-foreground">{t("config.promptSources.content.count", { count: items.length })}</div>
                                </div>
                                <UIButton size="sm" variant="soft" loading={loading} leadingIcon={<RefreshCw className="size-3.5" />} onClick={() => void load(true)}>
                                    {t("config.promptSources.content.refresh")}
                                </UIButton>
                            </div>
                        </DialogTitle>
                    </DialogHeader>
                    <Table<Prompt>
                        rowKey="id"
                        size="small"
                        loading={loading}
                        dataSource={items}
                        pagination={{ pageSize: 10, showSizeChanger: false, size: "small" }}
                        scroll={{ y: "56vh" }}
                        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("config.promptSources.content.empty")} /> }}
                        columns={[
                            {
                                title: t("config.promptSources.content.cover"),
                                dataIndex: "coverUrl",
                                width: 72,
                                render: (coverUrl: string) => (coverUrl ? <img src={coverUrl} alt="" className="size-12 rounded object-cover" /> : <div className="size-12 rounded bg-muted dark:bg-card" />),
                            },
                            {
                                title: t("config.promptSources.content.titleColumn"),
                                dataIndex: "title",
                                render: (title: string, item) => (
                                    <div className="min-w-0">
                                        <div className="truncate font-medium">{title}</div>
                                        <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{item.prompt}</div>
                                    </div>
                                ),
                            },
                            {
                                title: t("config.promptSources.content.tags"),
                                dataIndex: "tags",
                                width: 200,
                                render: (tags: string[]) => (
                                    <div className="flex flex-wrap gap-1">
                                        {tags.slice(0, 4).map((tag) => (
                                            <UITag key={tag}>{tag}</UITag>
                                        ))}
                                    </div>
                                ),
                            },
                            {
                                title: t("config.promptSources.content.actions"),
                                width: 210,
                                render: (_, item) => (
                                    <div className="flex flex-wrap gap-1">
                                        <UIButton size="xs" variant="ghost" leadingIcon={<Copy className="size-3.5" />} onClick={() => copyText(item.prompt, t("common.promptCopied"))}>
                                            {t("common.copy")}
                                        </UIButton>
                                        <UIButton size="xs" variant="ghost" onClick={() => setDetail(item)}>
                                            {t("common.details")}
                                        </UIButton>
                                        <UIButton size="xs" variant="ghost" leadingIcon={<FolderPlus className="size-3.5" />} onClick={() => saveAsset(item)}>
                                            {t("common.addToAssets")}
                                        </UIButton>
                                    </div>
                                ),
                            },
                        ]}
                    />
                </DialogContent>
            </Dialog>
            <PromptDetailDialog prompt={detail} onClose={() => setDetail(null)} onCopy={(prompt) => copyText(prompt, t("common.promptCopied"))} onSaveAsset={saveAsset} />
        </>
    );
}

async function refreshSourceItems(sourceId: string) {
    await refreshSource(sourceId);
    return fetchSourcePrompts(sourceId);
}
