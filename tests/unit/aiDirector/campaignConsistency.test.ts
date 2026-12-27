import { beforeEach, describe, expect, it } from 'vitest';
import type { Artboard, ImageLayer, ShapeLayer, TextLayer } from '../../../types';
import { auditCampaignConsistency, syncCampaignToHero } from '../../../services/aiDirector/campaignConsistencyEngine';
import { executeStudioTool, selectOpenRouterToolsForIntent } from '../../../services/studioToolRegistry';
import { filterSlashCommands } from '../../../utils/promptEnhancer';
import { useStore } from '../../../store/useStore';

function buildDriftedCampaign(): Artboard[] {
  const heroHeadline: TextLayer = {
    id: 'h_hl',
    type: 'text',
    name: 'Headline',
    text: 'LAGOS DESIGN WEEK',
    x: 80,
    y: 120,
    width: 780,
    height: 110,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 68,
    fontFamily: 'Syne',
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#FFFFFF',
    letterSpacing: -1,
    lineHeight: 1.05,
    textTransform: 'uppercase',
  };

  const heroMeta: TextLayer = {
    id: 'h_meta',
    type: 'text',
    name: 'Footer Meta',
    text: 'OCT 24 | $45 VIP | https://kreathief.com',
    x: 80,
    y: 1180,
    width: 840,
    height: 44,
    rotation: 0,
    opacity: 0.9,
    locked: false,
    visible: true,
    fontSize: 22,
    fontFamily: 'Inter',
    fontWeight: '600',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#E2E8F0',
    letterSpacing: 0.5,
    lineHeight: 1.2,
    textTransform: 'none',
  };

  const heroCtaBg: ShapeLayer = {
    id: 'h_cta_bg',
    type: 'rectangle',
    name: 'CTA Button',
    x: 80,
    y: 960,
    width: 280,
    height: 70,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#10B981',
    cornerRadius: 12,
  };

  const heroCtaTxt: TextLayer = {
    id: 'h_cta_txt',
    type: 'text',
    name: 'CTA Label',
    text: 'BOOK VIP PASS',
    x: 110,
    y: 980,
    width: 220,
    height: 32,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 22,
    fontFamily: 'Inter',
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'center',
    color: '#090A0F',
    letterSpacing: 0.8,
    lineHeight: 1.1,
    textTransform: 'uppercase',
  };

  const heroLogo: ImageLayer = {
    id: 'h_logo',
    type: 'image',
    name: 'Brand Logo',
    src: 'https://example.com/logo.png',
    x: 880,
    y: 60,
    width: 120,
    height: 48,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    cornerRadius: 0,
  };

  const hero: Artboard = {
    id: 'ab_hero',
    name: 'IG 4:5 Hero',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#090A0F',
    layers: [heroHeadline, heroMeta, heroCtaBg, heroCtaTxt, heroLogo],
  };

  // Sibling 9:16 Reel with stale price ($29), stale CTA, wrong font (Arial), wrong CTA color (#F97316), and missing logo
  const reel: Artboard = {
    id: 'ab_reel',
    name: '9:16 Story Reel',
    x: 1200,
    y: 0,
    width: 1080,
    height: 1920,
    backgroundColor: '#090A0F',
    layers: [
      { ...heroHeadline, id: 'r_hl', fontFamily: 'Arial', y: 220 },
      { ...heroMeta, id: 'r_meta', text: 'OCT 14 | $29 VIP', y: 1700 },
      { ...heroCtaBg, id: 'r_cta_bg', color: '#F97316', y: 1460 },
      { ...heroCtaTxt, id: 'r_cta_txt', text: 'REGISTER NOW', y: 1480 },
    ],
  };

  return [hero, reel];
}

describe('Cross-Artboard Campaign Consistency & Drift Sync Engine', () => {
  beforeEach(() => {
    const boards = buildDriftedCampaign();
    useStore.setState({
      artboards: boards,
      activeArtboardId: boards[0].id,
      selectedLayerIds: [],
    });
  });

  it('audits multi-artboard fact, CTA, typography, accent, and logo drift and syncs back to 100% Locked', () => {
    const boards = buildDriftedCampaign();
    const auditBefore = auditCampaignConsistency(boards, 'ab_hero');

    expect(auditBefore.auditedSiblingCount).toBe(1);
    expect(auditBefore.cohesionScore).toBeLessThan(70);
    expect(auditBefore.findings.some((f) => f.category === 'fact-drift')).toBe(true);
    expect(auditBefore.findings.some((f) => f.category === 'cta-drift')).toBe(true);
    expect(auditBefore.findings.some((f) => f.category === 'typography-drift')).toBe(true);
    expect(auditBefore.findings.some((f) => f.category === 'accent-drift')).toBe(true);
    expect(auditBefore.findings.some((f) => f.category === 'logo-missing')).toBe(true);

    const synced = syncCampaignToHero(boards, 'ab_hero');
    expect(synced.syncedArtboardIds).toEqual(['ab_reel']);

    const syncedReel = synced.artboards.find((a) => a.id === 'ab_reel')!;
    // Aspect ratio geometry preserved
    expect(syncedReel.width).toBe(1080);
    expect(syncedReel.height).toBe(1920);

    const auditAfter = auditCampaignConsistency(synced.artboards, 'ab_hero');
    expect(auditAfter.cohesionScore).toBe(100);
    expect(auditAfter.cohesionGrade).toBe('Locked');
    expect(auditAfter.findings.length).toBe(0);
  });

  it('executes audit_and_sync_campaign_consistency tool, intent routing, and /sync-campaign autocomplete', async () => {
    const outcome = await executeStudioTool('audit_and_sync_campaign_consistency', { autoSync: true });
    expect(outcome.success).toBe(true);
    expect(outcome.didMutate).toBe(true);
    expect(outcome.data?.afterScore).toBe(100);
    expect(outcome.data?.cohesionGrade).toBe('Locked');

    const routed = selectOpenRouterToolsForIntent('check campaign drift and sync all sibling artboards').map(
      (t) => t.function.name
    );
    expect(routed).toContain('audit_and_sync_campaign_consistency');

    expect(filterSlashCommands('/sync').some((c) => c.command === '/sync-campaign')).toBe(true);
  });
});
