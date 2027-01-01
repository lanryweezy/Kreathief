import { v4 as uuidv4 } from '../../../utils/uuid';
import { NavTab, type SpatialPin } from '../../../types';
import {
  rebuildArtboardsFromMotionBlueprint,
  selectMotionBlueprintForPrompt,
} from '../../../services/motionBlueprintEngine';
import { generateStaticAdBatch, AD_BATCH_PRODUCT_PRESETS } from '../../../services/adBatchEngine';
import { generateLaunchDropKit } from '../../../services/launchDropEngine';
import {
  fitArtboardInViewport,
  getActiveBrandKit,
  resolveSurfaceFxPatch,
  resolveTargetLayerForCopilot,
  type UnifiedStoreGet,
} from './sharedHelpers';

/**
 * Route Handler: `specialized_panel`
 * Dispatches specialized local/studio workflows: 3D Mockup Studio, Text Effects FX,
 * Motion.md Launch Film blueprints, 12-Angle Static Ad Batch, and 6-Piece Launch Drops.
 */
export async function handleSpecializedPanelRoute(params: {
  trimmed: string;
  finalPrompt: string;
  now: number;
  decision: string;
  activeLayerCount: number;
  overridePin?: SpatialPin | null;
  get: UnifiedStoreGet;
}): Promise<void> {
  const { trimmed, finalPrompt, now, decision, activeLayerCount, overridePin, get } = params;
  const curState = get();

  if (decision === 'product_mockup') {
    curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
    curState.setActiveTab?.(NavTab.MOCKUP);
    curState.addMessage({
      id: uuidv4(),
      role: 'assistant',
      content:
        'Opened the 3D Mockup Studio for your active design. Pick a product surface to preview lighting, perspective warp, and print finishes.',
      timestamp: Date.now(),
      didMutate: false,
    });
    return;
  }

  if (decision === 'text_effects_agent') {
    curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
    const targetLayer = resolveTargetLayerForCopilot(curState, trimmed);
    curState.setActiveTab?.(NavTab.TEXT_AGENT);
    if (targetLayer && targetLayer.type === 'text') {
      const lowerFx = trimmed.toLowerCase();
      const fxId = lowerFx.includes('gold')
        ? 'gold-chrome'
        : lowerFx.includes('neon')
          ? 'neon-glow'
          : lowerFx.includes('shadow') || lowerFx.includes('3d')
            ? 'hard-shadow'
            : 'liquid-chrome';
      const fxPatch = resolveSurfaceFxPatch(fxId);
      curState.saveToHistory?.();
      curState.updateLayer?.(targetLayer.id, fxPatch as any);
      curState.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: `Applied automatic local ${fxId.replace('-', ' ')} surface FX directly to "${targetLayer.name || 'Headline'}" (0 credits, no model call) and opened the Text Effects studio for further fine-tuning.`,
        timestamp: Date.now(),
        didMutate: true,
      });
    } else {
      curState.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content:
          'Opened the Text Effects studio so you can apply curved warps, metallic/rhinestone finishes, and custom lettering.',
        timestamp: Date.now(),
        didMutate: false,
      });
    }
    return;
  }

  if (decision === 'video_generation') {
    curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
    const wantsAutonomousFilm =
      /\b(launch|create|build|make|generate|film|tour|reel|promo|teaser|video|motion\.md|blueprint|screenshot|showcase|intro)\b/i.test(
        trimmed
      );

    if (wantsAutonomousFilm) {
      const selection = selectMotionBlueprintForPrompt(trimmed);
      const activeKit = getActiveBrandKit(curState);
      const canvasScreenshots: string[] = [];
      for (const b of curState.artboards || []) {
        for (const l of b.layers || []) {
          if (l.type === 'image' && (l as any).src && !canvasScreenshots.includes((l as any).src)) {
            canvasScreenshots.push((l as any).src);
          }
        }
      }
      if (activeKit?.productCutouts?.[0]?.src && !canvasScreenshots.includes(activeKit.productCutouts[0].src)) {
        canvasScreenshots.push(activeKit.productCutouts[0].src);
      }

      const resolvedBrand = selection.brandName || activeKit?.name || 'Kreathief';
      const rebuilt = rebuildArtboardsFromMotionBlueprint(selection.blueprint, {
        brandName: resolvedBrand,
        tagline:
          trimmed.length <= 90 && !/^(create|build|make|generate)\b/i.test(trimmed)
            ? trimmed
            : `${resolvedBrand} - Design, animate, and launch from one editable studio.`,
        productUrl: activeKit?.domain || 'kreathief.com',
        ctaText: 'START FREE',
        heroImageUrl: canvasScreenshots[0],
        screenshotUrls: canvasScreenshots,
        autoAttachSfx: true,
        sfxKitId: selection.sfxKitId,
        brandKit: activeKit,
        useBrandKitColors: Boolean(activeKit),
        useBrandKitFonts: Boolean(activeKit),
        includeLogo: Boolean(activeKit),
        aspectOverride: selection.aspectOverride,
      });

      curState.saveToHistory?.();
      curState.setArtboards?.(rebuilt.artboards);
      curState.setActiveArtboardId?.(rebuilt.artboards[0].id);
      curState.setActiveTab?.(NavTab.MOTION);
      curState.setShowMotionTimeline?.(true);
      curState.setMotionDuration?.(rebuilt.artboards[0].motionSettings?.duration || 2.4);
      curState.setMotionCurrentTime?.(0.6);
      fitArtboardInViewport(get, rebuilt.artboards[0]);

      const shotSummary =
        canvasScreenshots.length > 0
          ? ` Grounded ${canvasScreenshots.length} real visual${canvasScreenshots.length === 1 ? '' : 's'} from your canvas.`
          : '';

      curState.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: `Built a ${rebuilt.sceneCount}-scene (${rebuilt.totalDurationSec}s, ${rebuilt.blueprint.aspectRatio}) editable launch film via automatic Motion.md blueprint "${rebuilt.blueprint.name}" with ${selection.sfxKitId} procedural SFX (local rule-based builder, 0 credits, no model call; automatic contrast check min ${rebuilt.minContrastRatio}:1).${shotSummary} Every layer, text block, and browser frame stays 100% editable on the timeline.`,
        timestamp: Date.now(),
        didMutate: true,
      });
    } else {
      curState.setActiveTab?.(NavTab.MOTION);
      curState.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: 'Opened the Motion Studio so you can choreograph layer entrances or export a short video reel.',
        timestamp: Date.now(),
        didMutate: false,
      });
    }
    return;
  }

  if (decision === 'omnichannel_campaign') {
    const wantsAdBatch = /\b(ad\s*batch|12\s*(?:static\s*)?ads?|static\s*ad\s*batch|meta\s*ads?\s*batch)\b/i.test(
      trimmed
    );
    const wantsLaunchDrop = /\b(launch\s*drop|6-piece|six-piece|launch\s*kit|product\s*launch\s*pack)\b/i.test(trimmed);

    if (wantsAdBatch) {
      curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
      const activeKit = getActiveBrandKit(curState);
      const forMatch = trimmed.match(/\bfor\s+([A-Z][A-Za-z0-9&-]+(?:\s+[A-Z][A-Za-z0-9&-]+){0,2})/);
      const brandName = forMatch ? forMatch[1].trim() : activeKit?.name || 'Street Heart';
      const isStreetwear = /\b(streetwear|hoodie|crewneck|450gsm|merch|apparel|fashion)\b/i.test(trimmed);
      const isSkincare = /\b(skincare|serum|beauty|glow|cosmetic)\b/i.test(trimmed);
      const styleId = isStreetwear ? 'streetwear-drop' : isSkincare ? 'luxury-sand' : 'obsidian-dtc';
      const productImg =
        activeKit?.productCutouts?.[0]?.src ||
        (isStreetwear
          ? AD_BATCH_PRODUCT_PRESETS[0].src
          : isSkincare
            ? AD_BATCH_PRODUCT_PRESETS[6].src
            : AD_BATCH_PRODUCT_PRESETS[4].src);

      const batch = generateStaticAdBatch({
        brandName,
        productName: isStreetwear ? '450GSM Acid-Wash Boxy Hoodie' : `${brandName} Studio Offer`,
        headline:
          trimmed.length <= 100 && !/^(create|build|make|generate)\b/i.test(trimmed)
            ? trimmed
            : `${brandName} engineered to outperform generic alternatives.`,
        offerPrice: isStreetwear ? '$88' : '$15/mo',
        compareAtPrice: isStreetwear ? '$130' : '$49/mo',
        ctaText: isStreetwear ? 'Shop Drop' : 'Start Free',
        productUrl: activeKit?.domain || 'kreathief.com',
        productImageUrl: productImg,
        styleId,
        brandKit: activeKit,
        lockBrandKit: Boolean(activeKit),
      });

      const stagedBoards = batch.ads.map((v, idx) => ({
        ...v.artboard,
        x: (idx % 4) * 1240,
        y: Math.floor(idx / 4) * 2040,
      }));

      curState.saveToHistory?.();
      curState.setArtboards?.(stagedBoards);
      curState.setActiveArtboardId?.(stagedBoards[0].id);
      fitArtboardInViewport(get, stagedBoards[0]);

      curState.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: `Built a 12-Angle Static Ad Batch for "${brandName}" via automatic rule-based templates (${styleId}, 4:5 Feed + 1:1 Square + 9:16 Story, 0 credits, no model call; automatic contrast check min ${batch.minContrastRatio}:1). All 12 editable ad artboards are staged on your canvas.`,
        timestamp: Date.now(),
        didMutate: true,
      });
      return;
    }

    if (wantsLaunchDrop) {
      curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
      const activeKit = getActiveBrandKit(curState);
      const forMatch = trimmed.match(/\bfor\s+([A-Z][A-Za-z0-9&-]+(?:\s+[A-Z][A-Za-z0-9&-]+){0,2})/);
      const brandName = forMatch ? forMatch[1].trim() : activeKit?.name || 'Kreathief';
      const kit = generateLaunchDropKit({
        rawInput: trimmed,
        brandName,
        productUrl: activeKit?.domain || 'kreathief.com',
        brandKit: activeKit,
        lockBrandKit: Boolean(activeKit),
      });

      const stagedBoards = kit.pieces.map((p, idx) => ({
        ...p.artboards[0],
        name: `${String(idx + 1).padStart(2, '0')} - ${p.title}`,
        x: (idx % 3) * 2060,
        y: Math.floor(idx / 3) * 2060,
      }));

      curState.saveToHistory?.();
      curState.setArtboards?.(stagedBoards);
      curState.setActiveArtboardId?.(stagedBoards[0].id);
      fitArtboardInViewport(get, stagedBoards[0]);

      curState.addMessage({
        id: uuidv4(),
        role: 'assistant',
        content: `Built a 6-Piece Launch Drop for "${brandName}" via automatic rule-based templates (16:9 Launch Film, 9:16 Reel, 4:5 Feed Post, X Header, Product Hunt Card, and 450GSM Mockup — 0 credits, no model call). All 6 editable pieces are staged on your workspace.`,
        timestamp: Date.now(),
        didMutate: true,
      });
      return;
    }

    if (activeLayerCount > 0) {
      curState.multiplyActiveArtboardCampaign();
      return;
    }
  }

  if (activeLayerCount > 0) {
    await curState.sendMessage(trimmed, overridePin);
  } else {
    await curState.runAgenticWorkflow(finalPrompt);
  }
}
