import React, { useState, useMemo, useEffect } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import {
  DEFAULT_WEEKLY_CHURCH_SIZES,
  runBatchPackAgentJob,
  type BatchPackJobResult,
  type BatchScheduleEvent,
  type BatchSizeSpec,
} from '../../services/aiDirector/batchPackAgent';
import { loadWorkspaceStudioRules } from '../../services/aiDirector/studioRulesEngine';
import type { Artboard } from '../../types';

interface WeeklyChurchPackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const INITIAL_EVENTS: BatchScheduleEvent[] = [
  {
    id: 'sunday-service',
    title: 'SUNDAY CELEBRATION SERVICE',
    subtitle: 'Theme: Dominion & Overflow',
    date: 'Sunday, May 10',
    time: '8:00 AM & 10:00 AM',
    minister: 'Pastor Adewale Johnson',
    venue: 'Main Auditorium, Lekki Phase 1, Lagos',
    accentColor: '#f59e0b',
  },
  {
    id: 'midweek-service',
    title: 'MIDWEEK WORD & PRAYER',
    subtitle: 'Digging Deep & Prophetic Communion',
    date: 'Wednesday, May 13',
    time: '6:00 PM WAT',
    minister: 'Pastor Grace Okafor',
    venue: 'Main Auditorium & Live Stream',
    accentColor: '#38bdf8',
  },
  {
    id: 'night-of-fire',
    title: 'NIGHT OF FIRE VIGIL',
    subtitle: 'Monthly All-Night Breakthrough Encounter',
    date: 'Friday, May 15',
    time: '10:00 PM - 4:00 AM',
    minister: 'Apostle Emmanuel Balogun',
    venue: 'Faith Tabernacle Grounds, Lagos',
    accentColor: '#ef4444',
  },
];

function buildFallbackChurchBaseArtboard(venue: string): Artboard {
  return {
    id: 'church_base_template',
    name: 'Church Flyer Base',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#120826',
    layers: [
      {
        id: 'bg_glow',
        type: 'shape',
        shapeType: 'circle',
        name: 'Heavenly Glow',
        x: 190,
        y: -120,
        width: 700,
        height: 700,
        color: '#f59e0b',
        opacity: 0.22,
        rotation: 0,
        locked: false,
        visible: true,
      } as any,
      {
        id: 'txt_headline',
        type: 'text',
        name: 'Service Headline',
        text: 'SUNDAY CELEBRATION SERVICE',
        x: 80,
        y: 260,
        width: 920,
        height: 220,
        fontSize: 84,
        fontFamily: 'Montserrat',
        fontWeight: '900',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.05,
        textTransform: 'uppercase',
        color: '#f59e0b',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      },
      {
        id: 'txt_subhead',
        type: 'text',
        name: 'Theme Subtitle',
        text: 'Theme: Dominion & Overflow',
        x: 110,
        y: 520,
        width: 860,
        height: 90,
        fontSize: 38,
        fontFamily: 'Inter',
        fontWeight: '600',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'center',
        letterSpacing: 0.5,
        lineHeight: 1.25,
        textTransform: 'none',
        color: '#ffffff',
        rotation: 0,
        opacity: 0.95,
        locked: false,
        visible: true,
      },
      {
        id: 'txt_date',
        type: 'text',
        name: 'Service Date & Time',
        text: 'Sunday • 8:00 AM & 10:00 AM',
        x: 110,
        y: 880,
        width: 860,
        height: 70,
        fontSize: 34,
        fontFamily: 'Inter',
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'center',
        letterSpacing: 0.5,
        lineHeight: 1.2,
        textTransform: 'none',
        color: '#fde68a',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      },
      {
        id: 'txt_minister',
        type: 'text',
        name: 'Ministering Host',
        text: 'Ministering: Host Pastor',
        x: 110,
        y: 990,
        width: 860,
        height: 64,
        fontSize: 30,
        fontFamily: 'Inter',
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'center',
        letterSpacing: 0,
        lineHeight: 1.25,
        textTransform: 'none',
        color: '#ffffff',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      },
      {
        id: 'txt_venue',
        type: 'text',
        name: 'Church Venue Address',
        text: venue || 'Main Auditorium, Lagos',
        x: 110,
        y: 1120,
        width: 860,
        height: 70,
        fontSize: 24,
        fontFamily: 'Inter',
        fontWeight: '500',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'center',
        letterSpacing: 0.4,
        lineHeight: 1.3,
        textTransform: 'none',
        color: '#cbd5e1',
        rotation: 0,
        opacity: 0.9,
        locked: false,
        visible: true,
      },
    ],
  };
}

export const WeeklyChurchPackModal: React.FC<WeeklyChurchPackModalProps> = ({ isOpen, onClose }) => {
  const [packName, setPackName] = useState('Weekly Church Flyer Pack');
  const [events, setEvents] = useState<BatchScheduleEvent[]>(INITIAL_EVENTS);
  const [selectedSizeIds, setSelectedSizeIds] = useState<string[]>(DEFAULT_WEEKLY_CHURCH_SIZES.map((s) => s.id));
  const [useActiveCanvasAsBase, setUseActiveCanvasAsBase] = useState(true);
  const [applyBrandKit, setApplyBrandKit] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<{ completed: number; total: number; currentLabel: string } | null>(null);
  const [result, setResult] = useState<BatchPackJobResult | null>(null);

  const selectedSizes = useMemo<BatchSizeSpec[]>(
    () => DEFAULT_WEEKLY_CHURCH_SIZES.filter((s) => selectedSizeIds.includes(s.id)),
    [selectedSizeIds]
  );

  const validEventCount = events.filter((e) => e.title.trim().length > 0).length;
  const totalDeliverables = validEventCount * selectedSizes.length;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRunning) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, isRunning, onClose]);

  if (!isOpen) {
    return null;
  }

  const updateEvent = (index: number, patch: Partial<BatchScheduleEvent>) => {
    setEvents((prev) => prev.map((ev, i) => (i === index ? { ...ev, ...patch } : ev)));
  };

  const addEventRow = () => {
    setEvents((prev) => [
      ...prev,
      {
        id: `event_${Date.now()}`,
        title: 'SPECIAL PROGRAM',
        subtitle: 'Join Us Live',
        date: 'Saturday',
        time: '5:00 PM',
        minister: 'Guest Minister',
        venue: prev[0]?.venue || 'Main Auditorium',
      },
    ]);
  };

  const removeEventRow = (index: number) => {
    setEvents((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const toggleSize = (id: string) => {
    setSelectedSizeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleGeneratePack = async () => {
    if (isRunning || totalDeliverables === 0) {
      return;
    }
    const st = useStore.getState();
    const activeBoard = st.artboards.find((a) => a.id === st.activeArtboardId) || st.artboards[0] || null;
    const hasTemplateLayers = Boolean(activeBoard && (activeBoard.layers?.length || 0) >= 2);
    const baseArtboard =
      useActiveCanvasAsBase && hasTemplateLayers && activeBoard
        ? activeBoard
        : buildFallbackChurchBaseArtboard(events[0]?.venue || '');

    const activeKit = applyBrandKit ? (st.brandKits || []).find((b) => b.id === st.activeBrandKitId) || null : null;
    const studioRules = loadWorkspaceStudioRules();

    setIsRunning(true);
    setResult(null);
    setProgress({ completed: 0, total: totalDeliverables, currentLabel: 'Preparing Weekly Church Pack...' });

    try {
      const jobResult = await runBatchPackAgentJob(baseArtboard, {
        packName: packName.trim() || 'Weekly Church Pack',
        events,
        sizes: selectedSizes,
        brandKit: activeKit,
        studioRules,
        onProgress: (p) => {
          setProgress({ ...p });
        },
      });

      if (jobResult.generatedArtboards.length > 0) {
        useStore.setState({
          artboards: [...st.artboards, ...jobResult.generatedArtboards],
          activeArtboardId: jobResult.generatedArtboards[0].id,
        });
        st.addToast(
          `Generated ${jobResult.totalGenerated} church flyers across ${selectedSizes.length} format(s) (Avg Critic Score: ${jobResult.averageScore}/100).`,
          'success'
        );
      }
      setResult(jobResult);
    } catch (err: any) {
      st.addToast(err?.message || 'Weekly Church Pack generation failed.', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const progressPct =
    progress && progress.total > 0 ? Math.min(100, Math.round((progress.completed / progress.total) * 100)) : 0;

  return (
    <div
      data-testid="weekly-church-pack-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-[#111216] border border-white/10 shadow-2xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-gradient-to-r from-amber-500/10 via-purple-600/10 to-transparent">
          <div>
            <div className="flex items-center gap-2">
              <Icons.Sparkles className="w-4 h-4 text-amber-400" />
              <h2 className="text-base font-bold tracking-tight">Weekly Church Pack Generator</h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Batch Agent
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Enter your weekly services once to generate all {totalDeliverables} editable flyers across 4:5, 1:1, and
              9:16 WhatsApp Status.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Weekly Church Pack modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5 custom-scrollbar">
          {/* Pack Name & Format Toggles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Pack Name
              </label>
              <input
                type="text"
                value={packName}
                onChange={(e) => setPackName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
                placeholder="e.g. Week 20 Church Media Pack"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Output Formats ({selectedSizes.length} selected)
              </label>
              <div className="flex flex-wrap gap-2">
                {DEFAULT_WEEKLY_CHURCH_SIZES.map((spec) => {
                  const active = selectedSizeIds.includes(spec.id);
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => toggleSize(spec.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                          : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {spec.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Base & Brand Kit options */}
          <div className="flex flex-wrap items-center gap-5 px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-zinc-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useActiveCanvasAsBase}
                onChange={(e) => setUseActiveCanvasAsBase(e.target.checked)}
                className="accent-amber-400"
              />
              <span>Clone current artboard style when available</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={applyBrandKit}
                onChange={(e) => setApplyBrandKit(e.target.checked)}
                className="accent-amber-400"
              />
              <span>Auto-skin with active Brand Kit & Studio Rules</span>
            </label>
          </div>

          {/* Weekly Services Schedule */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Services Schedule ({events.length})
              </h3>
              <button
                type="button"
                onClick={addEventRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-colors"
              >
                <Icons.Plus className="w-3.5 h-3.5" /> Add Service
              </button>
            </div>

            {events.map((ev, idx) => (
              <div key={ev.id || idx} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Service #{idx + 1}
                  </span>
                  {events.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeEventRow(idx)}
                      className="text-[11px] text-zinc-400 hover:text-rose-400 transition-colors"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={ev.title}
                    onChange={(e) => updateEvent(idx, { title: e.target.value })}
                    placeholder="Service Title (e.g. SUNDAY SERVICE)"
                    className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={ev.subtitle || ''}
                    onChange={(e) => updateEvent(idx, { subtitle: e.target.value })}
                    placeholder="Theme / Subtitle"
                    className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={ev.date}
                    onChange={(e) => updateEvent(idx, { date: e.target.value })}
                    placeholder="Date (e.g. Sunday, May 10)"
                    className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={ev.time}
                    onChange={(e) => updateEvent(idx, { time: e.target.value })}
                    placeholder="Time (e.g. 8:00 AM & 10:00 AM)"
                    className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={ev.minister || ''}
                    onChange={(e) => updateEvent(idx, { minister: e.target.value })}
                    placeholder="Minister / Guest Speaker"
                    className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={ev.venue || ''}
                    onChange={(e) => updateEvent(idx, { venue: e.target.value })}
                    placeholder="Venue / Address"
                    className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Live Progress Bar */}
          {progress && (
            <div
              data-testid="weekly-church-pack-progress"
              className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-200">{progress.currentLabel}</span>
                <span className="font-mono text-amber-300">
                  {progress.completed}/{progress.total} ({progressPct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-purple-500 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Completion Summary */}
          {result && (
            <div
              data-testid="weekly-church-pack-summary"
              className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                <span>Generated {result.totalGenerated} Editable Flyers on Canvas</span>
                <span>Avg Critic Score: {result.averageScore}/100</span>
              </div>
              <p className="text-[11px] text-emerald-200/80">
                Completed in {result.durationMs}ms. All artboards have been added to your canvas with safe-zone clamping
                and brand styling.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-white/10 bg-black/30">
          <span className="text-xs text-zinc-400">
            Will create <strong className="text-white">{totalDeliverables}</strong> artboards ({validEventCount}{' '}
            services x {selectedSizes.length} formats)
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-zinc-300 transition-colors"
            >
              {result ? 'Done' : 'Cancel'}
            </button>
            <button
              type="button"
              data-testid="weekly-church-pack-generate-btn"
              disabled={isRunning || totalDeliverables === 0}
              onClick={handleGeneratePack}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              <Icons.Sparkles className="w-3.5 h-3.5" />
              {isRunning ? 'Generating Pack...' : `Generate ${totalDeliverables} Flyers`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WeeklyChurchPackModal;
