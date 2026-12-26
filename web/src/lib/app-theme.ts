import type { ThemeConfig } from "antd";
import { theme as antdTheme } from "antd";

/**
 * AntD 主题桥接：色值对齐原型 v12.94.0 设计令牌（docs/prototype/design-tokens.css）。
 * light ← html[data-theme="light"]，dark ← 原型默认（dark-first）。
 * CSS 侧同名变量见 styles/prototype-tokens.css，两处改动需同步。
 */
const proto = {
    light: {
        primary: "#6938ef",
        primaryHover: "#7d5cf5",
        accent: "#2e6fd6",
        accentDim: "#dce7fa",
        accentText: "#ffffff",
        bgBase: "#f2f5f9",
        elevatedBg: "#ffffff",
        text1: "#111c33",
        itemHoverBg: "rgba(46, 111, 214, 0.08)",
        itemSelectedBg: "#dce7fa",
        itemSelectedHoverBg: "#c9d9f4",
        tableSelectedBg: "rgba(46, 111, 214, 0.06)",
        tableSelectedHoverBg: "rgba(46, 111, 214, 0.1)",
        success: "#079455",
        warning: "#b54708",
        error: "#d92d20",
        info: "#0e7090",
    },
    dark: {
        primary: "#6c5ce7",
        primaryHover: "#7d6df0",
        accent: "#5b9bff",
        accentDim: "#1e3a6a",
        accentText: "#ffffff",
        bgBase: "#0a0c11",
        elevatedBg: "#232b3a",
        text1: "#eef2fa",
        itemHoverBg: "#262f40",
        itemSelectedBg: "#1e3a6a",
        itemSelectedHoverBg: "#274a86",
        tableSelectedBg: "rgba(91, 155, 255, 0.08)",
        tableSelectedHoverBg: "rgba(91, 155, 255, 0.12)",
        success: "#4ade80",
        warning: "#fbbf24",
        error: "#ff6b6b",
        info: "#5cc9e6",
    },
};

export function getAntThemeConfig(dark: boolean): ThemeConfig {
    const color = dark ? proto.dark : proto.light;

    return {
        algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        cssVar: { key: dark ? "nova-canvas-dark" : "nova-canvas-light" },
        token: {
            colorPrimary: color.primary,
            colorPrimaryHover: color.primaryHover,
            colorPrimaryActive: color.primaryHover,
            colorInfo: color.accent,
            colorLink: color.accent,
            colorLinkHover: color.primaryHover,
            colorLinkActive: color.accent,
            colorSuccess: color.success,
            colorWarning: color.warning,
            colorError: color.error,
            colorTextLightSolid: "#ffffff",
            colorBgElevated: color.elevatedBg,
            colorBgLayout: color.bgBase,
            colorBgBase: color.elevatedBg,
            colorTextBase: color.text1,
            borderRadius: 6, // 原型 --r2（按钮/输入）
            controlItemBgHover: color.itemHoverBg,
            controlItemBgActive: color.itemSelectedBg,
            controlItemBgActiveHover: color.itemSelectedHoverBg,
        },
        components: {
            Button: {
                primaryShadow: "none",
            },
            Dropdown: {
                colorBgElevated: color.elevatedBg,
                colorText: color.text1,
                controlItemBgHover: color.itemHoverBg,
                controlItemBgActive: color.itemSelectedBg,
                controlItemBgActiveHover: color.itemSelectedHoverBg,
            },
            Menu: {
                popupBg: color.elevatedBg,
                itemActiveBg: color.itemSelectedBg,
                itemHoverBg: color.itemHoverBg,
                itemSelectedBg: color.itemSelectedBg,
                itemSelectedColor: color.text1,
                darkPopupBg: proto.dark.elevatedBg,
                darkItemHoverBg: proto.dark.itemHoverBg,
                darkItemSelectedBg: proto.dark.itemSelectedBg,
                darkItemSelectedColor: proto.dark.text1,
            },
            Select: {
                optionActiveBg: color.itemHoverBg,
                optionSelectedBg: color.itemSelectedBg,
                optionSelectedColor: color.text1,
            },
            Table: {
                rowSelectedBg: color.tableSelectedBg,
                rowSelectedHoverBg: color.tableSelectedHoverBg,
            },
            Modal: {
                contentBg: color.elevatedBg,
                headerBg: color.elevatedBg,
            },
        },
    };
}

export { proto as PROTO_ANTD_TOKENS };
