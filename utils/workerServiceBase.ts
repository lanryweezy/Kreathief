import { log } from './log';

export abstract class WorkerServiceBase {
  protected worker: Worker | null = null;
  protected callbacks: Map<string, { resolve: (val: any) => void; reject: (err: any) => void; timer?: any }> =
    new Map();
  private activeProgressIds: Set<string> = new Set();
  protected serviceName: string;

  constructor(serviceName: string) {
    this.serviceName = serviceName;
  }

  protected abstract createWorker(): Worker;

  private emitProgress(detail: { active: boolean; engine: string; status?: string; progress?: number }) {
    if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kreathief:ml-progress', { detail }));
    }
  }

  protected initializeWorker() {
    if (this.worker || typeof window === 'undefined') {
      return;
    }

    try {
      this.worker = this.createWorker();

      this.worker.onmessage = (e) => {
        const { type, id, payload, error, progress, status } = e.data || {};
        if (type === 'PROGRESS') {
          if (id) {
            this.activeProgressIds.add(id);
          }
          this.emitProgress({
            active: true,
            engine: this.serviceName,
            status: status || 'Loading on-device AI runtime...',
            progress: typeof progress === 'number' ? progress : 0,
          });
          return;
        }

        const callback = this.callbacks.get(id);
        if (callback) {
          if (callback.timer) {
            clearTimeout(callback.timer);
          }
          if (id && this.activeProgressIds.has(id)) {
            this.activeProgressIds.delete(id);
            this.emitProgress({ active: false, engine: this.serviceName, progress: 100 });
          }
          if (type === 'SUCCESS') {
            callback.resolve(payload);
          } else {
            callback.reject(new Error(error || 'Worker task failed'));
          }
          this.callbacks.delete(id);
        }
      };

      this.worker.onerror = (e) => {
        log.error(`${this.serviceName} Error:`, e);
        if (this.activeProgressIds.size > 0) {
          this.activeProgressIds.clear();
          this.emitProgress({ active: false, engine: this.serviceName, progress: 0 });
        }
        // Reject all pending callbacks so UI promises don't hang indefinitely
        for (const [_id, callback] of this.callbacks.entries()) {
          if (callback.timer) {
            clearTimeout(callback.timer);
          }
          callback.reject(new Error(`${this.serviceName} crashed: ${e.message || 'Worker error'}`));
        }
        this.callbacks.clear();
        this.worker = null;
      };
    } catch (err) {
      log.error(`Failed to initialize ${this.serviceName}:`, err);
    }
  }

  protected postMessage(
    type: string,
    payload: any,
    transfer?: Transferable[],
    timeoutMs: number = 20000
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      this.initializeWorker();

      if (!this.worker) {
        reject(
          new Error(
            `${this.serviceName} could not be initialized. This might be due to your browser or a network issue.`
          )
        );
        return;
      }
      const id = crypto.randomUUID();

      let timer: any = null;
      if (timeoutMs > 0 && typeof setTimeout !== 'undefined') {
        timer = setTimeout(() => {
          if (this.callbacks.has(id)) {
            this.callbacks.delete(id);
            if (this.activeProgressIds.has(id)) {
              this.activeProgressIds.delete(id);
              this.emitProgress({ active: false, engine: this.serviceName, progress: 0 });
            }
            log.warn(`${this.serviceName} task '${type}' timed out after ${timeoutMs}ms, terminating worker`);
            this.terminate();
            reject(new Error(`${this.serviceName} task '${type}' timed out after ${timeoutMs}ms`));
          }
        }, timeoutMs);
      }

      this.callbacks.set(id, { resolve, reject, timer });

      if (transfer) {
        this.worker.postMessage({ type, payload, id }, transfer);
      } else {
        this.worker.postMessage({ type, payload, id });
      }
    });
  }

  public terminate() {
    if (this.activeProgressIds.size > 0) {
      this.activeProgressIds.clear();
      this.emitProgress({ active: false, engine: this.serviceName, progress: 0 });
    }
    for (const [id, callback] of this.callbacks.entries()) {
      if (callback.timer) {
        clearTimeout(callback.timer);
      }
      callback.reject(new Error(`${this.serviceName} terminated`));
    }
    this.callbacks.clear();
    this.worker?.terminate();
    this.worker = null;
  }
}
