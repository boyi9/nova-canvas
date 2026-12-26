/**
 * 智能编辑器基础数据模型与纯函数（文本 / 图片基础编辑）。
 *
 * 与 React 解耦，便于单测与后续接入真实图片导出 / AI 编辑能力。
 */

export type EditorMode = "text" | "image";

export type TextAlign = "left" | "center" | "right";

export type TextEditState = {
    content: string;
    fontSize: number;
    bold: boolean;
    italic: boolean;
    color: string;
    align: TextAlign;
    lineHeight: number;
};

export type ImageEditState = {
    rotation: 0 | 90 | 180 | 270;
    flipH: boolean;
    flipV: boolean;
    zoom: number;
    brightness: number;
    contrast: number;
    saturation: number;
};

export const TEXT_CONTENT_LIMIT = 500;

export const TEXT_FONT_SIZE_RANGE = { min: 12, max: 72, step: 1 } as const;
export const TEXT_LINE_HEIGHT_RANGE = { min: 1.2, max: 2.4, step: 0.1 } as const;
export const IMAGE_ZOOM_RANGE = { min: 50, max: 200, step: 5 } as const;
export const IMAGE_BRIGHTNESS_RANGE = { min: 50, max: 150, step: 1 } as const;
export const IMAGE_CONTRAST_RANGE = { min: 50, max: 150, step: 1 } as const;
export const IMAGE_SATURATION_RANGE = { min: 0, max: 200, step: 1 } as const;

export const DEFAULT_STAGE_BACKGROUND = "#0f172a";
export const DEFAULT_TEXT_COLOR = "#eef2fa";

export const DEFAULT_TEXT_STATE: TextEditState = {
    content: "Nova Canvas 智能编辑器\n支持文本与图片的基础编辑。",
    fontSize: 28,
    bold: true,
    italic: false,
    color: DEFAULT_TEXT_COLOR,
    align: "left",
    lineHeight: 1.5,
};

export const DEFAULT_IMAGE_STATE: ImageEditState = {
    rotation: 0,
    flipH: false,
    flipV: false,
    zoom: 100,
    brightness: 100,
    contrast: 100,
    saturation: 100,
};

export const TEXT_ALIGNS: readonly TextAlign[] = ["left", "center", "right"];

/** 示例图片（内联 SVG，离线可用，不依赖网络资源）。 */
export const SAMPLE_IMAGE_SRC = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#0f172a"/></linearGradient></defs>
<rect width="640" height="400" fill="url(#g)"/>
<circle cx="500" cy="110" r="70" fill="#f59e0b" opacity=".85"/>
<path d="M0 320 L160 200 L300 300 L440 190 L640 330 L640 400 L0 400 Z" fill="#0ea5e9" opacity=".75"/>
<path d="M0 360 L200 270 L380 350 L520 290 L640 350 L640 400 L0 400 Z" fill="#111c33" opacity=".9"/>
<text x="36" y="64" fill="#f8fafc" font-family="sans-serif" font-size="30" font-weight="700">Nova Canvas</text>
<text x="36" y="96" fill="#cbd5e1" font-family="sans-serif" font-size="16">示例图片 · 用于基础编辑演示</text>
</svg>`,
)}`;

export function clampNumber(value: number, min: number, max: number): number {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, value));
}

/** 按 90° 步进旋转，始终归一化到 0/90/180/270。 */
export function rotateImage(rotation: ImageEditState["rotation"], delta: 90 | -90): ImageEditState["rotation"] {
    const next = (((rotation + delta) % 360) + 360) % 360;
    return next as ImageEditState["rotation"];
}

/** 图片预览的 CSS transform：先缩放/翻转，再旋转。 */
export function buildImageTransform(state: Pick<ImageEditState, "rotation" | "flipH" | "flipV" | "zoom">): string {
    const scaleX = state.flipH ? -1 : 1;
    const scaleY = state.flipV ? -1 : 1;
    const scale = clampNumber(state.zoom, IMAGE_ZOOM_RANGE.min, IMAGE_ZOOM_RANGE.max) / 100;
    return `rotate(${state.rotation}deg) scale(${scaleX * scale}, ${scaleY * scale})`;
}

/** 图片预览的 CSS filter：亮度 / 对比度 / 饱和度。 */
export function buildImageFilter(state: Pick<ImageEditState, "brightness" | "contrast" | "saturation">): string {
    const brightness = clampNumber(state.brightness, IMAGE_BRIGHTNESS_RANGE.min, IMAGE_BRIGHTNESS_RANGE.max);
    const contrast = clampNumber(state.contrast, IMAGE_CONTRAST_RANGE.min, IMAGE_CONTRAST_RANGE.max);
    const saturation = clampNumber(state.saturation, IMAGE_SATURATION_RANGE.min, IMAGE_SATURATION_RANGE.max);
    return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
}

/** 合并预览样式，供 stage 与导出复算使用。 */
export function buildImageStyle(state: ImageEditState): { transform: string; filter: string } {
    return { transform: buildImageTransform(state), filter: buildImageFilter(state) };
}

/** 文本预览的内联样式（字号、字重、斜体、对齐、行高、颜色）。 */
export function buildTextStyle(state: Pick<TextEditState, "fontSize" | "bold" | "italic" | "color" | "align" | "lineHeight">): Record<string, string | number> {
    const fontSize = clampNumber(state.fontSize, TEXT_FONT_SIZE_RANGE.min, TEXT_FONT_SIZE_RANGE.max);
    const lineHeight = clampNumber(state.lineHeight, TEXT_LINE_HEIGHT_RANGE.min, TEXT_LINE_HEIGHT_RANGE.max);
    return {
        color: state.color,
        fontSize: `${fontSize}px`,
        fontWeight: state.bold ? 600 : 400,
        fontStyle: state.italic ? "italic" : "normal",
        textAlign: state.align,
        lineHeight,
    };
}

export function isTextAlign(value: string): value is TextAlign {
    return (TEXT_ALIGNS as readonly string[]).includes(value);
}

/** 是否仍为默认图片状态（用于启用/禁用重置按钮）。 */
export function isImageStateDefault(state: ImageEditState): boolean {
    return (
        state.rotation === DEFAULT_IMAGE_STATE.rotation &&
        state.flipH === DEFAULT_IMAGE_STATE.flipH &&
        state.flipV === DEFAULT_IMAGE_STATE.flipV &&
        state.zoom === DEFAULT_IMAGE_STATE.zoom &&
        state.brightness === DEFAULT_IMAGE_STATE.brightness &&
        state.contrast === DEFAULT_IMAGE_STATE.contrast &&
        state.saturation === DEFAULT_IMAGE_STATE.saturation
    );
}

/** 是否仍为默认文本状态（用于启用/禁用重置按钮）。 */
export function isTextStateDefault(state: TextEditState): boolean {
    return (
        state.content === DEFAULT_TEXT_STATE.content &&
        state.fontSize === DEFAULT_TEXT_STATE.fontSize &&
        state.bold === DEFAULT_TEXT_STATE.bold &&
        state.italic === DEFAULT_TEXT_STATE.italic &&
        state.color === DEFAULT_TEXT_STATE.color &&
        state.align === DEFAULT_TEXT_STATE.align &&
        state.lineHeight === DEFAULT_TEXT_STATE.lineHeight
    );
}
