export type Position = {
    x: number;
    y: number;
};

export type ViewportTransform = {
    x: number;
    y: number;
    k: number;
};

/** 保存视口时的画布容器尺寸；恢复时用它把视口换算到当前容器。 */
export type ViewportSize = {
    width: number;
    height: number;
};

export enum CanvasNodeType {
    Image = "image",
    Text = "text",
    NovaText = "nova_text",
    Config = "config",
    Video = "video",
    Audio = "audio",
    Group = "group",
    Product = "product",
    Storyboard = "storyboard",
    VideoTrack = "video_track",
    Recipe = "recipe",
    Multimodal = "multimodal",
    Rectangle = "rectangle", // 矩形图元
    Circle = "circle", // 圆形/椭圆图元
    Drama = "drama", // 短剧制作节点
    PortraitDirector = "portrait_director", // 人像导演节点
}

// Node types are open strings: built-ins use CanvasNodeType and plugins use "<pluginId>:<name>".
export type CanvasNodeTypeId = CanvasNodeType | (string & {});

export type CanvasNodeStatus = "idle" | "success" | "loading" | "error";
export type CanvasGenerationMode = "text" | "image" | "video" | "audio";
export type CanvasImageGenerationType = "generation" | "edit";

export type CanvasNodeImage = {
    id: string;
    status: CanvasNodeStatus;
    errorDetails?: string;
    content: string;
    storageKey: string;
    naturalWidth: number;
    naturalHeight: number;
    bytes: number;
    mimeType: string;
};

export type CanvasNodeMetadata = {
    content?: string;
    composerContent?: string;
    prompt?: string;
    status?: CanvasNodeStatus;
    errorDetails?: string;
    fontSize?: number;
    fontColor?: string;
    isBold?: boolean;
    isItalic?: boolean;
    isUnderline?: boolean;
    generationMode?: CanvasGenerationMode;
    generationType?: CanvasImageGenerationType;
    model?: string;
    reasoningEffort?: "auto" | "low" | "medium" | "high" | "xhigh";
    size?: string;
    quality?: string;
    background?: string;
    count?: number;
    seconds?: string;
    vquality?: string;
    generateAudio?: string;
    watermark?: string;
    audioVoice?: string;
    audioFormat?: string;
    audioSpeed?: string;
    audioInstructions?: string;
    references?: string[];
    naturalWidth?: number;
    naturalHeight?: number;
    freeResize?: boolean;
    images?: CanvasNodeImage[];
    primaryImageId?: string;
    storageKey?: string;
    mimeType?: string;
    bytes?: number;
    durationMs?: number;
    groupId?: string;
    interactive?: boolean; // Plugin node interaction/move state; see CanvasNodeDefinition.interactionToggle.
    // Shape node fields (Rectangle / Circle); SVG 填充与描边均使用世界坐标单位。
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    cornerRadius?: number;
    // Scenario node fields (Product / Storyboard / VideoTrack / Recipe / Multimodal)
    productName?: string;
    price?: string;
    sellingPoints?: string[];
    scenes?: string[];
    clips?: string[];
    duration?: number;
    recipeName?: string;
    params?: Record<string, string>;
    modalities?: string[];
    workflowResult?: Record<string, unknown>;
    // Drama node fields
    acts?: string[];
    characters?: string[];
    // Portrait Director node fields
    characterRef?: string;
    currentScene?: number;
};

export type CanvasNodeData = {
    id: string;
    type: CanvasNodeTypeId;
    title: string;
    position: Position;
    width: number;
    height: number;
    /** 图层顺序；未设置时按节点类型使用默认层。 */
    zIndex?: number;
    metadata?: CanvasNodeMetadata;
};

/** 连线锚点所在边；锚点固定在对应边的中点，渲染时按节点实时位置计算。 */
export type CanvasAnchorSide = "left" | "right" | "top" | "bottom";

/** 连线路径样式：贝塞尔曲线（默认）/ 直线 / 直角折线。 */
export type CanvasConnectionRouting = "bezier" | "straight" | "orthogonal";

export type CanvasConnection = {
    id: string;
    fromNodeId: string;
    toNodeId: string;
    /** 起点锚点；缺省按 right 处理（兼容旧项目）。 */
    fromAnchor?: CanvasAnchorSide;
    /** 终点锚点；缺省按 left 处理（兼容旧项目）。 */
    toAnchor?: CanvasAnchorSide;
    /** 路径样式；缺省按 bezier 处理（兼容旧项目）。 */
    routing?: CanvasConnectionRouting;
};

export type CanvasAssistantReference = {
    id: string;
    type: CanvasNodeTypeId;
    title: string;
    dataUrl?: string;
    storageKey?: string;
    text?: string;
};

export type CanvasAssistantImage = {
    id: string;
    dataUrl: string;
    storageKey?: string;
    prompt: string;
};

export type CanvasAssistantMessage = {
    id: string;
    role: "user" | "assistant" | "system" | "tool" | "error";
    title?: string;
    text: string;
    meta?: string;
    detail?: unknown;
    references?: CanvasAssistantReference[];
};

export type CanvasAssistantSession = {
    id: string;
    title: string;
    messages: CanvasAssistantMessage[];
    createdAt: string;
    updatedAt: string;
};

export type ConnectionHandle = {
    nodeId: string;
    handleType: "source" | "target";
    /** 起拖锚点；用于新连线记录用户选择的边。 */
    anchor?: CanvasAnchorSide;
};

export type SelectionBox = {
    startWorldX: number;
    startWorldY: number;
    currentWorldX: number;
    currentWorldY: number;
    additive: boolean;
    initialSelectedNodeIds: string[];
};

export type ContextMenuState =
    | {
          type: "node";
          x: number;
          y: number;
          nodeId: string;
          nodeType?: string;
      }
    | {
          type: "connection";
          x: number;
          y: number;
          connectionId: string;
      };
