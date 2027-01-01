import {
  ART_DIRECTION_RATIO_OPTIONS,
  buildBrandGuardrailA2UISurface,
  refreshLiveContrastInSurface,
  type A2UISurface,
  type A2UIUserAction,
} from '../../../services/a2uiProtocol';
import { enforceBrandKitGuardrails } from '../../../services/brandGuardrailsEngine';
import { computeWcagContrastRatio } from '../../../services/canvasDesignLinter';
import {
  getActiveArtboard,
  getActiveBrandKit,
  repairPrintPreflightBoard,
  resolveSurfaceFxPatch,
  triggerBrowserBlobDownload,
  type UnifiedStoreGet,
  type UnifiedStoreSet,
} from './sharedHelpers';

/**
 * Route Handler: A2UI Interactive Surface Actions
 * Isolates billing checkout (Paystack/Stripe), art-direction form submit,
 * post-explode copy/translation/PSD/video actions, guardrail repair, and live layer sliders.
 */
export async function handleA2UIUserAction(params: {
  userAction: A2UIUserAction;
  get: UnifiedStoreGet;
  set: UnifiedStoreSet;
  replaceSurfaceInState: (targetId: string, updater: (surf: A2UISurface) => A2UISurface) => void;
}): Promise<void> {
  const { userAction, get, set, replaceSurfaceInState } = params;
  const state = get();
  const { surfaceId, action, payload = {}, dataModel } = userAction;

  const MUTATING_A2UI_ACTIONS = new Set([
    'post_explode.edit_copy',
    'post_explode.translate_copy',
    'post_explode.apply_brand_kit',
    'post_explode.multiply_campaign',
    'layer.update_prop',
    'layer.apply_surface_fx',
    'layer.fix_contrast',
    'guardrail.fix_all',
  ]);
  const tracksGroupedUndo = MUTATING_A2UI_ACTIONS.has(action);
  if (tracksGroupedUndo) {
    get().captureGroupedSnapshot?.(`a2ui:${surfaceId}`);
    state.beginBatch?.();
  }

  let mutatedCanvas = false;
  const runA2UIActionBody = async () => {
    if (
      action === 'art_direction.select_palette' ||
      action === 'art_direction.select_ratio' ||
      action === 'art_direction.select_mood' ||
      action === 'art_direction.answer_field'
    ) {
      if (action === 'art_direction.answer_field') {
        const fieldKey = String(payload.fieldKey || '');
        const fieldVal = String(payload.value ?? '');
        if (fieldKey) {
          replaceSurfaceInState(surfaceId, (surf) => ({
            ...surf,
            dataModel: {
              ...surf.dataModel,
              answers: { ...((surf.dataModel.answers as Record<string, unknown>) || {}), [fieldKey]: fieldVal },
            },
          }));
        }
        return;
      }
      const patch: Record<string, unknown> = {};
      if (payload.paletteId) {
        patch.paletteId = payload.paletteId;
      }
      if (payload.value && action === 'art_direction.select_ratio') {
        patch.aspectRatio = payload.value;
      }
      if (payload.value && action === 'art_direction.select_mood') {
        patch.mood = payload.value;
      }
      get().updateA2UISurfaceData(surfaceId, patch);
      return;
    }

    if (action === 'art_direction.dismiss') {
      get().dismissA2UISurface(surfaceId);
      get().dismissClarification?.();
      return;
    }

    if (action === 'art_direction.apply_and_generate') {
      const paletteList = (Array.isArray(dataModel.palettes) ? dataModel.palettes : []) as Array<{
        id: string;
        label: string;
        colors: string[];
      }>;
      const selectedPalette = paletteList.find((p) => p.id === dataModel.paletteId) || paletteList[0];
      const selectedRatio =
        ART_DIRECTION_RATIO_OPTIONS.find((r) => r.id === dataModel.aspectRatio) || ART_DIRECTION_RATIO_OPTIONS[0];
      const mood = String(dataModel.mood || 'Editorial Luxury');
      const originalPrompt = String(dataModel.prompt || state.agentIntent || 'Design poster');
      const fieldAnswers = (
        dataModel.answers && typeof dataModel.answers === 'object' ? dataModel.answers : {}
      ) as Record<string, string>;
      const nonEmptyAnswers: Record<string, string> = {};
      const answerClauses: string[] = [];
      for (const [k, v] of Object.entries(fieldAnswers)) {
        const clean = String(v || '').trim();
        if (clean) {
          nonEmptyAnswers[k] = clean;
          answerClauses.push(`${k}: ${clean}`);
        }
      }

      state.setCanvasSize?.({
        name: selectedRatio.label,
        width: selectedRatio.width,
        height: selectedRatio.height,
      });

      const activeBoard = getActiveArtboard(get());
      if (activeBoard && (!activeBoard.layers || activeBoard.layers.length === 0)) {
        set((cur: any) => ({
          artboards: (cur.artboards || []).map((ab: any) =>
            ab.id === activeBoard.id ? { ...ab, width: selectedRatio.width, height: selectedRatio.height } : ab
          ),
        }));
      }

      get().updateCreativeBriefMemory({
        palette: selectedPalette?.colors || [],
        creative_direction: mood,
        dimensions: { width: selectedRatio.width, height: selectedRatio.height },
      });
      get().dismissA2UISurface(surfaceId);

      set((cur: any) => ({
        agentAnswers: { ...(cur.agentAnswers || {}), ...nonEmptyAnswers, judgment: 'true' },
        agentClarification: null,
      }));

      const extraInfo = answerClauses.length > 0 ? ` ${answerClauses.join('. ')}.` : '';
      const directionPrompt = `Design brief: ${originalPrompt}.${extraInfo} Palette: ${selectedPalette ? `${selectedPalette.label} (${selectedPalette.colors.join(', ')})` : 'curated luxury'}. Size: ${selectedRatio.width}x${selectedRatio.height} (${selectedRatio.label}). Mood: ${mood}.`;

      await get().runAgenticWorkflow(directionPrompt);
      return;
    }

    if (action === 'art_direction.proceed_assumptions') {
      get().dismissA2UISurface(surfaceId);
      await get().proceedWithAssumptions?.();
      return;
    }

    if (action === 'post_explode.edit_copy') {
      const layerId = String(payload.layerId || '');
      const text = String(payload.text ?? '');
      if (layerId) {
        mutatedCanvas = true;
        state.updateLayer?.(layerId, { text } as any);
        replaceSurfaceInState(surfaceId, (surf) => ({
          ...surf,
          dataModel: {
            ...surf.dataModel,
            copy: { ...((surf.dataModel.copy as Record<string, unknown>) || {}), [layerId]: text },
          },
        }));
      }
      return;
    }

    if (action === 'post_explode.translate_copy') {
      const targetLanguage = String(payload.language || '').trim();
      const activeBoard = getActiveArtboard(state);
      if (!targetLanguage || !activeBoard) {
        return;
      }
      const idSet = new Set<string>(
        Array.isArray(dataModel.explodedTextLayerIds) ? (dataModel.explodedTextLayerIds as string[]) : []
      );
      const targetTexts = (activeBoard.layers || []).filter(
        (l: any) => l.type === 'text' && (idSet.size === 0 || idSet.has(l.id))
      ) as any[];
      const shapeIdSet = new Set<string>(
        Array.isArray(dataModel.explodedShapeLayerIds) ? (dataModel.explodedShapeLayerIds as string[]) : []
      );
      const targetShapes = (activeBoard.layers || []).filter(
        (l: any) => shapeIdSet.has(l.id) && (l.type === 'rectangle' || l.type === 'circle' || l.type === 'pill')
      ) as any[];

      const { localizeExtractedTextLayers } = await import('../../../services/hybridLayerExploder');
      const localized = await localizeExtractedTextLayers(targetTexts, targetShapes, targetLanguage);
      const byId = new Map(localized.map((tl) => [tl.id, tl]));
      const nextCopyMap: Record<string, string> = {
        ...((dataModel.copy as Record<string, string>) || {}),
      };
      localized.forEach((tl) => {
        nextCopyMap[tl.id] = tl.text;
      });

      mutatedCanvas = true;
      set((cur: any) => ({
        artboards: (cur.artboards || []).map((ab: any) =>
          ab.id === activeBoard.id
            ? {
                ...ab,
                layers: (ab.layers || []).map((l: any) => byId.get(l.id) || l),
              }
            : ab
        ),
      }));
      replaceSurfaceInState(surfaceId, (surf) => ({
        ...surf,
        dataModel: { ...surf.dataModel, copy: nextCopyMap },
      }));
      state.addToast?.(`Translated ${localized.length} text layer(s) to ${targetLanguage}.`, 'success');
      return;
    }

    if (action === 'post_explode.apply_brand_kit') {
      const activeBoard = getActiveArtboard(state);
      const brandKit = getActiveBrandKit(state);
      if (!activeBoard || !brandKit) {
        return;
      }
      const textIdSet = new Set<string>(
        Array.isArray(dataModel.explodedTextLayerIds) ? (dataModel.explodedTextLayerIds as string[]) : []
      );
      const shapeIdSet = new Set<string>(
        Array.isArray(dataModel.explodedShapeLayerIds) ? (dataModel.explodedShapeLayerIds as string[]) : []
      );
      const clonedTexts = (activeBoard.layers || [])
        .filter((l: any) => l.type === 'text' && (textIdSet.size === 0 || textIdSet.has(l.id)))
        .map((l: any) => ({ ...l }));
      const clonedShapes = (activeBoard.layers || [])
        .filter(
          (l: any) => shapeIdSet.has(l.id) && (l.type === 'rectangle' || l.type === 'circle' || l.type === 'pill')
        )
        .map((l: any) => ({ ...l }));

      const { applyBrandKitToExplodedLayers } = await import('../../../services/hybridLayerExploder');
      applyBrandKitToExplodedLayers(clonedShapes, clonedTexts, brandKit);
      const byId = new Map<string, any>([
        ...clonedTexts.map((t: any) => [t.id, t] as const),
        ...clonedShapes.map((s: any) => [s.id, s] as const),
      ]);

      mutatedCanvas = true;
      state.saveToHistory?.();
      set((cur: any) => ({
        artboards: (cur.artboards || []).map((ab: any) =>
          ab.id === activeBoard.id ? { ...ab, layers: (ab.layers || []).map((l: any) => byId.get(l.id) || l) } : ab
        ),
      }));
      state.addToast?.(`Applied "${brandKit.name}" Brand Kit to exploded layers.`, 'success');
      return;
    }

    if (action === 'post_explode.export_psd') {
      const activeBoard = getActiveArtboard(state);
      if (!activeBoard) {
        return;
      }
      const { exportLayersToPsd } = await import('../../../services/psdService');
      const blob = await exportLayersToPsd(
        activeBoard.width || 1080,
        activeBoard.height || 1080,
        activeBoard.layers || []
      );
      const safeName = String(dataModel.sourceLayerName || activeBoard.name || 'kreathief-layers').replace(
        /[^a-z0-9-_]/gi,
        '_'
      );
      triggerBrowserBlobDownload(blob, `${safeName}.psd`);
      state.addToast?.('Exported multi-layer .PSD file.', 'success');
      return;
    }

    if (action === 'post_explode.export_video') {
      const activeBoard = getActiveArtboard(state);
      if (!activeBoard) {
        return;
      }
      const clonedLayers = (activeBoard.layers || []).map((l: any) => ({ ...l }));
      const imageLayers = clonedLayers.filter((l: any) => l.type === 'image');
      const bgLayer = imageLayers[0] || ({} as any);
      const objLayers = imageLayers.slice(1);
      const shapeLayers = clonedLayers.filter(
        (l: any) => l.type === 'rectangle' || l.type === 'circle' || l.type === 'pill'
      );
      const textLayers = clonedLayers.filter((l: any) => l.type === 'text');
      const { applyKineticPosterChoreography } = await import('../../../services/hybridLayerExploder');
      applyKineticPosterChoreography(bgLayer, objLayers, shapeLayers, textLayers);
      const animatedBoard = { ...activeBoard, layers: clonedLayers };
      set((cur: any) => ({
        artboards: (cur.artboards || []).map((ab: any) => (ab.id === activeBoard.id ? animatedBoard : ab)),
      }));
      const { exportArtboardToVideo, getSupportedVideoMimeType } = await import('../../../services/videoExportService');
      const blob = await exportArtboardToVideo(animatedBoard, { fps: 30, durationSeconds: 4, scale: 1 });
      const ext = getSupportedVideoMimeType().includes('mp4') ? 'mp4' : 'webm';
      const safeName = String(dataModel.sourceLayerName || activeBoard.name || 'kreathief-kinetic').replace(
        /[^a-z0-9-_]/gi,
        '_'
      );
      triggerBrowserBlobDownload(blob, `${safeName}.${ext}`);
      state.addToast?.(`Exported animated kinetic video (.${ext}).`, 'success');
      return;
    }

    if (action === 'post_explode.multiply_campaign') {
      const campRes = get().multiplyActiveArtboardCampaign();
      if (campRes) {
        mutatedCanvas = true;
      }
      return;
    }

    if (action === 'layer.update_prop') {
      const layerId = String(dataModel.layerId || '');
      const propKey = String(payload.propKey || '');
      const value = payload.value;
      if (!layerId || !propKey) {
        return;
      }
      const patch: Record<string, any> =
        propKey === 'opacityPct' ? { opacity: Math.max(0.05, Math.min(1, Number(value) / 100)) } : { [propKey]: value };
      mutatedCanvas = true;
      state.updateLayer?.(layerId, patch);

      if (propKey === 'color') {
        const bg = String(dataModel.artboardBackgroundColor || getActiveArtboard(state)?.backgroundColor || '#0B0B0D');
        replaceSurfaceInState(surfaceId, (surf) => refreshLiveContrastInSurface(surf, String(value), bg));
      } else {
        get().updateA2UISurfaceData(surfaceId, { [propKey]: value });
      }
      return;
    }

    if (action === 'layer.apply_surface_fx') {
      const layerId = String(dataModel.layerId || '');
      const fxId = String(payload.value || 'flat');
      if (!layerId) {
        return;
      }
      mutatedCanvas = true;
      const fxPatch = resolveSurfaceFxPatch(fxId);
      state.updateLayer?.(layerId, fxPatch);
      const bg = String(dataModel.artboardBackgroundColor || getActiveArtboard(state)?.backgroundColor || '#0B0B0D');
      if (typeof fxPatch.color === 'string') {
        replaceSurfaceInState(surfaceId, (surf) =>
          refreshLiveContrastInSurface(
            { ...surf, dataModel: { ...surf.dataModel, surfaceFX: fxId } },
            fxPatch.color,
            bg
          )
        );
      } else {
        get().updateA2UISurfaceData(surfaceId, { surfaceFX: fxId });
      }
      return;
    }

    if (action === 'layer.fix_contrast') {
      const layerId = String(dataModel.layerId || '');
      if (!layerId) {
        return;
      }
      mutatedCanvas = true;
      const bg = String(dataModel.artboardBackgroundColor || getActiveArtboard(state)?.backgroundColor || '#0B0B0D');
      const whiteRatio = computeWcagContrastRatio('#FFFFFF', bg) ?? 1;
      const darkRatio = computeWcagContrastRatio('#0B0B0D', bg) ?? 1;
      const bestColor = whiteRatio >= darkRatio ? '#FFFFFF' : '#0B0B0D';
      state.updateLayer?.(layerId, { color: bestColor } as any);
      replaceSurfaceInState(surfaceId, (surf) => refreshLiveContrastInSurface(surf, bestColor, bg));
      state.addToast?.(`Updated fill to ${bestColor} for WCAG AA/AAA contrast.`, 'success');
      return;
    }

    if (action === 'layer.trigger_explode') {
      const layerId = String(dataModel.layerId || '');
      await get().explodeImageLayer(layerId || undefined);
      return;
    }

    if (action === 'guardrail.select_layer') {
      const layerId = String(payload.layerId || '');
      if (layerId) {
        state.selectLayer?.(layerId);
      }
      return;
    }

    if (action === 'guardrail.fix_all') {
      const activeBoard = getActiveArtboard(state);
      if (!activeBoard) {
        return;
      }
      mutatedCanvas = true;
      const brandKit = getActiveBrandKit(state);
      state.saveToHistory?.();

      const { artboard: brandRepaired } = enforceBrandKitGuardrails(activeBoard, brandKit);
      const { artboard: fullyRepaired } = repairPrintPreflightBoard(brandRepaired);

      set((cur: any) => ({
        artboards: (cur.artboards || []).map((ab: any) => (ab.id === activeBoard.id ? fullyRepaired : ab)),
      }));

      const nextSurface = buildBrandGuardrailA2UISurface({
        artboard: fullyRepaired,
        brandKit,
      });
      const rebuilt: A2UISurface = { ...nextSurface, surfaceId, hasMutations: true };
      replaceSurfaceInState(surfaceId, () => rebuilt);
      state.addToast?.(`Repaired board (${rebuilt.dataModel.score}/100 on Brand & Print Preflight).`, 'success');
      return;
    }

    if (action === 'guardrail.export_print_pdf') {
      const activeBoard = getActiveArtboard(state);
      if (!activeBoard) {
        return;
      }
      const { exportToPrintPDF } = await import('../../../services/exportService');
      await exportToPrintPDF(
        activeBoard.width || 1080,
        activeBoard.height || 1080,
        activeBoard.layers || [],
        activeBoard.name || 'kreathief-print',
        { bleed: true, cropMarks: true, cmyk: true } as any
      );
      state.addToast?.('Exported 300 DPI Print PDF with 3mm bleed & crop marks.', 'success');
      return;
    }

    if (action === 'billing.select_tier') {
      const planTier = String(payload.value || 'pro_monthly');
      get().updateA2UISurfaceData(surfaceId, { planTier });
      return;
    }

    if (action === 'billing.checkout_paystack') {
      const planTier = String(dataModel.planTier || 'pro_monthly') as any;
      try {
        const { billingService } = await import('../../../services/billingService');
        const checkoutUrl = await billingService.createPaystackCheckout(undefined, planTier);
        billingService.redirectToCheckout(checkoutUrl);
      } catch (err: any) {
        state.addToast?.(err?.message || 'Could not start Paystack checkout.', 'error');
      }
      return;
    }

    if (action === 'billing.checkout_stripe') {
      const planTier = String(dataModel.planTier || 'pro_monthly');
      const priceId =
        planTier === 'pro_annual'
          ? 'price_pro_annual'
          : planTier === 'credit_pack'
            ? 'price_credit_pack'
            : 'price_pro_monthly';
      try {
        const { billingService } = await import('../../../services/billingService');
        const checkoutUrl = await billingService.createStripeCheckout(priceId);
        billingService.redirectToCheckout(checkoutUrl);
      } catch (err: any) {
        state.addToast?.(err?.message || 'Could not start Stripe checkout.', 'error');
      }
      return;
    }

    if (action === 'billing.open_pricing_modal') {
      (state as any).setShowPricingModal?.(true);
    }
  };

  try {
    await runA2UIActionBody();
  } finally {
    if (tracksGroupedUndo) {
      set((cur: any) => {
        const nextDepth = Math.max(0, (cur.__batchDepth || 1) - 1);
        return {
          __batchDepth: nextDepth,
          __hasPendingBatchChange: false,
          __batchPreSnapshot: nextDepth === 0 ? null : cur.__batchPreSnapshot,
        };
      });
      if (mutatedCanvas) {
        replaceSurfaceInState(surfaceId, (surf) => (surf.hasMutations ? surf : { ...surf, hasMutations: true }));
      }
    }
  }
}
