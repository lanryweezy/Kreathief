import { log } from '../utils/log';
import { config } from '../config';

export type FunnelStage =
  | 'landing_view'
  | 'guest_editor_entered'
  | 'first_ai_or_explode'
  | 'export_modal_viewed'
  | 'first_export'
  | 'auth_viewed'
  | 'upgrade_viewed'
  | 'upgrade_clicked'
  | 'upgrade_completed';

export type AnalyticsEvent =
  | 'export_design'
  | 'generate_image'
  | 'apply_template'
  | 'undo'
  | 'redo'
  | 'add_layer'
  | 'delete_layer'
  | 'open_comment_mode'
  | 'share_design'
  | 'feedback_submitted'
  | 'auth_signup'
  | 'auth_signin'
  | 'auth_signout'
  | 'analyze_design'
  | 'agent_workflow'
  | 'magic_resize'
  | 'agent_chat'
  | 'perf_metric'
  | 'funnel_step'
  | 'upgrade_error';

export interface AnalyticsProvider {
  id: string;
  track(event: AnalyticsEvent, properties?: Record<string, any>): void;
}

class AnalyticsService {
  private isProduction = config.app.isProduction;
  private providers = new Map<string, AnalyticsProvider>();

  constructor() {
    // Register default providers
    if (this.isProduction && typeof window !== 'undefined') {
      this.registerProvider({
        id: 'plausible',
        track: (event, properties) => {
          if ((window as any).plausible) {
            (window as any).plausible(event, { props: properties });
          }
        },
      });

      this.registerProvider({
        id: 'google_analytics',
        track: (event, properties) => {
          if ((window as any).gtag) {
            (window as any).gtag('event', event, properties);
          }
        },
      });
    }
  }

  registerProvider(provider: AnalyticsProvider): void {
    this.providers.set(provider.id, provider);
  }

  track(event: AnalyticsEvent, properties?: Record<string, any>) {
    // Development logging
    if (config.app.isDevelopment) {
      log.info('[Analytics] Event tracked', { event, properties });
    }

    // Delegate to all registered providers
    for (const provider of this.providers.values()) {
      provider.track(event, properties);
    }
  }

  trackExport(format: string, quality?: number, properties?: Record<string, any>) {
    this.track('export_design', { format, quality, ...properties });
    this.trackFunnelStep('first_export', { format });
  }

  trackGeneration(prompt: string, mode: string) {
    this.track('generate_image', { prompt_length: prompt.length, mode });
    this.trackFunnelStep('first_ai_or_explode', { mode });
  }

  trackFunnelStep(stage: FunnelStage, metadata?: Record<string, string | number | boolean>) {
    const key = `kreathief_funnel_${stage}`;
    let alreadyRecorded = false;
    try {
      if (typeof sessionStorage !== 'undefined') {
        alreadyRecorded = sessionStorage.getItem(key) === '1';
        if (!alreadyRecorded) {
          sessionStorage.setItem(key, '1');
        }
      }
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('kreathief_funnel_summary');
        const summary = raw ? JSON.parse(raw) : {};
        if (!summary[stage]) {
          summary[stage] = Date.now();
          localStorage.setItem('kreathief_funnel_summary', JSON.stringify(summary));
        }
      }
    } catch {
      // Ignore storage failures in private mode
    }

    if (!alreadyRecorded) {
      const device =
        metadata?.device ?? (typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'desktop');
      this.track('funnel_step', { stage, device, ...metadata });
    }
  }

  getFunnelSummary(): Partial<Record<FunnelStage, number>> {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('kreathief_funnel_summary');
        return raw ? JSON.parse(raw) : {};
      }
    } catch {
      // Ignore
    }
    return {};
  }

  trackTemplateApply(templateId: string, templateName: string) {
    this.track('apply_template', { templateId, templateName });
  }

  trackAction(action: 'undo' | 'redo') {
    this.track(action);
  }
}

export const analyticsService = new AnalyticsService();
