// Nova启画 - 场景选择器组件
import { ShoppingCart, Video, Clapperboard } from "lucide-react";
import { Tooltip } from "antd";
import { UIButton } from "@/components/ui";
import { NOVA_CONFIG, type SceneId } from "@/config/nova-config";

interface SceneSelectorProps {
  activeScene: SceneId;
  onSceneChange: (scene: SceneId) => void;
}

const SCENE_ICONS: Record<SceneId, React.ComponentType<{ className?: string }>> = {
  ecommerce: ShoppingCart,
  advertising: Video,
  drama: Clapperboard,
};

export function SceneSelector({ activeScene, onSceneChange }: SceneSelectorProps) {
  return (
    <div className="flex items-center gap-1 rounded-lg bg-muted p-1 dark:bg-card">
      {(Object.keys(NOVA_CONFIG.scenes) as SceneId[]).map((sceneId) => {
        const scene = NOVA_CONFIG.scenes[sceneId];
        const Icon = SCENE_ICONS[sceneId];
        const isActive = activeScene === sceneId;

        return (
          <Tooltip key={sceneId} title={scene.description}>
            <UIButton
              variant={isActive ? "primary" : "ghost"}
              leadingIcon={<Icon className="size-4" />}
              onClick={() => onSceneChange(sceneId)}
              className={`flex items-center gap-2 shadow-none hover:shadow-none ${
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-white"
              }`}
            >
              <span className="hidden sm:inline">{scene.name}</span>
            </UIButton>
          </Tooltip>
        );
      })}
    </div>
  );
}

export default SceneSelector;
