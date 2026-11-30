import { finishPool, planAddition, resetPool, resolveRoll, startPool, type PoolMode, type PoolState } from "../core/pool";

export interface WorldPool extends PoolState {
  complications: number;
  lastRoll: number[];
}
export interface PendingOperation {
  id: string;
  next: WorldPool;
  message: Record<string, unknown>;
}
export interface PoolStore {
  version: 1;
  revision: number;
  pool: WorldPool;
  pending: PendingOperation | null;
}
export const initialStore = (): PoolStore => ({
  version: 1, revision: 0,
  pool: { active: false, count: 0, maximum: 6, mode: "accumulate", complications: 0, lastRoll: [] },
  pending: null
});

export interface PoolPort {
  canWrite(): boolean;
  read(): PoolStore;
  save(store: PoolStore): Promise<void>;
  roll(dice: number): Promise<{ results: number[]; message: Record<string, unknown> }>;
  publish(id: string, message: Record<string, unknown>): Promise<void>;
  id(): string;
}

/** Один активный мастер сериализует операции; сохранённый результат не перебрасывается при восстановлении. */
export class PoolController {
  private busy = false;
  constructor(private readonly port: PoolPort) {}

  private check(): void {
    if (!this.port.canWrite()) throw new Error("Управление доступно только активному мастеру Foundry.");
  }

  private async exclusive(operation: () => Promise<void>): Promise<void> {
    this.check();
    if (this.busy) throw new Error("Предыдущая операция ещё выполняется.");
    this.busy = true;
    try { await operation(); } finally { this.busy = false; }
  }

  private async save(store: PoolStore): Promise<void> {
    this.check();
    await this.port.save(store);
  }

  private async recoverPending(): Promise<boolean> {
    const store = this.port.read();
    if (!store.pending) return false;
    this.check();
    await this.port.publish(store.pending.id, store.pending.message);
    await this.save({ ...store, revision: store.revision + 1, pool: store.pending.next, pending: null });
    return true;
  }

  recover(): Promise<void> {
    return this.exclusive(async () => { await this.recoverPending(); });
  }

  private change(prepare: (pool: WorldPool) => Promise<{ next: WorldPool; message: Record<string, unknown> }>): Promise<void> {
    return this.exclusive(async () => {
      if (this.port.read().pending) {
        await this.recoverPending();
        throw new Error("Предыдущая операция восстановлена. Проверьте пул перед новым действием.");
      }
      const store = this.port.read();
      const { next, message } = await prepare(store.pool);
      this.check();
      if (this.port.read().revision !== store.revision) throw new Error("Пул изменился. Повторите действие после обновления.");
      const id = this.port.id();
      await this.save({ ...store, pending: { id, next, message } });
      await this.recoverPending();
    });
  }

  start(mode: PoolMode, maximum: number): Promise<void> {
    return this.change(async pool => {
      if (pool.active) throw new Error("Сначала завершите активный пул. Его режим и максимум менять нельзя.");
      return {
        next: { ...startPool(mode, maximum), complications: 0, lastRoll: [] },
        message: { content: `<p>Пул напряжения запущен. Максимум: ${maximum} d6. Режим: ${mode === "check" ? "проверка после добавления" : "накопление"}.</p>` }
      };
    });
  }

  add(amount: number): Promise<void> {
    return this.change(async pool => {
      const plan = planAddition(pool, amount);
      let next: WorldPool = { ...pool, ...plan.state };
      if (!plan.dice) return {
        next, message: { content: `<p>Пул напряжения: добавлено ${plan.added} d6. Сейчас ${next.count} / ${next.maximum}.</p>` }
      };
      const roll = await this.port.roll(plan.dice);
      const result = resolveRoll(plan.state, roll.results);
      next = { ...next, ...result.state, lastRoll: roll.results,
        complications: pool.complications + Number(result.complication) };
      return {
        next,
        message: { ...roll.message, flavor: `Пул напряжения: добавлено ${plan.added} d6. ${result.complication ? "Осложнение!" : "Без осложнений."} Сейчас ${next.count} / ${next.maximum}. Осложнений за пул: ${next.complications}.` }
      };
    });
  }

  reset(): Promise<void> {
    return this.change(async pool => ({ next: { ...pool, ...resetPool(pool) },
      message: { content: "<p>Мастер сбросил пул напряжения без осложнения.</p>" } }));
  }

  finish(): Promise<void> {
    return this.change(async pool => ({ next: { ...pool, ...finishPool(pool) },
      message: { content: "<p>Пул напряжения завершён.</p>" } }));
  }
}
