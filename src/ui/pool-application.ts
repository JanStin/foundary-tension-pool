import { createPoolPanel, type PoolActions, type PoolView } from "./pool-panel";
import { attachWidgetPosition, type PositionPreferences } from "./widget-position";

/** Узкий контракт официального ApplicationV2, без зависимости DOM-панели от Foundry. */
export interface ApplicationV2Base {
  new(options?: Record<string, unknown>): {
    render(options?: { force?: boolean }): Promise<unknown>;
    close(options?: Record<string, unknown>): Promise<unknown>;
  };
}

export function createPoolApplication(Base: ApplicationV2Base, read: () => PoolView, actions: PoolActions, position?: PositionPreferences) {
  return new class PoolApplication extends Base {
    private movement?: ReturnType<typeof attachWidgetPosition>;
    static DEFAULT_OPTIONS = {
      id: "tension-pool-widget",
      classes: ["tension-pool-widget"],
      window: { frame: false, positioned: false }
    };

    /** HUD находится вне раскладки интерфейса; его размер и положение задаёт CSS. */
    async _insertElement(element: HTMLElement): Promise<void> {
      element.ownerDocument.body.append(element);
      this.movement?.destroy();
      if (position) this.movement = attachWidgetPosition(element, position);
    }

    async _renderHTML(): Promise<HTMLElement> {
      return createPoolPanel(read(), actions);
    }

    _replaceHTML(result: HTMLElement, content: HTMLElement): void {
      content.replaceChildren(result);
      this.movement?.refresh();
    }

    async close(options?: Record<string, unknown>): Promise<unknown> {
      const result = await super.close(options);
      this.movement?.destroy();
      this.movement = undefined;
      return result;
    }

    async refresh(): Promise<unknown> {
      return read().active ? this.render({ force: true }) : this.close();
    }
  }();
}
