import { beforeEach, describe, expect, it } from 'vitest';
import type { Artboard, ShapeLayer, TextLayer } from '../../../types';
import { localizeArtboardToLocale } from '../../../services/aiDirector/campaignLocalizationEngine';
import { executeStudioTool, selectOpenRouterToolsForIntent } from '../../../services/studioToolRegistry';
import { filterSlashCommands } from '../../../utils/promptEnhancer';
import { useStore } from '../../../store/useStore';

function buildEnglishCampaignBoard(): Artboard {
  const headline: TextLayer = {
    id: 'loc_hl',
    type: 'text',
    name: 'Headline',
    text: 'GLOBAL CREATOR SUMMIT',
    x: 80,
    y: 120,
    width: 680,
    height: 110,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 64,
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

  const priceMeta: TextLayer = {
    id: 'loc_meta',
    type: 'text',
    name: 'Pricing Meta',
    text: 'Tickets from $50 | https://kreathief.com',
    x: 80,
    y: 300,
    width: 680,
    height: 44,
    rotation: 0,
    opacity: 0.9,
    locked: false,
    visible: true,
    fontSize: 24,
    fontFamily: 'Inter',
    fontWeight: '600',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#E2E8F0',
    letterSpacing: 0.2,
    lineHeight: 1.25,
    textTransform: 'none',
  };

  const ctaBg: ShapeLayer = {
    id: 'loc_cta_bg',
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
    color: '#F59E0B',
    cornerRadius: 12,
  };

  const ctaTxt: TextLayer = {
    id: 'loc_cta_txt',
    type: 'text',
    name: 'CTA Label',
    text: 'BOOK NOW',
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
    letterSpacing: 0.5,
    lineHeight: 1.1,
    textTransform: 'uppercase',
  };

  return {
    id: 'ab_en_hero',
    name: 'Summit Hero',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#090A0F',
    layers: [headline, priceMeta, ctaBg, ctaTxt],
  };
}

describe('Multi-Market Campaign Localization & RTL Transcreation Engine', () => {
  beforeEach(() => {
    const board = buildEnglishCampaignBoard();
    useStore.setState({
      artboards: [board],
      activeArtboardId: board.id,
      selectedLayerIds: [],
    });
  });

  it('performs true RTL geometric mirroring, Arabic font fallback, AED conversion, and URL preservation for ar-AE', () => {
    const source = buildEnglishCampaignBoard();
    const res = localizeArtboardToLocale(source, {
      targetLocale: 'ar-AE',
      translatedTextByLayerId: {
        loc_hl: 'قمة المبدعين العالمية',
        loc_meta: 'التذاكر ابتداءً من $50',
      },
    });

    expect(res.mirroredRtl).toBe(true);
    const hl = res.artboard.layers.find((l) => l.id === 'loc_hl') as TextLayer;
    const meta = res.artboard.layers.find((l) => l.id === 'loc_meta') as TextLayer;
    const cta = res.artboard.layers.find((l) => l.id === 'loc_cta_txt') as TextLayer;

    // Left-aligned x=80, w=680 on 1080px canvas mirrors to x=320 and right-aligned
    expect(hl.x).toBeGreaterThan(200);
    expect(hl.textAlign).toBe('right');
    expect(hl.fontFamily).toBe('Cairo');
    expect(meta.fontFamily).toBe('Noto Sans Arabic');
    // Currency converted ($50 -> AED 184) and URL preserved verbatim even when omitted in translation map
    expect(meta.text).toContain('AED ');
    expect(meta.text).toContain('https://kreathief.com');
    // Built-in CTA phrasebook localized "BOOK NOW"
    expect(cta.text).toBe('احجز الآن');
  });

  it('auto-fits font size on German +35% text expansion and converts prices to Naira/Pidgin for en-NG', () => {
    const source = buildEnglishCampaignBoard();

    const de = localizeArtboardToLocale(source, {
      targetLocale: 'de-DE',
      translatedTextByLayerId: {
        loc_hl: 'INTERNATIONALER KREATIV-GIPFELKONGRESS 2027',
      },
    });
    const deHl = de.artboard.layers.find((l) => l.id === 'loc_hl') as TextLayer;
    expect(de.resizedForExpansionCount).toBeGreaterThanOrEqual(1);
    expect(deHl.fontSize).toBeLessThan(64);
    expect((de.artboard.layers.find((l) => l.id === 'loc_cta_txt') as TextLayer).text).toBe('JETZT BUCHEN');

    const ng = localizeArtboardToLocale(source, { targetLocale: 'en-NG' });
    const ngMeta = ng.artboard.layers.find((l) => l.id === 'loc_meta') as TextLayer;
    const ngCta = ng.artboard.layers.find((l) => l.id === 'loc_cta_txt') as TextLayer;
    expect(ngMeta.text).toContain('₦');
    expect(ngCta.text).toBe('BOOK YOUR SPOT NOW');
  });

  it('executes localize_and_transcreate_artboard tool, intent routing, and /localize autocomplete', async () => {
    const outcome = await executeStudioTool('localize_and_transcreate_artboard', {
      targetLocale: 'fr-FR',
      convertCurrency: true,
    });
    expect(outcome.success).toBe(true);
    expect(outcome.didMutate).toBe(true);
    expect(useStore.getState().artboards.length).toBe(2);
    expect(outcome.data?.locale).toBe('fr-FR');

    const routed = selectOpenRouterToolsForIntent('localize and translate this poster to Arabic RTL and French').map(
      (t) => t.function.name
    );
    expect(routed).toContain('localize_and_transcreate_artboard');

    expect(filterSlashCommands('/loc').some((c) => c.command === '/localize')).toBe(true);
  });
});
