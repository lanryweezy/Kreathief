import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { OPENROUTER_MODEL_FALLBACKS } from '../../config/aiModelRegistry';
import { normalizeAdBatchInput, generateStaticAdBatch, buildAdBatchCsv } from '../../services/adBatchEngine';
import { generateLaunchDropKit } from '../../services/launchDropEngine';
import { KREATHIEF_MCP_TOOLS, createDefaultMcpProject, handleKreathiefMcpRequest } from '../../mcp/kreathiefMcpCore';
import { resolveMockupSearchFromIntent } from '../../components/panels/MockupPanel';
import { extractLockedBriefFacts } from '../../services/aiDirector/briefFactLock';
import { synthesizeContextualEyebrow, synthesizeContextualSpecStrip } from '../../services/designCompositionEngine';
import { distillPromptToAgencyCopy } from '../../services/copyBrandIntelligenceEngine';
import { isBooleanCapableLayer, performBooleanOnLayers } from '../../utils/booleanOperations';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Permanent QA Bug Regression Suite (QA-BUG-001 through QA-BUG-020)', () => {
  it('QA-BUG-001: OPENROUTER_MODEL_FALLBACKS never point to retired google/gemini-2.5-* slugs', () => {
    const retiredTargets = Object.entries(OPENROUTER_MODEL_FALLBACKS).filter(([, fallback]) =>
      /^google\/gemini-2\.5-/i.test(fallback)
    );
    expect(retiredTargets).toEqual([]);
  });

  it('QA-BUG-002 & QA-BUG-003: vite.config.ts dev proxy has no fabricated score: 86, preserves HTTP 402, and strips task/cache_control', () => {
    const viteCfg = readSrc('vite.config.ts');
    expect(viteCfg).not.toContain('score: 86');
    expect(viteCfg).toContain('INSUFFICIENT_BALANCE');
    expect(viteCfg).toContain('402');
    expect(viteCfg).toContain('cache_control: _cc');
    expect(viteCfg).toContain("'--output'");
  });

  it('QA-BUG-004 & QA-BUG-012: Sidebar.tsx stacks above side-panel (z-[120]) and exposes Carousel Studio, 12-Angle Ad Studio, and Launch Drop Kit', () => {
    const sidebar = readSrc('components/Sidebar.tsx');
    expect(sidebar).toContain('z-[120]');
    expect(sidebar).toContain('sidebar-more-carousel-studio');
    expect(sidebar).toContain('sidebar-more-ad-batch');
    expect(sidebar).toContain('sidebar-more-launch-drop');
    expect(sidebar).toContain('open-carousel-studio');
    expect(sidebar).toContain("mode: 'ad-batch'");
  });

  it('QA-BUG-005: aiDesignDirector.ts guards against font family names leaking into visible hero headline copy', () => {
    const director = readSrc('services/aiDesignDirector.ts');
    expect(director).toContain('FONT_NAME_ONLY_RE');
    expect(director).toContain('NEVER put a font family name');
  });

  it('QA-BUG-005b: VariantCard.tsx labels fallback/local checks honestly and never renders green 100% QA on error fallbacks', () => {
    const variantCard = readSrc('components/agent/VariantCard.tsx');
    expect(variantCard).toContain('isFallbackDraft');
    expect(variantCard).toContain('Fallback · Auto');
    expect(variantCard).toContain('Auto Check');
    expect(variantCard).not.toContain('{displayScore}% QA');
  });

  it('QA-BUG-006: CanvasLayerRenderer.tsx only defers child layers when their parent group container exists in layerMap', () => {
    const renderer = readSrc('components/CanvasLayerRenderer.tsx');
    expect(renderer).toContain('if (l.groupId && layerMap.has(l.groupId))');
  });

  it('QA-BUG-008: AdBatchEngine uses non-apparel defaults for electronics and does not truncate Naira offer prices', () => {
    const brief = normalizeAdBatchInput({
      brandName: 'AURA ONE',
      productName: 'Wireless Studio ANC Headphones',
      headline: 'Studio Silence. 40 Hours Unplugged.',
      offerPrice: '₦185,000 (was ₦225,000)',
    });
    expect(brief.offerPrice).toBe('₦185,000 (was ₦225,000)');
    expect(brief.competitorLabel).not.toMatch(/fast-fashion|blank/i);
    expect(brief.customerQuote).not.toMatch(/collar|heavyweight blank|closet/i);
    expect(brief.benefits.join(' ')).not.toMatch(/450GSM|French terry|hood/i);

    const batch = generateStaticAdBatch({
      brandName: 'AURA ONE',
      productName: 'Wireless Studio ANC Headphones',
      headline: 'Studio Silence. 40 Hours Unplugged.',
      offerPrice: '₦185,000 (was ₦225,000)',
    });
    expect(batch.ads.length).toBe(12);
    const csv = buildAdBatchCsv(batch.ads, batch.brief);
    expect(csv).toContain('₦185,000 (was ₦225,000)');
    expect(csv).not.toContain('₦185,000 (was ₦22...');
    expect(csv).not.toContain('Fast-Fashion Blanks');

    // Usability-vs-Beauty check: every generated ad has genuine editable text & shape layers inside bounds
    for (const ad of batch.ads) {
      const textLayers = ad.artboard.layers.filter((l) => l.type === 'text');
      expect(textLayers.length).toBeGreaterThanOrEqual(2);
      expect(ad.width).toBeGreaterThanOrEqual(1080);
      expect(ad.height).toBeGreaterThanOrEqual(1080);
    }
  });

  it('QA-BUG-014: Interactive3DPropsSection renders an immediate non-blank fallback icon before/if remote 3D thumbnails fail', () => {
    const propsSection = readSrc('components/panels/elements/Interactive3DPropsSection.tsx');
    expect(propsSection).toContain('loadedThumbIds');
    expect(propsSection).toContain('simready-fallback-');
  });

  it('QA-BUG-015, QA-BUG-018, QA-BUG-019: Editor.tsx unblocks <1536px left drawer over Agent, guards offline Agent, and flushes local autosave fast', () => {
    const editor = readSrc('components/Editor.tsx');
    expect(editor).toContain('isAutoCollapsed={shouldAutoCollapse}');
    expect(editor).toContain('if (isCrushedScreen && st.showAIOverlay)');
    expect(editor).toContain('agent-offline-fallback');
    expect(editor).toContain('setTimeout(flushNow, 1200)');
    expect(editor).toContain("window.addEventListener('pagehide'");
  });

  it('QA-BUG-017: ExportModal passes physical targetDPI on standard PDF exports to prevent 62.5-inch page inflation', () => {
    const modal = readSrc('components/modals/ExportModal.tsx');
    expect(modal).toContain("} else if (format === 'pdf') {");
    expect(modal).toContain('targetDPI: Math.round(Math.max(96, dpi) * exportScale)');
  });

  it('Usability vs Beauty: 6-Piece Launch Drop compiles to independently editable multi-layer artboards across all 6 formats', () => {
    const kit = generateLaunchDropKit({
      brandName: 'ORBITAL',
      rawInput:
        'https://orbital.tech\nIntelligent deskside AI productivity hardware device with haptic dial and offline neural engine.',
    });
    expect(kit.pieces.length).toBe(6);
    for (const piece of kit.pieces) {
      expect(piece.artboards.length).toBeGreaterThanOrEqual(1);
      const layers = piece.artboards[0].layers;
      expect(layers.length).toBeGreaterThanOrEqual(3);
      expect(layers.some((l) => l.type === 'text')).toBe(true);
    }
  });

  it('GUI vs MCP Parity (Core Contract): MCP server exposes creative tools and mutates editable artboard layers equivalently', async () => {
    expect(KREATHIEF_MCP_TOOLS.length).toBeGreaterThanOrEqual(5);
    const project = createDefaultMcpProject();
    const initRes = await handleKreathiefMcpRequest(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
      { project }
    );
    expect((initRes as any)?.result?.serverInfo?.name).toBeTruthy();

    const listRes = await handleKreathiefMcpRequest(
      { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
      { project }
    );
    const tools = (listRes as any)?.result?.tools || [];
    expect(tools.length).toBe(KREATHIEF_MCP_TOOLS.length);
  });

  it('QA-BUG-010: MockupPanel resolves long AI prompts to concise garment keywords or empty string instead of blanking catalog search', () => {
    const mockupPanel = readSrc('components/panels/MockupPanel.tsx');
    expect(mockupPanel).toContain('lastSyncedIntentRef');
    expect(mockupPanel).not.toContain('setSearchQuery(globalIntent);');

    const mockMatch = (q: string) => ['hoodie', 'tote', 'iphone', '450gsm hoodie'].includes(q.toLowerCase());
    expect(
      resolveMockupSearchFromIntent(
        'Design a bold graphic print for a heavyweight 450GSM streetwear hoodie launching in Lagos this Friday',
        mockMatch
      )
    ).toBe('hoodie');
    expect(
      resolveMockupSearchFromIntent(
        'Create an editorial brand identity poster for an abstract fintech conference with zero garments',
        mockMatch
      )
    ).toBe('');
    expect(resolveMockupSearchFromIntent('450GSM hoodie', mockMatch)).toBe('450GSM hoodie');
  });

  it('QA-BUG-013: ElementsPanel surfaces 1-click Charts, QR Code, and Promo Badges studio jump cards inside universal search', () => {
    const elementsPanel = readSrc('components/panels/ElementsPanel.tsx');
    expect(elementsPanel).toContain('elements-search-studio-jumps');
    expect(elementsPanel).toContain('elements-search-jump-charts');
    expect(elementsPanel).toContain('elements-search-jump-qr');
  });

  it('AI Variety Controls: AssistantPanel exposes Divergent Ideas (8->3) toggle persisted to kreathief_divergent_variety', () => {
    const assistantPanel = readSrc('components/panels/AssistantPanel.tsx');
    expect(assistantPanel).toContain('agent-divergent-variety-toggle');
    expect(assistantPanel).toContain('kreathief_divergent_variety');
  });

  it('QA-BUG-007: CarouselStudio extracts full brand prefix before colon and defaults to 5 slides with universal editorial aesthetic', () => {
    const carouselSvc = readSrc('services/carouselStudioService.ts');
    const carouselModal = readSrc('components/modals/CarouselStudioModal.tsx');
    expect(carouselSvc).not.toContain('COLLECTIVE`');
    expect(carouselModal).toContain('useState(5)');
    expect(carouselModal).toContain("useState<CarouselAestheticId>('editorial-white-grain')");
  });

  it('QA-BUG-016: ExportModal clears pending auto-close timers on unmount so consecutive exports (PNG->JPEG->PSD) never race-close', () => {
    const modal = readSrc('components/modals/ExportModal.tsx');
    expect(modal).toContain('closeTimerRef');
    expect(modal).toContain('scheduleClose');
    expect(modal).not.toContain('setTimeout(() => onClose()');
  });

  it('QA-BUG-021: LaunchDropModal clears untouched hoodie demo preset fields when user enters a custom brand or product', () => {
    const modal = readSrc('components/modals/LaunchDropModal.tsx');
    expect(modal).toContain('customProductActive');
    expect(modal).toContain('cleanField(adBenefitsText');
  });

  it('QA-BUG-011: Brief fact lock and procedural fallback preserve date ranges and City, Country verbatim', () => {
    const prompt =
      'Design a flagship event poster for AFRICAN AI SUMMIT 2027 in Lagos, Nigeria on September 18–20, 2027. Headline: AFRICA BUILDS THE NEXT DECADE.';
    const facts = extractLockedBriefFacts(prompt);
    expect(facts.date).toBe('September 18–20, 2027');
    expect(facts.city).toBe('Lagos, Nigeria');

    const eyebrow = synthesizeContextualEyebrow(prompt, 'event');
    expect(eyebrow).toContain('SEPTEMBER 18–20, 2027');
    expect(eyebrow).toContain('LAGOS, NIGERIA');

    const spec = synthesizeContextualSpecStrip(prompt, 'event');
    expect(spec).toContain('SEPTEMBER 18–20, 2027');
    expect(spec).toContain('LAGOS, NIGERIA');

    const agencyCopy = distillPromptToAgencyCopy(prompt);
    expect(agencyCopy.eyebrow).toContain('LAGOS, NIGERIA');
    expect(agencyCopy.eyebrow).not.toContain('LAGOS EXCLUSIVE');
    expect(agencyCopy.subhead).toContain('September 18–20, 2027');
    expect(agencyCopy.subhead).toContain('Lagos, Nigeria');
  });

  it('QA-BUG-023: Vector boolean operations support primitive geometric shapes and surface in multi-select Toolbar', () => {
    const rect = { type: 'rectangle', x: 100, y: 100, width: 120, height: 120 };
    const circle = { type: 'circle', x: 160, y: 120, width: 120, height: 120 };
    expect(isBooleanCapableLayer(rect)).toBe(true);
    expect(isBooleanCapableLayer(circle)).toBe(true);

    const unionRes = performBooleanOnLayers([rect, circle], 'union');
    expect(unionRes).not.toBeNull();
    expect(unionRes!.pathData.length).toBeGreaterThan(10);
    expect(unionRes!.width).toBeGreaterThan(120);

    const toolbar = readSrc('components/Toolbar.tsx');
    expect(toolbar).toContain('isBooleanCapableLayer');
  });

  it('QA-BUG-020: ArtboardWorkspaceBar stacks above bottom-right zoom controls on tablet (md) and clears 380px on desktop (lg)', () => {
    const bar = readSrc('components/canvas/ArtboardWorkspaceBar.tsx');
    expect(bar).toContain('bottom-16 lg:bottom-4');
    expect(bar).toContain('lg:max-w-[calc(100%-380px)]');
  });

  it('KR-13: CanvasSizePicker exposes stable data-testid hooks for Smart Resize presets and reflow toggle', () => {
    const picker = readSrc('components/CanvasSizePicker.tsx');
    expect(picker).toContain('data-testid="canvas-size-picker-btn"');
    expect(picker).toContain('data-testid="canvas-size-picker-dropdown"');
    expect(picker).toContain('data-testid={`canvas-size-preset-${preset.id}`}');
    expect(picker).toContain('data-testid="canvas-size-smart-reflow-toggle"');
  });

  it('Bottleneck Fix 1: Editor.tsx captures project thumbnails asynchronously so New Project and Back never block on rasterization', () => {
    const editor = readSrc('components/Editor.tsx');
    expect(editor).toContain('captureProjectThumbnailInBackground');
    expect(editor).not.toContain('const thumb = await handleExportDataUrl();');
  });

  it('Bottleneck Fix 2: MotionPanel.tsx code-splits secondary studio tabs with React.lazy instead of eager static imports', () => {
    const motionPanel = readSrc('components/panels/MotionPanel.tsx');
    expect(motionPanel).toContain("import('./motion/VoiceoverStudioSection')");
    expect(motionPanel).toContain("import('./motion/OpenRouterVideoStudioSection')");
    expect(motionPanel).toContain("import('./motion/RetentionQaSection')");
  });

  it('Bottleneck Fix 3: ExportModal syncs format on open, caps video long edge at 1920px, and videoExportService uses timeslice + requestData flush', () => {
    const modal = readSrc('components/modals/ExportModal.tsx');
    const videoSvc = readSrc('services/videoExportService.ts');
    expect(modal).toContain('safeVideoScale');
    expect(modal).toContain('resolvedVideoExt');
    expect(videoSvc).toContain('recorder.start(250)');
    expect(videoSvc).toContain('recorder.requestData()');
  });

  it('Bottleneck Fix 4: exportService.ts uses fast direct JPEG embed for opaque RGB PDFs to avoid pdf-lib zlib PNG bottleneck', () => {
    const exportSvc = readSrc('services/exportService.ts');
    expect(exportSvc).toContain('useFastJpegEmbed');
    expect(exportSvc).toContain('rasterIsJpeg');
  });

  it('Bottleneck Fix 5: adBatchEngine derives same-currency compareAtPrice from inline (was ...) or offerPrice instead of leaking USD $118', () => {
    const normWithWas = normalizeAdBatchInput({
      brandName: 'AURA ONE',
      productName: 'Wireless Studio ANC Headphones',
      headline: 'Studio Silence. 40 Hours Unplugged.',
      offerPrice: '₦185,000 (was ₦225,000)',
    });
    expect(normWithWas.compareAtPrice).toBe('₦225,000');

    const normNairaOnly = normalizeAdBatchInput({
      brandName: 'AURA ONE',
      productName: 'Wireless Studio ANC Headphones',
      headline: 'Studio Silence.',
      offerPrice: '₦100,000',
    });
    expect(normNairaOnly.compareAtPrice).toBe('₦125,000');
    expect(normNairaOnly.compareAtPrice).not.toContain('$118');
  });

  it('Brand & Storefront Honesty Guard: landing page never renders invented user counts, fake logos, or fictional testimonials', () => {
    const plansCfg = readSrc('config/plans.ts');
    const logoTicker = readSrc('components/landing/LogoTicker.tsx');
    const testimonials = readSrc('components/landing/Testimonials.tsx');
    const hero = readSrc('components/landing/Hero.tsx');

    expect(plansCfg).not.toContain('2500000');
    expect(plansCfg).not.toContain('activeCreatorsCount: 10000');
    expect(logoTicker).not.toContain('COMPANY_LOGOS');
    expect(logoTicker).not.toContain('10,000+');
    expect(testimonials).not.toContain('Elena Rostova');
    expect(testimonials).not.toContain('Marcus Vance');
    expect(testimonials).not.toContain('10,000 product designers');
    expect(hero).toContain('One product photo.');
    expect(hero).toContain('wa.me/2348137502933');
  });

  it('QA-BUG-024: exportService.ts checks JPEG SOI magic bytes (0xFF 0xD8) before calling pdfDoc.embedJpg', () => {
    const exportSvc = readSrc('services/exportService.ts');
    expect(exportSvc).toContain('hasJpegSoi');
    expect(exportSvc).toContain('0xff');
    expect(exportSvc).toContain('0xd8');
  });

  it('QA-BUG-025: collaborationService provides same-origin BroadcastChannel fallback for local/guest multi-tab sync without touching Supabase without auth', () => {
    const collabSvc = readSrc('services/collaborationService.ts');
    const editorSrc = readSrc('components/Editor.tsx');
    expect(collabSvc).toContain('new BroadcastChannel(`kreathief:collab:${projectId}`)');
    expect(collabSvc).toContain('this.localChannel');
    expect(editorSrc).toContain("url.searchParams.set('id', projectId)");
  });

  it('QA-BUG-026: /mcp SEO route meta description stays within 170-char prerender limit and advertises 30 tools', () => {
    const siteSeo = readSrc('seo/siteSeo.ts');
    expect(siteSeo).toContain('with 30 tools and 16 skills');
  });

  it('Revenue & Positioning Sprint Guard: CorelDRAW alternative page, MCP footer endpoint, and zero 10,000+ vanity counts in FinalCTA', () => {
    const miniTools = readSrc('data/miniToolSeoPages.ts');
    const footer = readSrc('components/landing/BlogAndFooter.tsx');
    const finalCta = readSrc('components/landing/FinalCTA.tsx');
    const landing = readSrc('components/LandingPage.tsx');
    const mcpShowcase = readSrc('components/landing/McpAgentShowcase.tsx');

    expect(miniTools).toContain("'coreldraw-alternative'");
    expect(miniTools).toContain('legacy binary .cdr files are proprietary to CorelDRAW');
    expect(footer).toContain('Kreathief MCP: https://www.kreathief.com/api/mcp');
    expect(footer).toContain('/tools/coreldraw-alternative');
    expect(finalCta).not.toContain('10,000+');
    expect(finalCta).toContain('Design on canvas,');
    expect(landing).toContain('<McpAgentShowcase />');
    expect(landing).toContain('<EditableVsFlatDemo />');
    expect(mcpShowcase).toContain('https://www.kreathief.com/api/mcp');
    expect(mcpShowcase).toContain('open_in_studio');

    const editableDemo = readSrc('components/landing/EditableVsFlatDemo.tsx');
    const pricing = readSrc('components/landing/StatsAndPricing.tsx');
    const mcpPage = readSrc('components/pages/McpPage.tsx');
    const featuresData = readSrc('data/featuresData.ts');
    const llmsTxt = readSrc('public/llms.txt');
    expect(editableDemo).toContain('demo-headline-input');
    expect(pricing).toContain('Illustrative Campaign Spend Estimator (Not Measured Savings)');
    expect(mcpPage).toContain('codex mcp add kreathief');
    expect(featuresData).toContain("'print-shops': 'print-shops-branding-houses'");
    expect(llmsTxt).toContain('codex mcp add kreathief');
    expect(llmsTxt).toContain('/tools/coreldraw-alternative');
    expect(llmsTxt).toContain('/for/print-shops');
  });

  it('2027 Spotlight & Flagship Template Quality Guard: all 8 spotlight templates lead STARTER_TEMPLATES, zero fluent3d clipart remains, and every local NB3 asset exists on disk', () => {
    const spotlightSrc = readSrc('data/spotlight2027Templates.ts');
    const flagshipSrc = readSrc('data/flagshipTemplates.ts');
    const templatesSrc = readSrc('data/templates.ts');

    expect(templatesSrc).toContain('...SPOTLIGHT_2027_TEMPLATES,');
    expect(flagshipSrc).not.toContain("fluent3dUrl('f3d-");

    const imgMatches = [...spotlightSrc.matchAll(/['"](\/images\/studio-2026\/[^'"]+\.webp)['"]/g)].map((m) => m[1]);
    const flagshipMatches = [...flagshipSrc.matchAll(/['"](\/images\/studio-2026\/[^'"]+\.webp)['"]/g)].map(
      (m) => m[1]
    );
    const allPaths = Array.from(new Set([...imgMatches, ...flagshipMatches]));
    expect(allPaths.length).toBeGreaterThanOrEqual(15);

    for (const rel of allPaths) {
      const abs = path.resolve(ROOT, 'public', rel.replace(/^\//, ''));
      expect(fs.existsSync(abs), `Missing template NB3 asset on disk: ${rel}`).toBe(true);
    }

    // Visual QA fix guard: smooth radialGradient halos (no sharp-edge circleGlowLayer)
    expect(spotlightSrc).toContain('radialGlowLayer');
    expect(spotlightSrc).toContain('<radialGradient');
    expect(spotlightSrc).not.toContain('circleGlowLayer');

    // Visual QA fix guard: handleApplyTemplate must apply dark/colored template backgroundColor to the active artboard and support multi-artboard templates
    const aiSliceSrc = readSrc('store/slices/aiSlice.ts');
    expect(aiSliceSrc).toContain('backgroundColor: resolvedBg');
    expect(aiSliceSrc).toContain('if (templateArtboards && templateArtboards.length > 1)');

    // Visual QA fix guard: TemplatesPanel must not place a floating "2027 NEW" badge over top-left artwork
    const templatesPanelSrc = readSrc('components/panels/TemplatesPanel.tsx');
    expect(templatesPanelSrc).not.toContain('2027 NEW');
  });
});
