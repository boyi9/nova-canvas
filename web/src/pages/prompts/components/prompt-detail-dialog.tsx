import { Copy, FileText, FolderPlus } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogHeader, DialogTitle, UIButton, UITag } from "@/components/ui";
import { formatPromptDate, type Prompt } from "@/services/api/prompts";

export function PromptDetailDialog({ prompt, onClose, onCopy, onSaveAsset }: { prompt: Prompt | null; onClose: () => void; onCopy: (prompt: string) => void; onSaveAsset?: (prompt: Prompt) => void }) {
    const { i18n, t } = useTranslation();

    return (
        <Dialog open={Boolean(prompt)} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-w-[720px]" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{prompt?.title}</DialogTitle>
                </DialogHeader>
                {prompt ? (
                    <div className="flex h-[calc(85vh-9rem)] min-h-0 flex-col">
                        <div className="shrink-0 space-y-3 pb-4">
                            {prompt.coverUrl ? (
                                <img src={prompt.coverUrl} alt={prompt.title} className="h-48 w-full rounded-lg object-cover sm:h-56" />
                            ) : (
                                <div className="grid h-48 w-full place-items-center rounded-lg bg-muted text-muted-foreground sm:h-56">
                                    <FileText className="size-9" />
                                </div>
                            )}
                            {prompt.referenceImageUrls.length > 1 ? (
                                <div className="grid grid-cols-6 gap-2">
                                    {prompt.referenceImageUrls
                                        .filter((url) => url !== prompt.coverUrl)
                                        .slice(0, 6)
                                        .map((url) => (
                                            <img key={url} src={url} alt="" className="aspect-square w-full rounded-md object-cover" loading="lazy" />
                                        ))}
                                </div>
                            ) : null}
                        </div>
                        <div className="thin-scrollbar min-h-0 min-w-0 flex-1 overflow-y-auto border-y border-border py-4 pr-2">
                            <div className="flex flex-wrap gap-1.5">
                                {prompt.tags.map((tag) => (
                                    <UITag key={tag}>{tag}</UITag>
                                ))}
                            </div>
                            {prompt.description ? <p className="mt-4 text-sm leading-6 text-muted-foreground">{prompt.description}</p> : null}
                            {prompt.preview ? <pre className="mt-4 whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs leading-5 text-muted-foreground">{prompt.preview}</pre> : null}
                            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-foreground">{prompt.prompt}</p>
                            {prompt.createdAt || prompt.updatedAt ? (
                                <div className="mt-4 text-xs text-muted-foreground">
                                    {prompt.createdAt ? t("common.created", { date: formatPromptDate(prompt.createdAt, i18n.resolvedLanguage) }) : null}
                                    {prompt.createdAt && prompt.updatedAt ? " · " : null}
                                    {prompt.updatedAt ? t("common.updated", { date: formatPromptDate(prompt.updatedAt, i18n.resolvedLanguage) }) : null}
                                </div>
                            ) : null}
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2 pt-4">
                            <UIButton leadingIcon={<Copy className="size-4" />} onClick={() => onCopy(prompt.prompt)}>
                                {t("common.copyPrompt")}
                            </UIButton>
                            {onSaveAsset ? (
                                <UIButton variant="soft" leadingIcon={<FolderPlus className="size-4" />} onClick={() => onSaveAsset(prompt)}>
                                    {t("common.addToAssets")}
                                </UIButton>
                            ) : null}
                        </div>
                    </div>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
