import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildMergedLayerAnimation,
  buildMotionGraphicsStoryboard,
  inferMotionStyleFromPrompt,
  quantizeLayersToBpm,
} from '../../../services/aiDirector/aiMotionGraphicsEngine';
import { executeStudioTool, selectOpenRouterToolsForIntent } from '../../../services/studioToolRegistry';
import { useStore } from '../../../store/useStore';

function setupMotionCanvas() {
  useStore.setState({
    activeArtboardId: 'ab_motion_1',
    selectedLayerIds: ['txt_title'],
    artboards: [
      {
        id: 'ab_motion_1',
        name: 'Flyer',
        x: 0,
        y: 0,
        width: 1080,
        height: 1350,
        backgroundColor: '#0B1024',
        layers: [
          {
            id: 'txt_title',
            type: 'text',
            name: 'Headline',
            x: 100,
            y: 160,
            width: 880,
            height: 110,
            text: 'NIGHT OF FIRE',
            fontSize: 72,
            fontFamily: 'Montserrat',
            fontWeight: '900',
            fontStyle: 'normal',
            textDecoration: 'none',
            textAlign: 'left',
            letterSpacing: 0,
            lineHeight: 1.15,
            textTransform: 'none',
            color: '#F5C542',
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
          } as any,
          {
            id: 'txt_sub',
            type: 'text',
            name: 'Details',
            x: 100,
            y: 340,
            width: 880,
            height: 60,
            text: 'Friday 10PM • Lagos Auditorium',
            fontSize: 30,
            fontFamily: 'Inter',
            fontWeight: '600',
            fontStyle: 'normal',
            textDecoration: 'none',
            textAlign: 'left',
            letterSpacing: 0,
            lineHeight: 1.2,
            textTransform: 'none',
            color: '#FFFFFF',
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
          } as any,
        ],
      } as any,
    ],
  });
}

describe('AI Motion Graphics Director', () => {
  beforeEach(() => {
    setupMotionCanvas();
  });

  it('routes all 5 motion graphics tools when the user asks for motion graphics, kinetic text, or reels', () => {
    const tools = selectOpenRouterToolsForIntent(
      'Create a kinetic typography motion graphics reel with gold dust and BPM beat sync',
      {
        hasLayers: true,
        hasSelectedText: true,
      }
    );
    const names = tools.map((t) => t.function.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'choreograph_motion',
        'animate_layers_motion',
        'direct_camera_and_fx',
        'sync_motion_to_bpm',
        'create_motion_storyboard',
      ])
    );
  });

  it('applies fine-grained 3-stage Enter + Idle Loop + Exit + Kinetic Typography via animate_layers_motion', async () => {
    const outcome = await executeStudioTool('animate_layers_motion', {
      animations: [
        {
          layerId: 'txt_title',
          type: 'slide',
          direction: 'up',
          duration: 0.7,
          delay: 0.1,
          easing: 'spring',
          loopType: 'float',
          loopIntensity: 0.5,
          exitType: 'fade',
          exitDelay: 3.4,
          kineticText: 'mask-rise',
        },
      ],
    });
    expect(outcome.success).toBe(true);
    expect(outcome.didMutate).toBe(true);

    const title = useStore.getState().artboards[0].layers.find((l) => l.id === 'txt_title');
    expect(title?.animation?.textKinetic).toBe('mask-rise');
    expect(title?.animation?.loop?.type).toBe('float');
    expect(title?.animation?.exit?.type).toBe('fade');
    expect(title?.animation?.easing).toBe('spring');
  });

  it('directs Virtual Camera, Animated FX Overlays, and quantizes timeline to BPM', async () => {
    const fxRes = await executeStudioTool('direct_camera_and_fx', {
      camera: 'dolly-push',
      cameraIntensity: 1.1,
      overlay: 'gold-dust',
      overlayIntensity: 1.0,
      bpm: 96,
      duration: 5,
    });
    expect(fxRes.success).toBe(true);
    expect(useStore.getState().artboards[0].motionSettings?.camera).toBe('dolly-push');
    expect(useStore.getState().artboards[0].motionSettings?.overlay).toBe('gold-dust');

    const syncRes = await executeStudioTool('sync_motion_to_bpm', {
      bpm: 120,
      subdivision: 'half-beat',
      enableBeatPunchCamera: true,
    });
    expect(syncRes.success).toBe(true);
    const board = useStore.getState().artboards[0];
    expect(board.motionSettings?.camera).toBe('beat-punch');
    expect(board.motionSettings?.bpm).toBe(120);
    // 120 BPM -> beat = 0.5s, half-beat = 0.25s -> delays should be multiples of 0.25s
    expect(board.layers[0].animation?.delay).toBe(0);
    expect(board.layers[1].animation?.delay).toBe(0.25);
  });

  it('generates a complete multi-scene 9:16 Motion Graphics Storyboard via create_motion_storyboard', async () => {
    expect(inferMotionStyleFromPrompt('Night of Fire church vigil reel')).toBe('church-glory');
    expect(inferMotionStyleFromPrompt('Detty December Lagos club DJ hype')).toBe('lagos-club');

    const res = await executeStudioTool('create_motion_storyboard', {
      title: 'Night of Fire Vigil',
      format: '9:16',
      scenes: [
        { title: 'NIGHT OF FIRE', subtitle: 'Friday 10PM • Lagos', durationSec: 3.5, kineticText: 'mask-rise' },
        { title: 'ANOINTING & WORSHIP', subtitle: 'Live Choir & Word', durationSec: 3.5, kineticText: 'word-pop' },
        { title: 'COME EXPECTANT', subtitle: 'Lekki Auditorium', cta: 'INVITE A FRIEND', durationSec: 4 },
      ],
    });
    expect(res.success).toBe(true);
    expect(res.didMutate).toBe(true);

    const artboards = useStore.getState().artboards;
    expect(artboards).toHaveLength(4); // 1 initial + 3 scenes
    const scene1 = artboards[1];
    expect(scene1.width).toBe(1080);
    expect(scene1.height).toBe(1920);
    expect(scene1.motionSettings?.overlay).toBe('gold-dust');
    expect(scene1.layers.some((l) => l.animation?.textKinetic === 'mask-rise')).toBe(true);
    expect(scene1.layers.every((l) => Boolean(l.animation?.exit?.type))).toBe(true);

    // Pure helper sanity checks
    expect(buildMergedLayerAnimation(undefined, { type: 'zoom', easing: 'back-out' }).type).toBe('zoom');
    const q = quantizeLayersToBpm(scene1.layers, 120, 'beat');
    expect(q.beatSec).toBe(0.5);
    const sb = buildMotionGraphicsStoryboard({ title: 'Detty December', format: '1:1' });
    expect(sb.style).toBe('lagos-club');
    expect(sb.artboards).toHaveLength(3);
  });
});
