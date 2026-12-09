import { Tooltip } from "antd";
import { ChevronDown } from "lucide-react";

import { UIButton } from "@/components/ui";
import { canvasThemes } from "@/lib/canvas-theme";

export function AgentScrollToBottom({
    theme,
    title,
    ariaLabel = title,
    className = "",
    onClick,
}: {
    theme: (typeof canvasThemes)[keyof typeof canvasThemes];
    title: string;
    ariaLabel?: string;
    className?: string;
    onClick: () => void;
}) {
    return (
        <Tooltip title={title} placement="top">
            <UIButton
                size="icon"
                variant="ghost"
                aria-label={ariaLabel}
                className={`absolute bottom-6 left-1/2 z-10 min-w-8 rounded-full -translate-x-1/2 backdrop-blur transition hover:-translate-y-0.5 ${className}`}
                style={{ background: theme.toolbar.panel, border: `1px solid ${theme.node.stroke}`, color: theme.node.text }}
                leadingIcon={<ChevronDown className="size-4" />}
                onClick={onClick}
            />
        </Tooltip>
    );
}
