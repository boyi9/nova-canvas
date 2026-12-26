import { useRef, useState, type ChangeEvent } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, FlipHorizontal2, FlipVertical2, ImagePlus, Italic, RotateCcw, RotateCw, Sparkles, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    FormField,
    UIButton,
    UICallout,
    UIColorPicker,
    UISlider,
    UITag,
    UITextarea,
    PropertyPanel,
    PropertyPanelBody,
    PropertyPanelHeader,
    PropertyRow,
    PropertySection,
} from "@/components/ui";
import {
    buildImageStyle,
    buildTextStyle,
    DEFAULT_IMAGE_STATE,
    DEFAULT_STAGE_BACKGROUND,
    DEFAULT_TEXT_STATE,
    IMAGE_BRIGHTNESS_RANGE,
    IMAGE_CONTRAST_RANGE,
    IMAGE_SATURATION_RANGE,
    IMAGE_ZOOM_RANGE,
    SAMPLE_IMAGE_SRC,
    TEXT_CONTENT_LIMIT,
    TEXT_FONT_SIZE_RANGE,
    TEXT_LINE_HEIGHT_RANGE,
    clampNumber,
    isImageStateDefault,
    isTextStateDefault,
    rotateImage,
    type EditorMode,
    type ImageEditState,
    type TextAlign,
    type TextEditState,
} from "@/lib/editor/editor-state";
import { cn } from "@/lib/utils";

const ALIGN_ICONS: Record<TextAlign, typeof AlignLeft> = {
    left: AlignLeft,
    center: AlignCenter,
    right: AlignRight,
};

const TEXT_ALIGN_OPTIONS: TextAlign[] = ["left", "center", "right"];

export default function SmartEditorPage() {
    const { t } = useTranslation();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [mode, setMode] = useState<EditorMode>("text");
    const [text, setText] = useState<TextEditState>(DEFAULT_TEXT_STATE);
    const [background, setBackground] = useState(DEFAULT_STAGE_BACKGROUND);
    const [imageSrc, setImageSrc] = useState<string | null>(null);
    const [image, setImage] = useState<ImageEditState>(DEFAULT_IMAGE_STATE);
    const [fileError, setFileError] = useState<string | null>(null);
    const [aiOpen, setAiOpen] = useState(false);

    const updateText = <K extends keyof TextEditState>(key: K, value: TextEditState[K]) => setText((current) => ({ ...current, [key]: value }));
    const updateImage = <K extends keyof ImageEditState>(key: K, value: ImageEditState[K]) => setImage((current) => ({ ...current, [key]: value }));

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            setFileError(t("smartEditor.image.invalidType"));
            return;
        }
        setFileError(null);
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setImageSrc(reader.result);
                setImage(DEFAULT_IMAGE_STATE);
            }
        };
        reader.onerror = () => setFileError(t("smartEditor.image.loadFailed"));
        reader.readAsDataURL(file);
    };

    const useSampleImage = () => {
        setFileError(null);
        setImageSrc(SAMPLE_IMAGE_SRC);
        setImage(DEFAULT_IMAGE_STATE);
    };

    const textStyle = buildTextStyle(text);
    const imageStyle = buildImageStyle(image);
    const textIsDefault = isTextStateDefault(text);
    const imageIsDefault = isImageStateDefault(image);

    return (
        <main data-testid="smart-editor" className="thin-scrollbar h-full overflow-y-auto bg-background text-foreground">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("smartEditor.title")}</h1>
                        <p className="mt-1 text-sm text-muted-foreground">{t("smartEditor.description")}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1" role="tablist" aria-label={t("smartEditor.modes.text") + " / " + t("smartEditor.modes.image")}>
                            <UIButton data-testid="editor-mode-text" role="tab" aria-selected={mode === "text"} size="sm" variant={mode === "text" ? "primary" : "ghost"} onClick={() => setMode("text")}>
                                {t("smartEditor.modes.text")}
                            </UIButton>
                            <UIButton data-testid="editor-mode-image" role="tab" aria-selected={mode === "image"} size="sm" variant={mode === "image" ? "primary" : "ghost"} onClick={() => setMode("image")}>
                                {t("smartEditor.modes.image")}
                            </UIButton>
                        </div>
                        <UIButton data-testid="editor-ai-open" variant="soft" leadingIcon={<Sparkles className="size-4" />} onClick={() => setAiOpen(true)}>
                            {t("smartEditor.ai.open")}
                            <UITag tone="accent" className="ml-1">
                                {t("smartEditor.ai.reserved")}
                            </UITag>
                        </UIButton>
                    </div>
                </header>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                    <section data-testid="editor-stage" aria-label={t("smartEditor.stageLabel")} className="flex min-h-[420px] items-center justify-center rounded-xl border border-border bg-card p-4 shadow-sm">
                        {mode === "text" ? (
                            <div data-testid="editor-text-preview" className="flex min-h-[360px] w-full items-center justify-center overflow-hidden rounded-lg p-8 transition-colors" style={{ backgroundColor: background }}>
                                {text.content.trim() ? (
                                    <div data-testid="editor-text-output" className={cn("w-full break-words whitespace-pre-wrap")} style={textStyle}>
                                        {text.content}
                                    </div>
                                ) : (
                                    <span className="text-sm text-muted-foreground">{t("smartEditor.text.contentPlaceholder")}</span>
                                )}
                            </div>
                        ) : (
                            <div className="flex min-h-[360px] w-full items-center justify-center overflow-hidden rounded-lg bg-muted p-4">
                                {imageSrc ? (
                                    <img data-testid="editor-image-preview" src={imageSrc} alt="" className="max-h-[420px] max-w-full object-contain transition-transform duration-200" style={imageStyle} draggable={false} />
                                ) : (
                                    <div className="flex flex-col items-center gap-3 p-8 text-center">
                                        <div className="grid size-12 place-items-center rounded-2xl bg-[var(--nova-bg-panel-3)] text-muted-foreground">
                                            <ImagePlus className="size-6" />
                                        </div>
                                        <p className="max-w-xs text-sm text-muted-foreground">{t("smartEditor.image.empty")}</p>
                                        <UIButton data-testid="editor-image-empty-upload" variant="soft" leadingIcon={<Upload className="size-4" />} onClick={() => fileInputRef.current?.click()}>
                                            {t("smartEditor.image.upload")}
                                        </UIButton>
                                    </div>
                                )}
                            </div>
                        )}
                    </section>

                    <PropertyPanel data-testid="editor-properties" className="w-full">
                        <PropertyPanelHeader title={t("smartEditor.propertyTitle")} description={t("smartEditor.propertyDescription")} />
                        <PropertyPanelBody>
                            {mode === "text" ? (
                                <PropertySection
                                    title={t("smartEditor.text.section")}
                                    actions={
                                        <UIButton data-testid="editor-text-reset" size="xs" variant="ghost" disabled={textIsDefault} onClick={() => setText(DEFAULT_TEXT_STATE)}>
                                            {t("smartEditor.reset")}
                                        </UIButton>
                                    }
                                >
                                    <FormField label={t("smartEditor.text.content")} hint={t("smartEditor.text.count", { count: text.content.length, limit: TEXT_CONTENT_LIMIT })}>
                                        <UITextarea
                                            data-testid="editor-text-content"
                                            rows={4}
                                            maxLength={TEXT_CONTENT_LIMIT}
                                            placeholder={t("smartEditor.text.contentPlaceholder")}
                                            value={text.content}
                                            onChange={(event) => updateText("content", event.target.value)}
                                        />
                                    </FormField>

                                    <PropertyRow label={t("smartEditor.text.fontSize")} hint={`${text.fontSize}px`}>
                                        <UISlider
                                            className="w-40"
                                            aria-label={t("smartEditor.text.fontSize")}
                                            min={TEXT_FONT_SIZE_RANGE.min}
                                            max={TEXT_FONT_SIZE_RANGE.max}
                                            step={TEXT_FONT_SIZE_RANGE.step}
                                            value={[text.fontSize]}
                                            onValueChange={([value]) => updateText("fontSize", clampNumber(value, TEXT_FONT_SIZE_RANGE.min, TEXT_FONT_SIZE_RANGE.max))}
                                        />
                                    </PropertyRow>

                                    <PropertyRow label={t("smartEditor.text.lineHeight")} hint={text.lineHeight.toFixed(1)}>
                                        <UISlider
                                            className="w-40"
                                            aria-label={t("smartEditor.text.lineHeight")}
                                            min={TEXT_LINE_HEIGHT_RANGE.min}
                                            max={TEXT_LINE_HEIGHT_RANGE.max}
                                            step={TEXT_LINE_HEIGHT_RANGE.step}
                                            value={[text.lineHeight]}
                                            onValueChange={([value]) => updateText("lineHeight", clampNumber(value, TEXT_LINE_HEIGHT_RANGE.min, TEXT_LINE_HEIGHT_RANGE.max))}
                                        />
                                    </PropertyRow>

                                    <PropertyRow label={t("smartEditor.text.color")}>
                                        <UIColorPicker value={text.color} onChange={(color) => updateText("color", color)} showValue={false} triggerTestId="editor-text-color" />
                                    </PropertyRow>

                                    <PropertyRow label={t("smartEditor.text.background")}>
                                        <UIColorPicker value={background} onChange={setBackground} showValue={false} triggerTestId="editor-stage-background" />
                                    </PropertyRow>

                                    <div className="mb-3 flex flex-col gap-2">
                                        <span className="text-xs font-medium text-foreground">{t("smartEditor.text.style")}</span>
                                        <div className="flex flex-wrap gap-2">
                                            <UIButton data-testid="editor-text-bold" size="sm" variant={text.bold ? "primary" : "soft"} aria-pressed={text.bold} leadingIcon={<Bold className="size-3.5" />} onClick={() => updateText("bold", !text.bold)}>
                                                {t("smartEditor.text.bold")}
                                            </UIButton>
                                            <UIButton
                                                data-testid="editor-text-italic"
                                                size="sm"
                                                variant={text.italic ? "primary" : "soft"}
                                                aria-pressed={text.italic}
                                                leadingIcon={<Italic className="size-3.5" />}
                                                onClick={() => updateText("italic", !text.italic)}
                                            >
                                                {t("smartEditor.text.italic")}
                                            </UIButton>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <span className="text-xs font-medium text-foreground">{t("smartEditor.text.align")}</span>
                                        <div className="flex flex-wrap gap-2">
                                            {TEXT_ALIGN_OPTIONS.map((align) => {
                                                const AlignIcon = ALIGN_ICONS[align];
                                                return (
                                                    <UIButton
                                                        key={align}
                                                        data-testid={`editor-align-${align}`}
                                                        size="sm"
                                                        variant={text.align === align ? "primary" : "soft"}
                                                        aria-pressed={text.align === align}
                                                        leadingIcon={<AlignIcon className="size-3.5" />}
                                                        onClick={() => updateText("align", align)}
                                                    >
                                                        {t(`smartEditor.text.${align}`)}
                                                    </UIButton>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </PropertySection>
                            ) : (
                                <PropertySection
                                    title={t("smartEditor.image.section")}
                                    actions={
                                        <UIButton data-testid="editor-image-reset" size="xs" variant="ghost" disabled={!imageSrc || imageIsDefault} onClick={() => setImage(DEFAULT_IMAGE_STATE)}>
                                            {t("smartEditor.image.resetAdjust")}
                                        </UIButton>
                                    }
                                >
                                    <div className="mb-4 flex flex-wrap gap-2">
                                        <UIButton data-testid="editor-image-upload" size="sm" leadingIcon={<Upload className="size-3.5" />} onClick={() => fileInputRef.current?.click()}>
                                            {imageSrc ? t("smartEditor.image.replace") : t("smartEditor.image.upload")}
                                        </UIButton>
                                        <UIButton data-testid="editor-image-sample" size="sm" variant="soft" leadingIcon={<ImagePlus className="size-3.5" />} onClick={useSampleImage}>
                                            {t("smartEditor.image.sample")}
                                        </UIButton>
                                    </div>

                                    {fileError ? (
                                        <UICallout tone="danger" className="mb-4" role="alert">
                                            {fileError}
                                        </UICallout>
                                    ) : null}

                                    {!imageSrc ? (
                                        <UICallout tone="info">{t("smartEditor.image.empty")}</UICallout>
                                    ) : (
                                        <>
                                            <div className="mb-2 text-xs font-medium text-foreground">{t("smartEditor.image.transform")}</div>
                                            <div className="mb-4 flex flex-wrap gap-2">
                                                <UIButton
                                                    data-testid="editor-image-rotate-left"
                                                    size="xs"
                                                    variant="soft"
                                                    leadingIcon={<RotateCcw className="size-3.5" />}
                                                    aria-label={t("smartEditor.image.rotateLeft")}
                                                    onClick={() => updateImage("rotation", rotateImage(image.rotation, -90))}
                                                />
                                                <UIButton
                                                    data-testid="editor-image-rotate-right"
                                                    size="xs"
                                                    variant="soft"
                                                    leadingIcon={<RotateCw className="size-3.5" />}
                                                    aria-label={t("smartEditor.image.rotateRight")}
                                                    onClick={() => updateImage("rotation", rotateImage(image.rotation, 90))}
                                                />
                                                <UIButton
                                                    data-testid="editor-image-flip-h"
                                                    size="sm"
                                                    variant={image.flipH ? "primary" : "soft"}
                                                    aria-pressed={image.flipH}
                                                    leadingIcon={<FlipHorizontal2 className="size-3.5" />}
                                                    onClick={() => updateImage("flipH", !image.flipH)}
                                                >
                                                    {t("smartEditor.image.flipH")}
                                                </UIButton>
                                                <UIButton
                                                    data-testid="editor-image-flip-v"
                                                    size="sm"
                                                    variant={image.flipV ? "primary" : "soft"}
                                                    aria-pressed={image.flipV}
                                                    leadingIcon={<FlipVertical2 className="size-3.5" />}
                                                    onClick={() => updateImage("flipV", !image.flipV)}
                                                >
                                                    {t("smartEditor.image.flipV")}
                                                </UIButton>
                                            </div>

                                            <div className="mb-2 text-xs font-medium text-foreground">{t("smartEditor.image.adjust")}</div>
                                            <PropertyRow label={t("smartEditor.image.zoom")} hint={`${image.zoom}%`}>
                                                <UISlider
                                                    className="w-40"
                                                    aria-label={t("smartEditor.image.zoom")}
                                                    min={IMAGE_ZOOM_RANGE.min}
                                                    max={IMAGE_ZOOM_RANGE.max}
                                                    step={IMAGE_ZOOM_RANGE.step}
                                                    value={[image.zoom]}
                                                    onValueChange={([value]) => updateImage("zoom", clampNumber(value, IMAGE_ZOOM_RANGE.min, IMAGE_ZOOM_RANGE.max))}
                                                />
                                            </PropertyRow>
                                            <PropertyRow label={t("smartEditor.image.brightness")} hint={`${image.brightness}%`}>
                                                <UISlider
                                                    className="w-40"
                                                    aria-label={t("smartEditor.image.brightness")}
                                                    min={IMAGE_BRIGHTNESS_RANGE.min}
                                                    max={IMAGE_BRIGHTNESS_RANGE.max}
                                                    step={IMAGE_BRIGHTNESS_RANGE.step}
                                                    value={[image.brightness]}
                                                    onValueChange={([value]) => updateImage("brightness", clampNumber(value, IMAGE_BRIGHTNESS_RANGE.min, IMAGE_BRIGHTNESS_RANGE.max))}
                                                />
                                            </PropertyRow>
                                            <PropertyRow label={t("smartEditor.image.contrast")} hint={`${image.contrast}%`}>
                                                <UISlider
                                                    className="w-40"
                                                    aria-label={t("smartEditor.image.contrast")}
                                                    min={IMAGE_CONTRAST_RANGE.min}
                                                    max={IMAGE_CONTRAST_RANGE.max}
                                                    step={IMAGE_CONTRAST_RANGE.step}
                                                    value={[image.contrast]}
                                                    onValueChange={([value]) => updateImage("contrast", clampNumber(value, IMAGE_CONTRAST_RANGE.min, IMAGE_CONTRAST_RANGE.max))}
                                                />
                                            </PropertyRow>
                                            <PropertyRow label={t("smartEditor.image.saturation")} hint={`${image.saturation}%`}>
                                                <UISlider
                                                    className="w-40"
                                                    aria-label={t("smartEditor.image.saturation")}
                                                    min={IMAGE_SATURATION_RANGE.min}
                                                    max={IMAGE_SATURATION_RANGE.max}
                                                    step={IMAGE_SATURATION_RANGE.step}
                                                    value={[image.saturation]}
                                                    onValueChange={([value]) => updateImage("saturation", clampNumber(value, IMAGE_SATURATION_RANGE.min, IMAGE_SATURATION_RANGE.max))}
                                                />
                                            </PropertyRow>
                                        </>
                                    )}
                                </PropertySection>
                            )}
                        </PropertyPanelBody>
                    </PropertyPanel>
                </div>
            </div>

            <input ref={fileInputRef} data-testid="editor-image-file" type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

            <Dialog open={aiOpen} onOpenChange={setAiOpen}>
                <DialogContent className="max-w-[520px]" aria-describedby={undefined} data-testid="editor-ai-dialog">
                    <DialogHeader>
                        <DialogTitle>{t("smartEditor.ai.dialogTitle")}</DialogTitle>
                        <DialogDescription>{t("smartEditor.ai.dialogDescription")}</DialogDescription>
                    </DialogHeader>
                    <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                        <li>{t("smartEditor.ai.capabilityUnderstand")}</li>
                        <li>{t("smartEditor.ai.capabilitySuggest")}</li>
                        <li>{t("smartEditor.ai.capabilityApply")}</li>
                    </ul>
                    <DialogFooter>
                        <UITag tone="accent">{t("smartEditor.ai.comingSoon")}</UITag>
                        <UIButton onClick={() => setAiOpen(false)}>{t("smartEditor.ai.close")}</UIButton>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </main>
    );
}
