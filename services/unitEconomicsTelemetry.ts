/**
 * Production Unit Economics & North-Star Telemetry Engine
 * Instruments per-project AI spend (OpenRouter, Fal.ai, Replicate),
 * time-to-first-preview, retry rates, and Zero-Regeneration Export Rate.
 */

export type AIProviderName = 'openrouter' | 'fal' | 'replicate' | 'local';

export interface ProviderCallRecord {
  timestamp: number;
  projectId: string;
  provider: AIProviderName;
  model: string;
  estimatedUsd: number;
  latencyMs: number;
  retried: boolean;
  succeeded: boolean;
}

export interface ProjectUnitEconomics {
  projectId: string;
  totalUsd: number;
  callCount: number;
  retryCount: number;
  failureCount: number;
  timeToFirstPreviewMs: number | null;
  regenerationCount: number;
  exported: boolean;
  zeroRegenExport: boolean;
  spendByProvider: Record<AIProviderName, number>;
}

const STORAGE_KEY = 'kreathief_unit_economics_v1';

class UnitEconomicsTelemetry {
  private projects = new Map<string, ProjectUnitEconomics>();
  private generationStartByProject = new Map<string, number>();

  constructor() {
    this.hydrate();
  }

  private hydrate() {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ProjectUnitEconomics[];
        parsed.forEach((p) => this.projects.set(p.projectId, p));
      }
    } catch {
      /* ignore malformed local telemetry */
    }
  }

  private persist() {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    try {
      const recent = Array.from(this.projects.values()).slice(-100);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
    } catch {
      /* ignore quota errors */
    }
  }

  private ensureProject(projectId: string): ProjectUnitEconomics {
    const id = projectId || 'default';
    let entry = this.projects.get(id);
    if (!entry) {
      entry = {
        projectId: id,
        totalUsd: 0,
        callCount: 0,
        retryCount: 0,
        failureCount: 0,
        timeToFirstPreviewMs: null,
        regenerationCount: 0,
        exported: false,
        zeroRegenExport: false,
        spendByProvider: { openrouter: 0, fal: 0, replicate: 0, local: 0 },
      };
      this.projects.set(id, entry);
    }
    return entry;
  }

  markGenerationStart(projectId: string, isRegeneration = false) {
    const entry = this.ensureProject(projectId);
    if (isRegeneration) {
      entry.regenerationCount += 1;
    }
    if (!this.generationStartByProject.has(projectId)) {
      this.generationStartByProject.set(projectId, Date.now());
    }
    this.persist();
  }

  markFirstPreviewReady(projectId: string) {
    const entry = this.ensureProject(projectId);
    const start = this.generationStartByProject.get(projectId);
    if (start && entry.timeToFirstPreviewMs === null) {
      entry.timeToFirstPreviewMs = Math.max(0, Date.now() - start);
    }
    this.persist();
  }

  recordProviderCall(record: Omit<ProviderCallRecord, 'timestamp'>) {
    const entry = this.ensureProject(record.projectId);
    entry.callCount += 1;
    entry.totalUsd = Number((entry.totalUsd + Math.max(0, record.estimatedUsd)).toFixed(6));
    entry.spendByProvider[record.provider] = Number(
      ((entry.spendByProvider[record.provider] || 0) + Math.max(0, record.estimatedUsd)).toFixed(6)
    );
    if (record.retried) {
      entry.retryCount += 1;
    }
    if (!record.succeeded) {
      entry.failureCount += 1;
    }
    this.persist();
  }

  markProjectExported(projectId: string) {
    const entry = this.ensureProject(projectId);
    entry.exported = true;
    entry.zeroRegenExport = entry.regenerationCount === 0;
    this.persist();
  }

  getProjectEconomics(projectId: string): ProjectUnitEconomics {
    return { ...this.ensureProject(projectId) };
  }

  getGlobalSummary() {
    const all = Array.from(this.projects.values());
    const exported = all.filter((p) => p.exported);
    const zeroRegenExports = exported.filter((p) => p.zeroRegenExport);
    const totalUsd = all.reduce((s, p) => s + p.totalUsd, 0);
    const totalCalls = all.reduce((s, p) => s + p.callCount, 0);
    const totalRetries = all.reduce((s, p) => s + p.retryCount, 0);

    return {
      trackedProjects: all.length,
      exportedProjects: exported.length,
      zeroRegenExportRate: exported.length > 0 ? Number((zeroRegenExports.length / exported.length).toFixed(3)) : 0,
      avgUsdPerExportedDesign: exported.length > 0 ? Number((totalUsd / exported.length).toFixed(4)) : 0,
      retryRate: totalCalls > 0 ? Number((totalRetries / totalCalls).toFixed(3)) : 0,
      totalUsd: Number(totalUsd.toFixed(4)),
    };
  }

  reset() {
    this.projects.clear();
    this.generationStartByProject.clear();
    this.persist();
  }
}

export const unitEconomicsTelemetry = new UnitEconomicsTelemetry();

if (typeof window !== 'undefined') {
  (window as any).__kreathiefTelemetry = unitEconomicsTelemetry;
}
