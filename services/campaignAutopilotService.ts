import type { Artboard, BrandKit } from '../types';
import { generateOmnichannelCampaign } from './omnichannelCampaignGenerator';
import { buildReelArtboardFromFlyer } from './flyerToReelService';
import { evaluateRetentionAndConstitution, type RetentionQaReport } from './retentionQaEngine';
import { exportArtboardsToSwipeableDeckHtml } from './deckExportService';
import type { MotionChoreographyPreset } from './aiMotionDirector';

/**
 * Autonomous Campaign Autopilot (Kill-Shot 4 — 1 Goal -> Full Campaign Package)
 * Orchestrates Kreathief's existing engines in one deterministic pipeline:
 *   1. Generates 6 synchronized editable campaign formats (1:1, 9:16, 16:9, 3:1, 1.91:1, 4:1)
 *   2. Turns the hero poster into an animated 9:16 Reel with 3-stage choreography
 *   3. Runs Retention QA + Anti-Generic Design Constitution + Grayscale Contrast Audit
 *   4. Emits a standalone swipeable HTML review deck ready for client sharing
 */

export interface CampaignAutopilotOptions {
  brandKit?: BrandKit | null;
  reelPreset?: MotionChoreographyPreset;
  bpm?: number;
}

export interface CampaignAutopilotPackage {
  campaignTitle: string;
  prompt: string;
  archetype: string;
  staticArtboards: Artboard[];
  reelArtboard: Artboard;
  allArtboards: Artboard[];
  reelDurationSec: number;
  qaReport: RetentionQaReport;
  reviewDeckHtml: string;
  manifest: {
    version: 1;
    generatedAt: string;
    formatCount: number;
    includesAnimatedReel: true;
    retentionScore: number;
    constitutionScore: number;
    grayscalePassRate: number;
  };
}

export async function runCampaignAutopilot(
  goalPrompt: string,
  options: CampaignAutopilotOptions = {}
): Promise<CampaignAutopilotPackage> {
  const cleanGoal = (goalPrompt || '').trim() || 'Product Launch Campaign';
  const campaign = await generateOmnichannelCampaign(cleanGoal, options.brandKit);
  const heroBoard = campaign.artboards[0];
  if (!heroBoard) {
    throw new Error('Campaign Autopilot generated zero artboards.');
  }

  const maxRightX = campaign.artboards.reduce((max, b) => Math.max(max, (b.x || 0) + (b.width || 1080)), 0);
  const reelRes = buildReelArtboardFromFlyer(heroBoard, {
    preset: options.reelPreset || 'ad_hook',
    bpm: options.bpm || 124,
    targetX: maxRightX + 160,
  });

  const allArtboards = [...campaign.artboards, reelRes.artboard];
  const qaReport = evaluateRetentionAndConstitution([reelRes.artboard]);
  const reviewDeckHtml = exportArtboardsToSwipeableDeckHtml(allArtboards, {
    title: campaign.campaignTitle || cleanGoal,
  });

  return {
    campaignTitle: campaign.campaignTitle,
    prompt: cleanGoal,
    archetype: campaign.archetype,
    staticArtboards: campaign.artboards,
    reelArtboard: reelRes.artboard,
    allArtboards,
    reelDurationSec: reelRes.durationSec,
    qaReport,
    reviewDeckHtml,
    manifest: {
      version: 1,
      generatedAt: new Date().toISOString(),
      formatCount: campaign.artboards.length,
      includesAnimatedReel: true,
      retentionScore: qaReport.retentionScore,
      constitutionScore: qaReport.constitutionScore,
      grayscalePassRate: qaReport.grayscalePassRate,
    },
  };
}
