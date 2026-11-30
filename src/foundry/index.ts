// Точка интеграции с Foundry VTT. Хуки будут добавлены при реализации механики.
import { createPoolApplication } from "../ui/pool-application";
import { initialStore, PoolController, type PoolStore } from "./controller";
import type { FoundryRuntime } from "./runtime";

export const MODULE_ID = "foundary-tension-pool";

export function registerPool(runtime: FoundryRuntime): void {
  const { Hooks } = runtime;
  let app: ReturnType<typeof createPoolApplication> | undefined;
  let renderQueue = Promise.resolve();
  let opening = false;
  const report = (error: unknown) => runtime.ui.notifications.error(error instanceof Error ? error.message : String(error));
  const read = (): PoolStore => {
    const store = runtime.game.settings.get(MODULE_ID, "pool") as PoolStore;
    if (store?.version !== 1 || !store.pool || !Number.isSafeInteger(store.revision)) {
      throw new Error("Неизвестный формат сохранения пула. Состояние не изменено.");
    }
    return structuredClone(store);
  };
  const canWrite = () => runtime.game.user.isGM && runtime.game.users.activeGM?.id === runtime.game.user.id;
  const refresh = () => {
    renderQueue = renderQueue.then(async () => { await app?.refresh(); }).catch(report);
  };
  const controller = new PoolController({
    canWrite, read,
    save: async store => { await runtime.game.settings.set(MODULE_ID, "pool", store); },
    id: () => runtime.foundry.utils.randomID(),
    roll: async dice => {
      const roll = new runtime.foundry.dice.Roll(`${dice}d6`);
      await roll.evaluate();
      return {
        results: roll.dice.flatMap(die => die.results.filter(result => result.active !== false).map(result => result.result)),
        message: JSON.parse(JSON.stringify(await roll.toMessage({}, { create: false, messageMode: "public" }))) as Record<string, unknown>
      };
    },
    publish: async (id, message) => {
      if (runtime.game.messages.has(id)) return;
      const created = await runtime.ChatMessage.create({ ...message, _id: id, whisper: [], blind: false }, { keepId: true });
      if (!created) throw new Error("Сообщение пула не было создано. Восстановите операцию.");
    }
  });
  const confirm = async (title: string): Promise<boolean> => {
    if (!canWrite()) throw new Error("Управление доступно только активному мастеру Foundry.");
    const revision = read().revision;
    const accepted = await runtime.foundry.applications.api.DialogV2.confirm({
      window: { title }, content: `<p>${title}?</p>`, rejectClose: false, modal: true, defaultYes: false
    });
    if (accepted && read().revision !== revision) throw new Error("Пул изменился во время подтверждения. Проверьте его и повторите действие.");
    return accepted;
  };
  async function open(): Promise<void> {
    if (opening) return;
    opening = true;
    try {
      if (!canWrite()) throw new Error("Запуск доступен только активному мастеру Foundry.");
      if (read().pending) await controller.recover();
      if (read().pool.active) {
        await runtime.game.settings.set(MODULE_ID, "collapsed", false);
        refresh();
        return;
      }
      const data = await runtime.foundry.applications.api.DialogV2.input({
        window: { title: "Запустить пул напряжения" }, rejectClose: false, modal: true,
        content: '<label>Режим<select name="mode" required><option value="" selected disabled>Выберите режим</option><option value="check">Проверка после добавления</option><option value="accumulate">Накопление</option></select></label><label>Максимум кубиков<input name="maximum" type="number" value="6" min="1" step="1" required></label>',
        ok: { label: "Запустить" }
      });
      if (!data) return;
      if (data.mode !== "check" && data.mode !== "accumulate") throw new Error("Выберите режим пула.");
      await controller.start(data.mode, Number(data.maximum));
    } catch (error) { report(error); }
    finally { opening = false; }
  }

  Hooks.once("init", () => {
    runtime.game.settings.register(MODULE_ID, "pool", {
      scope: "world", config: false, type: Object, default: initialStore(), onChange: refresh
    });
    runtime.game.settings.register(MODULE_ID, "collapsed", {
      scope: "client", config: false, type: Boolean, default: false, onChange: refresh
    });
    runtime.game.settings.register(MODULE_ID, "widgetPosition", {
      scope: "client", config: false, type: Object, default: {}
    });
  });
  Hooks.on("getSceneControlButtons", controls => {
    const notes = controls.notes;
    if (!notes) return;
    notes.tools ??= {};
    notes.tools.tensionPool = {
      name: "tensionPool", title: "Пул напряжения", icon: "fa-solid fa-dice-six",
      order: Object.keys(notes.tools).length, button: true, visible: runtime.game.user.isGM,
      onChange: () => { void open(); }
    };
  });
  Hooks.once("ready", () => {
    app = createPoolApplication(runtime.foundry.applications.api.ApplicationV2, () => {
      const store = read();
      return { ...store.pool, pending: !!store.pending, collapsed: !!runtime.game.settings.get(MODULE_ID, "collapsed") };
    }, {
      isGM: () => runtime.game.user.isGM, canWrite,
      add: count => controller.add(count), reset: () => controller.reset(), finish: () => controller.finish(),
      confirmReset: () => confirm("Сбросить пул без осложнения"),
      confirmFinish: () => confirm("Завершить активный пул"),
      recover: () => controller.recover(),
      toggleCollapsed: async () => {
        await runtime.game.settings.set(MODULE_ID, "collapsed", !runtime.game.settings.get(MODULE_ID, "collapsed"));
      }
    }, {
      read: () => runtime.game.settings.get(MODULE_ID, "widgetPosition"),
      save: async position => { await runtime.game.settings.set(MODULE_ID, "widgetPosition", position); },
      error: report
    });
    refresh();
    try {
      if (canWrite() && read().pending) void controller.recover().catch(report);
    } catch (error) { report(error); }
  });
  const userChanged = () => { refresh(); };
  Hooks.on("userConnected", userChanged);
  Hooks.on("updateUser", userChanged);
}

