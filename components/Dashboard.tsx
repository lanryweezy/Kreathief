import React, { useEffect, useState, useRef, useCallback, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Project, User, CanvasSize } from '../types';
import { DASHBOARD_FORMAT_OPTIONS, DASHBOARD_STYLE_SUGGESTIONS } from './dashboard/dashboardConstants';
import { Icons } from '../constants';
import { STARTER_TEMPLATES, createProjectFromTemplate } from '../data/templates';
import { ConfirmModal } from './modals/ConfirmModal';
import { CreateProjectModal } from './modals/CreateProjectModal';
import { DashboardProjectCard } from './dashboard/DashboardProjectCard';
import { DashboardQuickCreateBar } from './dashboard/DashboardQuickCreateBar';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { DEFAULT_IMAGE_MODEL, IMAGE_GEN_MODELS } from '../config/imageModels';
import { generateImageWithModel, composeGenerationPrompt } from '../services/imageGenService';
import { ModelPicker } from './ModelPicker';
import { AspectRatio } from '../types';
import { EmptyState } from './EmptyState';
import { Button } from './Button';
import { log } from '../utils/log';
import { getErrorDetails, getAIErrorMessage, ErrorCode } from '../utils/errorMessages';
import { fuzzyMatch } from '../utils/search';
import { buildEditableVideoReelArtboard, extractNodeVideoPayload } from '../services/nodeVideoToCanvasService';
import { StaticLayerRenderer } from './StaticLayerRenderer';
import { TemplatePreview } from './TemplatePreview';
import type { DesignStyleEntry } from '../services/designStyleDatabase';

const StylePicker = lazy(() => import('./panels/StylePicker').then((m) => ({ default: m.StylePicker })));
const NodeGraph = lazy(() => import('./nodes/NodeGraph').then((m) => ({ default: m.NodeGraph })));
const PricingModal = lazy(() => import('./PricingModal').then((m) => ({ default: m.PricingModal })));

interface DashboardProps {
  user: User;
  onOpenProject: (project: Project) => void;
  onCreateProject: () => void;
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, onOpenProject, onCreateProject, onLogout }) => {
  const {
    projects,
    loadAllProjects,
    deleteProject,
    duplicateProject,
    updateProject,
    createProject,
    loadProject,
    favoriteProjects,
    toggleFavoriteProject,
    shareToCommunity,
    addToast,
    brandKits,
    activeBrandKitId,
    setActiveBrandKit,
    styleReference,
    setStyleReference,
    clearStyleReference,
  } = useStore(
    useShallow((state) => ({
      projects: state.projects,
      loadAllProjects: state.loadAllProjects,
      deleteProject: state.deleteProject,
      duplicateProject: state.duplicateProject,
      updateProject: state.updateProject,
      createProject: state.createProject,
      loadProject: state.loadProject,
      favoriteProjects: state.favoriteProjects,
      toggleFavoriteProject: state.toggleFavoriteProject,
      shareToCommunity: state.shareToCommunity,
      addToast: state.addToast,
      brandKits: state.brandKits,
      activeBrandKitId: state.activeBrandKitId,
      setActiveBrandKit: state.setActiveBrandKit,
      styleReference: state.styleReference,
      setStyleReference: state.setStyleReference,
      clearStyleReference: state.clearStyleReference,
    }))
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);

  const toggleProjectSelection = (e: React.MouseEvent, projectId: string) => {
    e.stopPropagation();
    setSelectedProjectIds((prev) =>
      prev.includes(projectId) ? prev.filter((id) => id !== projectId) : [...prev, projectId]
    );
  };
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(
    () => localStorage.getItem('kreathief_dashboard_favs') === 'true'
  );

  useEffect(() => {
    localStorage.setItem('kreathief_dashboard_favs', showFavoritesOnly.toString());
  }, [showFavoritesOnly]);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [openMenuProjectId, setOpenMenuProjectId] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuProjectId) {
      return;
    }
    const handlePointerDown = () => setOpenMenuProjectId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuProjectId(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuProjectId]);

  const handleBulkDeleteSelected = async () => {
    const idsToDelete = [...selectedProjectIds];
    if (idsToDelete.length === 0) {
      return;
    }
    for (const id of idsToDelete) {
      await deleteProject(id);
    }
    setSelectedProjectIds([]);
    addToast(`Deleted ${idsToDelete.length} selected ${idsToDelete.length === 1 ? 'project' : 'projects'}.`, 'info');
  };
  const [newName, setNewName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileDropdownOpen) {
      return;
    }
    const handlePointerDownOutside = (e: PointerEvent) => {
      if (profileMenuRef.current && e.target instanceof Node && !profileMenuRef.current.contains(e.target)) {
        setProfileDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileDropdownOpen(false);
      }
    };
    const handleFocusIn = (e: FocusEvent) => {
      if (profileMenuRef.current && e.target instanceof Node && !profileMenuRef.current.contains(e.target)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDownOutside);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, [profileDropdownOpen]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const showPricingModal = useStore((state) => (state as any).showPricingModal);
  const setShowPricingModal = useStore((state) => (state as any).setShowPricingModal);
  const credits = useStore((state) => (state as any).credits ?? 50);
  const [templateCategory, setTemplateCategory] = useState('All');
  const [templateSort, setTemplateSort] = useState<'newest' | 'popular' | 'name'>('newest');
  const [activeLibraryTab, setActiveLibraryTab] = useState<'recent' | 'templates'>('recent');
  const TEMPLATE_BATCH_SIZE = 12;
  const [visibleTemplateCount, setVisibleTemplateCount] = useState(TEMPLATE_BATCH_SIZE);
  const templatesSentinelRef = useRef<HTMLDivElement | null>(null);
  // Per-user template usage counts — the real signal behind the "Popular" sort
  const [templateUses, setTemplateUses] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem('kreathief_template_uses') || '{}');
    } catch {
      return {};
    }
  });

  // AI Prompt state
  const [aiPrompt, setAiPrompt] = useState('');
  const [selectedFormat, setSelectedFormat] = useState(0);
  const [selectedImageModel, setSelectedImageModel] = useState(DEFAULT_IMAGE_MODEL);
  // 'design' = default, agent builds editable multi-layer artboards; 'image' = flat raster variations
  const [generationMode, setGenerationMode] = useState<'design' | 'image'>('design');
  const [imageVariationCount, setImageVariationCount] = useState<1 | 2 | 3 | 4>(3);
  const [generatedImageVariations, setGeneratedImageVariations] = useState<
    Array<{ id: string; url: string; prompt: string; label: string; size: CanvasSize }>
  >([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // Style picker state
  const [selectedStyle, setSelectedStyle] = useState<DesignStyleEntry | null>(null);
  const [showComposerOptions, setShowComposerOptions] = useState(false);
  const [showStylePicker, setShowStylePicker] = useState(false);

  const [showNodeGraph, setShowNodeGraph] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const aiInputRef = useRef<HTMLTextAreaElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const FORMAT_OPTIONS = DASHBOARD_FORMAT_OPTIONS;
  const STYLE_SUGGESTIONS = DASHBOARD_STYLE_SUGGESTIONS;

  const handleReferenceUpload = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        addToast('Please upload an image file (PNG, JPEG, WebP, SVG)', 'error');
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        addToast('Image size exceeds 15MB limit', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = async (e) => {
        const dataUrl = e.target?.result as string;
        if (dataUrl) {
          addToast('Analyzing visual reference & extracting design DNA...', 'info');
          await setStyleReference(dataUrl, file.name);
          addToast('Visual reference attached! AI will honor layout, style & palette.', 'success');
        }
      };
      reader.readAsDataURL(file);
    },
    [addToast, setStyleReference]
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      handleReferenceUpload(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData.items);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    if (imageItem) {
      const file = imageItem.getAsFile();
      if (file) {
        e.preventDefault();
        handleReferenceUpload(file);
      }
    }
  };

  // Design mode: create an empty project, open the editor, and hand the prompt
  // to the 3-stage agent pipeline so the result is fully editable layers.
  const handleDesignGenerate = useCallback(async () => {
    const effectivePrompt =
      aiPrompt.trim() ||
      (styleReference
        ? `Reverse-engineer and remix the attached visual reference into a complete multi-layer editable design for ${FORMAT_OPTIONS[selectedFormat].label}`
        : '');
    if (isGenerating) {
      return;
    }
    if (!effectivePrompt) {
      addToast('Enter a prompt or attach a reference image to generate.', 'info');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      addToast('You appear to be offline. Connect to the internet to generate AI images.', 'error');
      return;
    }
    setIsGenerating(true);
    const format = FORMAT_OPTIONS[selectedFormat];
    try {
      const title =
        aiPrompt.trim().length > 0
          ? aiPrompt.trim().length > 40
            ? aiPrompt.trim().slice(0, 40) + '...'
            : aiPrompt.trim()
          : `Remix: ${styleReference?.name || 'Visual Reference'}`;
      const projectId = await createProject(title, format.size);
      const created = useStore.getState().projects.find((p) => p.id === projectId);
      if (!created) {
        throw new Error('Project creation failed');
      }
      loadProject(created.id);

      // Kick off the agent and surface its progress in the AI overlay's Design Agent tab
      const store = useStore.getState();
      store.setShowAIOverlay(true, 'assistant');
      // Prepend style guidance if a style is selected
      const stylePrefix = selectedStyle
        ? `[Style: ${selectedStyle.name}] ${selectedStyle.tagline}. Use ${selectedStyle.typography.headlineFont} for headlines, ${selectedStyle.typography.bodyFont} for body. `
        : '';
      if (typeof (store as any).submitUnifiedPrompt === 'function') {
        void (store as any).submitUnifiedPrompt(stylePrefix + effectivePrompt);
      } else {
        void store.runAgenticWorkflow(stylePrefix + effectivePrompt);
      }

      addToast(
        styleReference
          ? 'Design Agent is reverse-engineering and remixing your reference...'
          : 'Design Agent is building your layout...',
        'info'
      );
      onOpenProject(created);
    } catch (error) {
      log.error('[DashboardAI] Design generation failed', error);
      addToast(getAIErrorMessage(error), 'error');
    } finally {
      setIsGenerating(false);
    }
  }, [
    aiPrompt,
    selectedFormat,
    selectedStyle,
    styleReference,
    isGenerating,
    createProject,
    loadProject,
    addToast,
    onOpenProject,
  ]);

  const openVariationInStudio = useCallback(
    async (variation: { url: string; prompt: string; label: string; size: CanvasSize }) => {
      const imageLayer = {
        id: `ai_img_${Date.now()}`,
        type: 'image' as const,
        name: variation.label || 'AI Generated',
        src: variation.url,
        x: 0,
        y: 0,
        width: variation.size.width,
        height: variation.size.height,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        flipX: false,
        flipY: false,
        filters: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          grayscale: 0,
          sepia: 0,
          blur: 0,
          hueRotate: 0,
          vignette: 0,
          opacity: 1,
        },
        blendMode: 'normal' as const,
        skewX: 0,
        skewY: 0,
        perspective: 0,
        rotateX: 0,
        rotateY: 0,
      };

      const title =
        variation.prompt.trim().length > 0
          ? variation.prompt.trim().length > 40
            ? variation.prompt.trim().slice(0, 40) + '...'
            : variation.prompt.trim()
          : `Remix: ${styleReference?.name || 'Visual Reference'}`;

      const initialState = {
        artboards: [
          {
            id: 'default',
            name: 'Artboard 1',
            x: 0,
            y: 0,
            width: variation.size.width,
            height: variation.size.height,
            layers: [imageLayer],
          },
        ],
        activeArtboardId: 'default',
        canvasBackgroundColor: '#ffffff',
        canvasFilters: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          sepia: 0,
          grayscale: 0,
          blur: 0,
          opacity: 1,
          vignette: 0,
          hueRotate: 0,
        },
        canvasSize: variation.size,
      };

      const projectId = await createProject(title, variation.size, initialState);
      const created = useStore.getState().projects.find((p) => p.id === projectId);
      if (created) {
        loadProject(created.id);
        addToast('Opening variation in Studio...', 'success');
        onOpenProject(created);
      }
    },
    [styleReference, createProject, loadProject, addToast, onOpenProject]
  );

  const openAllVariationsInStudio = useCallback(
    async (variations: Array<{ id: string; url: string; prompt: string; label: string; size: CanvasSize }>) => {
      if (variations.length === 0) {
        return;
      }
      const first = variations[0];
      const gap = 120;
      const artboards = variations.map((v, idx) => ({
        id: idx === 0 ? 'default' : `artboard_${idx + 1}_${Date.now()}`,
        name: v.label || `Variation ${idx + 1}`,
        x: idx * (v.size.width + gap),
        y: 0,
        width: v.size.width,
        height: v.size.height,
        layers: [
          {
            id: `ai_img_${Date.now()}_${idx}`,
            type: 'image' as const,
            name: v.label || `Variation ${idx + 1}`,
            src: v.url,
            x: 0,
            y: 0,
            width: v.size.width,
            height: v.size.height,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            flipX: false,
            flipY: false,
            filters: {
              brightness: 100,
              contrast: 100,
              saturation: 100,
              grayscale: 0,
              sepia: 0,
              blur: 0,
              hueRotate: 0,
              vignette: 0,
              opacity: 1,
            },
            blendMode: 'normal' as const,
            skewX: 0,
            skewY: 0,
            perspective: 0,
            rotateX: 0,
            rotateY: 0,
          },
        ],
      }));

      const title =
        first.prompt.trim().length > 0
          ? first.prompt.trim().length > 40
            ? first.prompt.trim().slice(0, 40) + '...'
            : first.prompt.trim()
          : 'AI Image Variations';

      const initialState = {
        artboards,
        activeArtboardId: 'default',
        canvasBackgroundColor: '#ffffff',
        canvasFilters: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          sepia: 0,
          grayscale: 0,
          blur: 0,
          opacity: 1,
          vignette: 0,
          hueRotate: 0,
        },
        canvasSize: first.size,
      };

      const projectId = await createProject(title, first.size, initialState);
      const created = useStore.getState().projects.find((p) => p.id === projectId);
      if (created) {
        loadProject(created.id);
        addToast(`Opened all ${variations.length} variations in Studio!`, 'success');
        onOpenProject(created);
      }
    },
    [createProject, loadProject, addToast, onOpenProject]
  );

  const handleAIGenerate = useCallback(async () => {
    const effectivePrompt =
      aiPrompt.trim() ||
      (styleReference
        ? `A high-aesthetic visual composition remixing the style, lighting, and palette of the visual reference, formatted for ${FORMAT_OPTIONS[selectedFormat].label}`
        : '');
    if (isGenerating) {
      return;
    }
    if (!effectivePrompt) {
      addToast('Enter a prompt or attach a reference image to generate.', 'info');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      addToast('You appear to be offline. Connect to the internet to generate AI images.', 'error');
      return;
    }
    setIsGenerating(true);
    const format = FORMAT_OPTIONS[selectedFormat];
    const model = IMAGE_GEN_MODELS.find((m) => m.id === selectedImageModel);
    try {
      addToast(
        imageVariationCount > 1
          ? `Generating ${imageVariationCount} variations with ${model?.name || 'AI'}...`
          : `Generating with ${model?.name || 'AI'}...`,
        'info'
      );

      const aspectRatio =
        format.size.width > format.size.height ? '16:9' : format.size.width === format.size.height ? '1:1' : '9:16';

      // Unified generation path shared with the editor's Image Gen panel
      const {
        useBrandInPrompts,
        brandKits,
        activeBrandKitId,
        styleReference: currentRef,
        campaignGoal,
      } = useStore.getState();

      const variationNuances = [
        {
          label: 'Variation 1 · Primary Focus',
          cue: 'Faithful subject accuracy, crisp focal clarity, natural lighting',
        },
        {
          label: 'Variation 2 · Cinematic Angle',
          cue: 'Faithful subject accuracy, cinematic depth of field, warm rim lighting',
        },
        {
          label: 'Variation 3 · Atmospheric Detail',
          cue: 'Faithful subject accuracy, expressive framing, rich studio detail',
        },
        {
          label: 'Variation 4 · Editorial Framing',
          cue: 'Faithful subject accuracy, editorial composition, balanced contrast',
        },
      ].slice(0, imageVariationCount);

      const results = await Promise.allSettled(
        variationNuances.map(async (nuance, idx) => {
          const fullPrompt = composeGenerationPrompt({
            prompt: `${selectedStyle ? `${selectedStyle.name} style. ` : ''}${effectivePrompt}. ${nuance.cue}. High quality, suitable for ${format.label}.`,
            brandKit: useBrandInPrompts ? brandKits?.find((bk) => bk.id === activeBrandKitId) : undefined,
            styleReference: currentRef || styleReference,
            campaignGoal,
            canvasSize: format.size,
          });
          const url = await generateImageWithModel(fullPrompt, {
            modelId: selectedImageModel,
            aspectRatio: aspectRatio as AspectRatio,
            styleReference: currentRef || styleReference,
            onReferenceApplied: (mode) =>
              log.debug('[Dashboard] Reference conditioning mode', {
                mode,
                model: selectedImageModel,
                variation: idx + 1,
              }),
          });
          if (!url) {
            throw new Error('No image returned from model');
          }
          return {
            id: `var_${Date.now()}_${idx}`,
            url,
            prompt: effectivePrompt,
            label: nuance.label,
            size: format.size,
          };
        })
      );

      const fulfilled = results
        .filter(
          (
            r
          ): r is PromiseFulfilledResult<{
            id: string;
            url: string;
            prompt: string;
            label: string;
            size: CanvasSize;
          }> => r.status === 'fulfilled'
        )
        .map((r) => r.value);

      if (fulfilled.length === 0) {
        const firstRejected = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
        throw firstRejected?.reason || new Error('No image returned from model');
      }

      if (imageVariationCount === 1) {
        await openVariationInStudio(fulfilled[0]);
      } else {
        setGeneratedImageVariations(fulfilled);
        addToast(`Generated ${fulfilled.length} variations! Pick one or open all in Studio.`, 'success');
      }
    } catch (error) {
      log.error('[DashboardAI] Generation failed', error);
      const details = getErrorDetails(error);
      addToast(getAIErrorMessage(error), 'error');
      if (details.code === ErrorCode.QUOTA_EXCEEDED) {
        setShowPricingModal(true);
      }
    } finally {
      setIsGenerating(false);
    }
  }, [
    aiPrompt,
    selectedFormat,
    selectedImageModel,
    selectedStyle,
    styleReference,
    imageVariationCount,
    isGenerating,
    openVariationInStudio,
    addToast,
    setShowPricingModal,
  ]);

  useEffect(() => {
    let active = true;
    Promise.resolve(loadAllProjects())
      .catch((err) => {
        log.error('[Dashboard] Failed to load projects', err);
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadAllProjects]);

  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; projectId: string | null }>({
    isOpen: false,
    projectId: null,
  });

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleteConfirm({ isOpen: true, projectId: id });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm.projectId) {
      return;
    }
    await deleteProject(deleteConfirm.projectId);
    setDeleteConfirm({ isOpen: false, projectId: null });
  };

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const handlePdfImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      addToast('Importing PDF...', 'info');
      const { importPdfAsArtboards } = await import('../utils/pdfImport');
      const artboards = await importPdfAsArtboards(file);
      const title = file.name.replace('.pdf', '');
      const initialState = {
        artboards,
        activeArtboardId: artboards[0].id,
        canvasBackgroundColor: '#ffffff',
        canvasFilters: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          sepia: 0,
          grayscale: 0,
          blur: 0,
          opacity: 1,
          vignette: 0,
          hueRotate: 0,
        },
        canvasSize: { width: artboards[0].width, height: artboards[0].height, name: 'PDF Document' },
      };

      const projectId = await createProject(title, initialState.canvasSize, initialState);
      const created = useStore.getState().projects.find((p) => p.id === projectId);
      if (created) {
        loadProject(created.id);
        addToast('PDF Imported successfully!', 'success');
        onOpenProject(created);
      }
    } catch (err) {
      const details = getErrorDetails(err);
      addToast(`Failed to import PDF: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      if (pdfInputRef.current) {
        pdfInputRef.current.value = '';
      }
    }
  };

  const handleDuplicate = async (e: React.MouseEvent, project: Project) => {
    e.stopPropagation();
    setDuplicatingId(project.id);
    try {
      await duplicateProject(project);
    } finally {
      setDuplicatingId(null);
    }
  };

  const startRenaming = (e: React.MouseEvent, project: Project) => {
    e.stopPropagation();
    setOpenMenuProjectId(null);
    setEditingProjectId(project.id);
    setNewName(project.name);
  };

  const handleRename = async (id: string) => {
    if (!newName.trim()) {
      setEditingProjectId(null);
      return;
    }
    await updateProject(id, { name: newName.trim() });
    setEditingProjectId(null);
  };

  const handleCreateCustomBlankProject = async (size: CanvasSize) => {
    const projectName = size.name?.trim() || `Untitled (${size.width}x${size.height})`;
    const newProjectId = await createProject(projectName, size);
    setShowCreateModal(false);
    const createdProject = useStore.getState().projects.find((p) => p.id === newProjectId);
    if (createdProject) {
      loadProject(createdProject.id);
      onOpenProject(createdProject);
    } else {
      onCreateProject();
    }
  };

  const handleStartFromTemplate = async (templateId: string) => {
    const template = STARTER_TEMPLATES.find((t) => t.id === templateId);
    if (!template) {
      return;
    }

    // Track usage locally so the "Popular" sort reflects what this user actually reaches for
    setTemplateUses((prev) => {
      const next = { ...prev, [templateId]: (prev[templateId] || 0) + 1 };
      try {
        localStorage.setItem('kreathief_template_uses', JSON.stringify(next));
      } catch {
        // Storage blocked/full — usage counts are best-effort
      }
      return next;
    });

    const newProject = createProjectFromTemplate(template);
    const remixedState = {
      artboards: newProject.state.artboards || [
        {
          id: 'default',
          name: 'Artboard 1',
          x: 0,
          y: 0,
          width: newProject.state.canvasSize?.width || 1080,
          height: newProject.state.canvasSize?.height || 1080,
          layers: (newProject.state as any).layers || [],
        },
      ],
      activeArtboardId: newProject.state.activeArtboardId || 'default',
      canvasBackgroundColor: newProject.state.canvasBackgroundColor || '#ffffff',
      canvasFilters: newProject.state.canvasFilters || {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        blur: 0,
        opacity: 1,
        vignette: 0,
        sepia: 0,
        grayscale: 0,
        hueRotate: 0,
      },
      canvasSize: newProject.state.canvasSize || { width: 1080, height: 1080, name: 'Instagram Post' },
    };
    const newProjectId = await createProject(newProject.name, newProject.state.canvasSize, remixedState);

    // createProject adds the project to the store synchronously before resolving,
    // so we can open it right away. Never fall back to onCreateProject() here —
    // that clears currentProject and lands the user on a blank editor.
    const createdProject = useStore.getState().projects.find((p) => p.id === newProjectId);
    if (createdProject) {
      loadProject(createdProject.id);
      onOpenProject(createdProject);
    } else {
      onOpenProject({ ...newProject, id: newProjectId, state: remixedState, updatedAt: Date.now() } as Project);
    }
  };

  const filteredProjects = projects.filter((p) => {
    const matchesSearch = fuzzyMatch(searchQuery, p.name);
    const matchesFavorites = !showFavoritesOnly || favoriteProjects.includes(p.id);
    return matchesSearch && matchesFavorites;
  });

  const availableTemplateCategories = React.useMemo(() => {
    const seen = new Set<string>();
    const cats: string[] = ['All'];
    for (const tmpl of STARTER_TEMPLATES) {
      if (tmpl.category && !seen.has(tmpl.category)) {
        seen.add(tmpl.category);
        cats.push(tmpl.category);
      }
    }
    return cats;
  }, []);

  const filteredTemplates = STARTER_TEMPLATES.filter((t) => {
    const matchesSearch =
      fuzzyMatch(searchQuery, t.name) || fuzzyMatch(searchQuery, t.description) || fuzzyMatch(searchQuery, t.category);
    const matchesCategory = templateCategory === 'All' || t.category === templateCategory;
    return matchesSearch && matchesCategory;
  });

  const sortedTemplates = [...filteredTemplates].sort((a, b) => {
    switch (templateSort) {
      case 'name':
        return a.name.localeCompare(b.name);
      case 'popular': {
        const diff = (templateUses[b.id] || 0) - (templateUses[a.id] || 0);
        return diff !== 0 ? diff : STARTER_TEMPLATES.indexOf(a) - STARTER_TEMPLATES.indexOf(b);
      }
      case 'newest':
      default:
        // New templates are appended to the catalog, so reverse declaration order = newest first
        return STARTER_TEMPLATES.indexOf(b) - STARTER_TEMPLATES.indexOf(a);
    }
  });
  const visibleTemplates = sortedTemplates.slice(0, visibleTemplateCount);
  const hasMoreTemplates = visibleTemplateCount < sortedTemplates.length;

  // Reset lazy batch count whenever the visible template set or tab changes
  useEffect(() => {
    setVisibleTemplateCount(TEMPLATE_BATCH_SIZE);
  }, [searchQuery, templateCategory, templateSort, activeLibraryTab]);

  // Lazy-load more templates only as the user scrolls near the bottom
  useEffect(() => {
    if (activeLibraryTab !== 'templates' || !hasMoreTemplates) {
      return;
    }
    const sentinel = templatesSentinelRef.current;
    if (!sentinel) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleTemplateCount((prev) => Math.min(prev + TEMPLATE_BATCH_SIZE, sortedTemplates.length));
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeLibraryTab, hasMoreTemplates, sortedTemplates.length]);

  return (
    <div className="min-h-dvh bg-surface-dark-0 text-white flex flex-col relative z-0">
      {/* Header — Calm Studio Bar: Bare Logo, Expanding Search, Unified Account + Credits Pill */}
      <header className="h-16 sm:h-18 bg-surface-dark-1/80 border-b border-white/[0.06] flex items-center justify-between px-4 sm:px-8 sticky top-0 z-30 backdrop-blur-2xl">
        <a href="/" className="flex items-center gap-2.5 group cursor-pointer" title="Kreathief Studio">
          <img src="/logo.svg" alt="Kreathief" className="w-7 h-7 object-contain" />
          <span className="font-display font-bold text-xl tracking-tight text-white group-hover:text-zinc-300 transition-colors">
            Kreathief
          </span>
        </a>

        <div className="flex items-center gap-3">
          <input
            type="file"
            ref={pdfInputRef}
            className="hidden"
            accept=".pdf"
            onChange={(e) => {
              handlePdfImport(e);
              e.target.value = '';
            }}
          />
          <div className="relative hidden md:block group">
            <Icons.Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 group-focus-within:text-white transition-colors"
              aria-hidden="true"
            />
            <input
              data-testid="dashboard-search-input"
              type="text"
              placeholder="Search designs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search designs"
              className="bg-white/[0.04] border border-white/10 rounded-full pl-10 pr-4 py-1.5 text-sm font-normal tracking-normal text-zinc-100 placeholder:text-zinc-500 w-56 focus:outline-none focus:border-white/30 focus:w-72 transition-all"
            />
          </div>

          <div className="flex items-center relative" ref={profileMenuRef}>
            {/* Unified Credits + Account Smoked-Glass Pill */}
            <div className="flex items-center gap-1 p-1 rounded-full smoked-glass">
              <button
                type="button"
                onClick={() => setShowPricingModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-white/[0.08] text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                title="AI Credits Remaining — Click to view plans & upgrade"
              >
                <Icons.Zap className="w-3.5 h-3.5 text-zinc-300" />
                <span>{credits}</span>
                <span className="hidden sm:inline text-[11px] font-normal text-zinc-400">cr</span>
              </button>
              <div className="w-px h-4 bg-white/10" aria-hidden="true" />
              <button
                type="button"
                data-testid="profile-menu-btn"
                onClick={() => setProfileDropdownOpen((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setProfileDropdownOpen(true);
                  }
                  if (e.key === 'Escape') {
                    setProfileDropdownOpen(false);
                  }
                }}
                className="flex items-center gap-2 pl-1 pr-2.5 py-0.5 rounded-full hover:bg-white/[0.08] transition-colors cursor-pointer"
                title={`${user.name} (${user.plan} Plan) — Account & studio settings`}
                aria-label="Open account menu"
                aria-expanded={profileDropdownOpen}
                aria-haspopup="true"
              >
                <span className="w-7 h-7 rounded-full overflow-hidden bg-white/[0.08] flex items-center justify-center text-[11px] font-bold text-white shrink-0">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                        if (fallback) {
                          fallback.style.display = 'flex';
                        }
                      }}
                      className="w-full h-full rounded-full object-cover"
                      alt="Profile"
                    />
                  ) : null}
                  <span
                    style={{ display: user.avatar ? 'none' : 'flex' }}
                    className="w-full h-full rounded-full items-center justify-center bg-white/10 text-white font-bold"
                  >
                    {(user.name || user.email || 'U').slice(0, 2).toUpperCase()}
                  </span>
                </span>
                <span className="hidden sm:inline text-xs font-medium text-zinc-200 max-w-[100px] truncate">
                  {user.name}
                </span>
              </button>
            </div>

            <AnimatePresence>
              {profileDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="absolute right-0 top-full mt-2.5 w-56 bg-surface-dark-1 border border-white/10 rounded-xl shadow-2xl z-50 p-2 transform origin-top-right"
                  role="menu"
                  aria-label="Profile menu"
                  tabIndex={-1}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setProfileDropdownOpen(false);
                    }
                  }}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProfileDropdownOpen(false);
                      useStore.getState().setShowProfileModal(true);
                    }}
                    className="w-full text-left px-4 py-3 text-xs font-bold text-white hover:bg-white/[0.06] rounded-xl flex items-center gap-3 transition-colors focus-visible:outline-none focus-visible:bg-white/[0.06]"
                    role="menuitem"
                  >
                    <Icons.User className="w-4 h-4 text-zinc-400" /> Account &amp; Studio Settings
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProfileDropdownOpen(false);
                      setShowNodeGraph(true);
                    }}
                    className="w-full text-left px-4 py-3 text-xs font-bold text-white hover:bg-white/[0.06] rounded-xl flex items-center gap-3 transition-colors focus-visible:outline-none focus-visible:bg-white/[0.06]"
                    role="menuitem"
                  >
                    <Icons.GitMerge className="w-4 h-4 text-zinc-400" /> AI Pipelines (Graph)
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProfileDropdownOpen(false);
                      pdfInputRef.current?.click();
                    }}
                    className="w-full text-left px-4 py-3 text-xs font-bold text-white hover:bg-white/[0.06] rounded-xl flex items-center gap-3 transition-colors focus-visible:outline-none focus-visible:bg-white/[0.06]"
                    role="menuitem"
                  >
                    <Icons.Uploads className="w-4 h-4 text-zinc-400" /> Import PDF
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProfileDropdownOpen(false);
                      setShowPricingModal(true);
                    }}
                    className="w-full text-left px-4 py-3 text-xs font-bold text-white hover:bg-white/[0.06] rounded-xl flex items-center gap-3 transition-colors focus-visible:outline-none focus-visible:bg-white/[0.06]"
                    role="menuitem"
                  >
                    <Icons.Zap className="w-4 h-4 text-zinc-300" /> Upgrade to Pro
                  </button>
                  <div className="my-1 border-t border-white/10" />
                  <button
                    type="button"
                    data-testid="logout-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProfileDropdownOpen(false);
                      onLogout();
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && setProfileDropdownOpen(false)}
                    className="w-full text-left px-4 py-3 text-micro font-black uppercase tracking-widest text-red-400 hover:bg-red-500/10 rounded-xl flex items-center gap-3 transition-colors focus-visible:outline-none focus-visible:bg-red-500/10"
                    role="menuitem"
                  >
                    <Icons.LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Skip navigation for keyboard/screen reader users */}
      <a
        href="#dashboard-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-white focus:text-black focus:rounded-lg focus:text-sm focus:font-bold focus:outline-none focus:ring-2 focus:ring-white"
      >
        Skip to main content
      </a>

      <main id="dashboard-content" className="flex-1 flex overflow-hidden">
        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12 custom-scrollbar">
          <div className="max-w-[1200px] mx-auto">
            {/* AI Prompt */}
            <div className="relative mb-10">
              <div className="max-w-4xl mx-auto">
                <div className="text-center mb-6">
                  <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 tracking-tight">What are we making?</h1>
                  <p className="text-sm text-zinc-400">
                    Describe your vision or drop a reference to build editable layers
                  </p>
                </div>
                <div
                  ref={composerRef}
                  className="relative group"
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onBlur={(e) => {
                    if (
                      composerRef.current &&
                      e.relatedTarget instanceof Node &&
                      composerRef.current.contains(e.relatedTarget)
                    ) {
                      return;
                    }
                    setShowSuggestions(false);
                  }}
                >
                  <div className="absolute -inset-0.5 bg-white/[0.05] rounded-2xl blur-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-500" />

                  {/* Drag-and-Drop Active Overlay */}
                  {isDraggingFile && (
                    <div className="absolute inset-0 z-30 bg-surface-dark-1/95 border-2 border-dashed border-white/50 rounded-xl flex flex-col items-center justify-center gap-2 backdrop-blur-sm pointer-events-none animate-pulse">
                      <Icons.Upload className="w-8 h-8 text-white" />
                      <span className="text-sm font-bold text-white">
                        Drop a reference image to extract its style &amp; remix
                      </span>
                      <span className="text-xs text-zinc-300">Extracts layout, palette, and style automatically</span>
                    </div>
                  )}

                  <div className="relative smoked-glass rounded-2xl p-4 group-focus-within:border-white/25 transition-all duration-300 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
                    {/* Hidden File Input for Reference Upload */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleReferenceUpload(file);
                        }
                        e.target.value = '';
                      }}
                      className="hidden"
                    />

                    {/* Attached Visual Reference Preview Chip */}
                    <AnimatePresence>
                      {styleReference && (
                        <motion.div
                          initial={{ opacity: 0, y: -6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -6, scale: 0.98 }}
                          className="mb-3 p-2.5 bg-white/[0.04] border border-white/15 rounded-xl flex items-center justify-between gap-3 shadow-inner backdrop-blur-md"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-white/20 shrink-0 bg-black/40 shadow-sm">
                              <img
                                src={styleReference.image}
                                alt={styleReference.name || 'Reference'}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-white truncate max-w-[200px] md:max-w-[320px]">
                                  {styleReference.name || 'Visual Reference Attached'}
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-micro font-bold uppercase tracking-wider bg-white/10 text-zinc-200 border border-white/15">
                                  {styleReference.analysisStatus === 'analyzing' ? 'Analyzing DNA...' : 'Vision Ready'}
                                </span>
                              </div>
                              <p className="text-[11px] text-muted truncate mt-0.5">
                                {styleReference.analysisStatus === 'analyzing' ? (
                                  <span className="flex items-center gap-1 text-amber-300">
                                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping inline-block" />
                                    Extracting color palette, lighting & layout...
                                  </span>
                                ) : (
                                  styleReference.extracted?.summary ||
                                  styleReference.extracted?.aestheticSummary ||
                                  'AI will preserve layout, palette & aesthetic during generation'
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {styleReference.extracted?.palette && styleReference.extracted.palette.length > 0 && (
                              <div className="hidden sm:flex items-center gap-1 px-2 py-1 bg-black/30 rounded-lg border border-white/5">
                                {styleReference.extracted.palette.slice(0, 4).map((c, i) => (
                                  <span
                                    key={i}
                                    className="w-2.5 h-2.5 rounded-full border border-white/20 shadow-sm"
                                    style={{ backgroundColor: c }}
                                    title={c}
                                  />
                                ))}
                              </div>
                            )}
                            <button
                              onClick={clearStyleReference}
                              className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                              title="Remove reference"
                            >
                              <Icons.X className="w-4 h-4" />
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <textarea
                      ref={aiInputRef}
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      onPaste={handlePaste}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          if (generationMode === 'design') {
                            handleDesignGenerate();
                          } else {
                            handleAIGenerate();
                          }
                        }
                      }}
                      onFocus={() => setShowSuggestions(true)}
                      placeholder={
                        styleReference
                          ? 'Remixing attached reference... Add custom instructions or click Generate directly...'
                          : "Describe your vision, or click '+ Reference' / paste an image to remix..."
                      }
                      rows={2}
                      className="w-full bg-transparent text-white text-base placeholder:text-muted/50 resize-none focus:outline-none font-medium leading-relaxed"
                      disabled={isGenerating}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2.5 mt-3 pt-3 border-t border-white/[0.06]">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        {/* + Reference Visual Upload Button */}
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          title={
                            styleReference
                              ? 'Change attached visual reference image'
                              : 'Upload image to extract layout, palette, and style (or paste / drop)'
                          }
                          aria-label="Add visual reference"
                          className={`flex items-center justify-center gap-1.5 px-2.5 min-h-[36px] rounded-lg text-xs font-semibold transition-all shrink-0 ${
                            styleReference
                              ? 'border border-white/40 bg-white/15 text-white shadow-sm'
                              : 'bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12] border border-white/12 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <Icons.Plus className="w-3.5 h-3.5 stroke-[2.25]" />
                          <span>{styleReference ? 'Change Ref' : 'Reference'}</span>
                        </button>

                        {/* Format / Aspect Ratio Dropdown */}
                        <div className="relative flex items-center bg-white/[0.05] border border-white/10 hover:border-white/25 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition-all cursor-pointer">
                          <span className="font-mono text-xs text-zinc-200 font-semibold mr-1 select-none">
                            {FORMAT_OPTIONS[selectedFormat]?.ratio || '1:1'}
                          </span>
                          <Icons.ChevronDown className="w-3 h-3 text-zinc-400 shrink-0 ml-0.5 pointer-events-none" />
                          <select
                            value={selectedFormat}
                            onChange={(e) => setSelectedFormat(Number(e.target.value))}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            title={`Format: ${FORMAT_OPTIONS[selectedFormat]?.label} (${FORMAT_OPTIONS[selectedFormat]?.ratio})`}
                            aria-label="Select canvas aspect ratio"
                          >
                            {FORMAT_OPTIONS.map((format, idx) => (
                              <option key={format.label} value={idx} className="bg-surface-dark-1 text-white">
                                {format.ratio} — {format.label} ({format.size.width}×{format.size.height})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Progressive Disclosure Options Toggle */}
                        <button
                          type="button"
                          onClick={() => setShowComposerOptions((v) => !v)}
                          aria-expanded={showComposerOptions}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                            showComposerOptions || selectedStyle || activeBrandKitId || imageVariationCount !== 3
                              ? 'bg-white/10 border-white/25 text-white'
                              : 'bg-white/[0.04] border-white/10 text-zinc-400 hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <Icons.Sliders className="w-3.5 h-3.5" />
                          <span>Options</span>
                          {(selectedStyle || activeBrandKitId || imageVariationCount !== 3) && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 ml-auto">
                        {/* Explicit Image vs Designs selector */}
                        <div
                          role="group"
                          aria-label="Choose generation output type"
                          className="flex items-center bg-white/[0.04] border border-white/10 rounded-lg p-0.5"
                        >
                          <button
                            type="button"
                            onClick={() => setGenerationMode('image')}
                            title="Generate prompt-faithful AI images"
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-micro font-bold uppercase tracking-wider transition-all cursor-pointer ${generationMode === 'image' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-400 hover:text-white'}`}
                          >
                            <Icons.Image className="w-3 h-3" />
                            Image
                          </button>
                          <button
                            type="button"
                            onClick={() => setGenerationMode('design')}
                            title="Generate an editable multi-layer design"
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-micro font-bold uppercase tracking-wider transition-all cursor-pointer ${generationMode === 'design' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-400 hover:text-white'}`}
                          >
                            <Icons.Layers className="w-3 h-3" />
                            Designs
                          </button>
                        </div>

                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={generationMode === 'design' ? handleDesignGenerate : handleAIGenerate}
                          disabled={(!aiPrompt.trim() && !styleReference) || isGenerating}
                          className="px-5 py-2 bg-white hover:bg-zinc-200 rounded-xl text-zinc-950 text-xs font-semibold whitespace-nowrap disabled:bg-white/10 disabled:text-zinc-500 disabled:shadow-none disabled:cursor-not-allowed flex items-center justify-center shadow-sm transition-all cursor-pointer"
                        >
                          {isGenerating ? (
                            <>
                              <div className="w-3 h-3 mr-2 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                              Generating
                            </>
                          ) : styleReference && !aiPrompt.trim() ? (
                            <>Remix Reference</>
                          ) : generationMode === 'image' ? (
                            <>{imageVariationCount > 1 ? `Generate ${imageVariationCount} Images` : 'Generate Image'}</>
                          ) : (
                            <>Generate Design</>
                          )}
                        </motion.button>
                      </div>
                    </div>

                    {/* Collapsible Secondary Controls Row */}
                    {showComposerOptions && (
                      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-white/[0.06]">
                        {/* Style Picker Button */}
                        <button
                          type="button"
                          onClick={() => setShowStylePicker(!showStylePicker)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            selectedStyle
                              ? 'border border-white/30 bg-white/12 text-white'
                              : 'bg-white/[0.05] text-zinc-300 hover:bg-white/10 hover:text-white border border-white/10'
                          }`}
                        >
                          {selectedStyle ? (
                            <>
                              <span className="flex items-center -space-x-1 shrink-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/40"
                                  style={{ backgroundColor: selectedStyle.palette.background }}
                                />
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/40"
                                  style={{ backgroundColor: selectedStyle.palette.primary }}
                                />
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/40"
                                  style={{ backgroundColor: selectedStyle.palette.accent }}
                                />
                              </span>
                              <span>{selectedStyle.name}</span>
                              <Icons.ChevronDown className="w-3 h-3 text-zinc-400 ml-0.5" />
                            </>
                          ) : (
                            <>
                              <Icons.Palette className="w-3.5 h-3.5 text-zinc-400" />
                              <span>Style</span>
                              <Icons.ChevronDown className="w-3 h-3 text-zinc-400 ml-0.5" />
                            </>
                          )}
                        </button>
                        {selectedStyle && (
                          <button
                            type="button"
                            onClick={() => setSelectedStyle(null)}
                            className="text-micro text-zinc-400 hover:text-white transition-colors"
                            title="Clear style"
                          >
                            <Icons.X className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Brand Kit Dropdown */}
                        {brandKits && brandKits.length > 0 && (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all bg-white/[0.05] text-zinc-300 hover:bg-white/10 hover:text-white border border-white/10">
                            <Icons.Star className="w-3.5 h-3.5 text-zinc-400" />
                            <select
                              value={activeBrandKitId || ''}
                              onChange={(e) => {
                                const nextId = e.target.value || null;
                                setActiveBrandKit(nextId);
                                useStore.getState().setUseBrandInPrompts(Boolean(nextId));
                              }}
                              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
                              title="Select which Brand Kit to apply to this generation"
                            >
                              <option value="" className="bg-surface-dark-1">
                                No Brand Kit
                              </option>
                              {brandKits.map((kit) => (
                                <option key={kit.id} value={kit.id} className="bg-surface-dark-1 text-white">
                                  {kit.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {/* Variation count selector (1x-4x) + Model Picker when in Image mode */}
                        {generationMode === 'image' && (
                          <div className="flex flex-wrap items-center gap-2 ml-auto">
                            <div
                              role="group"
                              aria-label="Number of image variations"
                              className="flex items-center bg-white/[0.04] border border-white/10 rounded-lg p-0.5"
                              title="Number of AI image variations to generate"
                            >
                              {([1, 2, 3, 4] as const).map((count) => (
                                <button
                                  key={count}
                                  type="button"
                                  onClick={() => setImageVariationCount(count)}
                                  className={`px-2 py-1 rounded-md text-micro font-bold transition-all cursor-pointer ${
                                    imageVariationCount === count
                                      ? 'bg-white/15 text-white'
                                      : 'text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  {count}x
                                </button>
                              ))}
                            </div>
                            <ModelPicker
                              value={selectedImageModel}
                              onChange={setSelectedImageModel}
                              dropDirection="up"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Generated Image Variations Tray (Krea-style multi-variation picker) */}
                <AnimatePresence>
                  {generatedImageVariations.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="mt-4 p-5 rounded-2xl border border-white/10 bg-surface-dark-1/95 backdrop-blur-xl shadow-2xl"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-brand-400" />
                          <span className="text-xs font-black uppercase tracking-[0.2em] text-white">
                            Generated Variations ({generatedImageVariations.length})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openAllVariationsInStudio(generatedImageVariations)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] transition-all cursor-pointer"
                          >
                            Open All in Studio
                          </button>
                          <button
                            type="button"
                            onClick={() => setGeneratedImageVariations([])}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white/5 hover:bg-white/10 text-muted hover:text-white transition-all cursor-pointer"
                            aria-label="Dismiss variations"
                          >
                            Close
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {generatedImageVariations.map((variation, idx) => (
                          <div
                            key={variation.id}
                            className="group relative rounded-xl overflow-hidden border border-white/10 hover:border-brand-500/60 bg-surface-dark-2 transition-all flex flex-col"
                          >
                            <div className="aspect-square w-full overflow-hidden bg-black/40 relative">
                              <img
                                src={variation.url}
                                alt={`${variation.prompt} - ${variation.label}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                                <button
                                  type="button"
                                  onClick={() => openVariationInStudio(variation)}
                                  className="w-full py-2 rounded-lg bg-white text-black font-black text-xs uppercase tracking-wider hover:bg-brand-400 hover:text-white transition-all cursor-pointer"
                                >
                                  Use Variation {idx + 1}
                                </button>
                              </div>
                            </div>
                            <div className="p-2.5 flex items-center justify-between text-[11px] text-muted">
                              <span className="font-bold text-white/90 truncate">{variation.label}</span>
                              <button
                                type="button"
                                onClick={() => openVariationInStudio(variation)}
                                className="text-brand-300 hover:text-white font-bold shrink-0 ml-2 cursor-pointer"
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Style Picker Panel */}
                <AnimatePresence>
                  {showStylePicker && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 420 }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      className="mt-3 rounded-2xl border border-white/10 overflow-hidden bg-surface-dark-1 shadow-2xl"
                    >
                      <Suspense
                        fallback={
                          <div className="flex items-center justify-center h-full">
                            <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                          </div>
                        }
                      >
                        <StylePicker
                          onSelectStyle={(style) => {
                            setSelectedStyle(style);
                            setShowStylePicker(false);
                            // Append style keywords to prompt if empty
                            if (!aiPrompt.trim()) {
                              setAiPrompt(style.tagline);
                            }
                            aiInputRef.current?.focus();
                          }}
                          currentStyleId={selectedStyle?.id}
                          onClose={() => setShowStylePicker(false)}
                        />
                      </Suspense>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {showSuggestions && !aiPrompt && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="mt-4 flex items-center gap-2 flex-wrap justify-center"
                    >
                      <span className="text-xs text-muted font-bold uppercase tracking-wider">Try:</span>
                      {STYLE_SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setAiPrompt((prev) => (prev ? `${prev}, ${s.toLowerCase()}` : s));
                            setShowSuggestions(false);
                            aiInputRef.current?.focus();
                          }}
                          className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-muted hover:text-white hover:border-white/30 hover:bg-white/10 transition-all"
                        >
                          {s}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Mobile Search Bar (header search is md+) */}
            <div className="md:hidden mb-6 relative">
              <Icons.Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Search projects & templates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search projects and templates"
                className="w-full bg-white/[0.04] border border-white/10 rounded-full pl-10 pr-9 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  <Icons.X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick Create Presets & Direct Workflows */}
            <div className="mb-8 space-y-2.5">
              <DashboardQuickCreateBar
                onOpenCustomSize={() => setShowCreateModal(true)}
                onQuickCreate={handleCreateCustomBlankProject}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Icons.Uploads className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Import PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNodeGraph(true)}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Icons.GitMerge className="w-3.5 h-3.5 text-zinc-400" />
                  <span>AI Pipelines (Node Graph)</span>
                </button>
              </div>
            </div>

            {/* Recent Projects & Templates */}
            <div className="mb-10">
              <div className="flex flex-col gap-3 mb-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-6" role="tablist" aria-label="Library sections">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeLibraryTab === 'recent'}
                      onClick={() => setActiveLibraryTab('recent')}
                      className={`text-xs font-black uppercase tracking-[0.2em] pb-1.5 border-b-2 transition-all cursor-pointer ${
                        activeLibraryTab === 'recent'
                          ? 'text-white border-white'
                          : 'text-muted border-transparent hover:text-white'
                      }`}
                    >
                      Recent ({projects.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeLibraryTab === 'templates'}
                      data-testid="nav-templates"
                      onClick={() => setActiveLibraryTab('templates')}
                      className={`text-xs font-black uppercase tracking-[0.2em] pb-1.5 border-b-2 transition-all cursor-pointer ${
                        activeLibraryTab === 'templates'
                          ? 'text-white border-white'
                          : 'text-muted border-transparent hover:text-white'
                      }`}
                    >
                      Templates ({STARTER_TEMPLATES.length})
                    </button>
                  </div>

                  {activeLibraryTab === 'recent' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowFavoritesOnly((prev) => !prev)}
                        aria-pressed={showFavoritesOnly}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          showFavoritesOnly
                            ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                            : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        <Icons.Star className={`w-3 h-3 ${showFavoritesOnly ? 'fill-current' : ''}`} />
                        <span>Favorites</span>
                      </button>
                    </div>
                  )}

                  {activeLibraryTab === 'templates' && (
                    <select
                      value={templateSort}
                      onChange={(e) => setTemplateSort(e.target.value as 'newest' | 'popular' | 'name')}
                      aria-label="Sort templates"
                      className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white/[0.05] text-zinc-200 hover:text-white hover:bg-white/10 border border-white/10 focus:outline-none focus:border-white/30 transition-all cursor-pointer [&>option]:bg-surface-dark-1 [&>option]:text-white"
                    >
                      <option value="newest">Sort: Newest</option>
                      <option value="popular">Sort: Popular</option>
                      <option value="name">Sort: Name</option>
                    </select>
                  )}
                </div>

                {activeLibraryTab === 'recent' && selectedProjectIds.length > 0 && (
                  <div
                    data-testid="dashboard-bulk-action-bar"
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl smoked-glass border border-white/15 animate-fade-in"
                  >
                    <span className="text-xs font-semibold text-white">
                      {selectedProjectIds.length} {selectedProjectIds.length === 1 ? 'project' : 'projects'} selected
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedProjectIds(filteredProjects.map((p) => p.id))}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-zinc-200 transition-colors"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedProjectIds([])}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-zinc-300 transition-colors"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleBulkDeleteSelected()}
                        className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/35 text-xs font-semibold text-red-200 transition-colors"
                      >
                        Delete Selected
                      </button>
                    </div>
                  </div>
                )}

                {activeLibraryTab === 'templates' && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {availableTemplateCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTemplateCategory(cat)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                          templateCategory === cat
                            ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                            : 'bg-white/[0.05] text-zinc-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {activeLibraryTab === 'recent' && (
                <>
                  {!isLoading && projects.length > 0 && filteredProjects.length === 0 ? (
                    <EmptyState
                      icon={Icons.Search}
                      title="No matching projects"
                      description={
                        searchQuery.trim()
                          ? `No projects match "${searchQuery.trim()}".`
                          : 'No favorite projects found in this filter.'
                      }
                      action={{
                        label: 'Clear filters',
                        onClick: () => {
                          setSearchQuery('');
                          setShowFavoritesOnly(false);
                        },
                      }}
                    />
                  ) : !isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                      <motion.button
                        layout
                        type="button"
                        data-testid="dashboard-new-blank-btn"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setShowCreateModal(true)}
                        title="Create a new blank canvas with custom dimensions or paper size"
                        aria-label="Blank Canvas"
                        className="group bg-surface-dark-2 border border-dashed border-white/15 hover:border-white/40 rounded-xl overflow-hidden cursor-pointer transition-all shadow-lg hover:shadow-xl text-left flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                      >
                        <div className="aspect-[16/10] bg-surface-dark-3/70 group-hover:bg-white/[0.04] relative overflow-hidden flex items-center justify-center transition-colors">
                          <div
                            className="w-14 h-14 rounded-2xl bg-white/[0.06] group-hover:bg-white group-hover:text-zinc-950 border border-white/15 group-hover:border-white text-zinc-200 flex items-center justify-center shadow-lg transition-all duration-200 group-hover:scale-105"
                            aria-hidden="true"
                          >
                            <Icons.Plus className="w-7 h-7" />
                          </div>
                        </div>
                        <div className="p-4 flex items-start justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-sm text-white truncate mb-1 group-hover:text-zinc-200 transition-colors">
                              Blank Canvas
                            </div>
                            <div className="text-xs text-muted">Custom size, A4, print &amp; social</div>
                          </div>
                        </div>
                      </motion.button>
                      {filteredProjects.map((project) => (
                        <DashboardProjectCard
                          key={project.id}
                          project={project}
                          isSelected={selectedProjectIds.includes(project.id)}
                          isEditing={editingProjectId === project.id}
                          isDuplicating={duplicatingId === project.id}
                          newName={newName}
                          isMenuOpen={openMenuProjectId === project.id}
                          onOpen={(proj) => {
                            loadProject(proj.id);
                            onOpenProject(proj);
                          }}
                          onToggleSelect={toggleProjectSelection}
                          onNewNameChange={setNewName}
                          onRenameCommit={handleRename}
                          onRenameCancel={() => setEditingProjectId(null)}
                          onToggleMenu={(e, id) => {
                            e.stopPropagation();
                            setOpenMenuProjectId((prev) => (prev === id ? null : id));
                          }}
                          onStartRename={startRenaming}
                          onDuplicate={(e, proj) => {
                            setOpenMenuProjectId(null);
                            handleDuplicate(e, proj);
                          }}
                          onDelete={(e, id) => {
                            setOpenMenuProjectId(null);
                            handleDelete(e, id);
                          }}
                        />
                      ))}
                    </div>
                  ) : null}
                </>
              )}

              {activeLibraryTab === 'templates' && (
                <>
                  <div
                    id="templates-grid"
                    data-testid="dashboard-templates-grid"
                    className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4"
                  >
                    {visibleTemplates.map((tmpl) => (
                      <button
                        key={tmpl.id}
                        data-testid={`dashboard-template-btn-${tmpl.id}`}
                        onClick={() => handleStartFromTemplate(tmpl.id)}
                        className="group bg-surface-dark-2 border border-white/[0.08] rounded-xl overflow-hidden text-left hover:border-white/35 transition-all shadow-lg hover:shadow-xl hover:scale-[1.015] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                      >
                        <div className="aspect-[4/5] relative overflow-hidden bg-[#0A0B0E]">
                          <TemplatePreview template={tmpl} containerWidth={260} containerHeight={325} className="p-2" />
                          <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between pointer-events-none">
                            <span className="bg-black/75 backdrop-blur-md border border-white/15 px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider text-zinc-100">
                              {tmpl.category}
                            </span>
                            {(tmpl.id.startsWith('mp-') || tmpl.id.startsWith('flagship_')) && (
                              <span className="bg-[#FAFAFA] px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider text-[#0A0A0C] shadow">
                                STUDIO
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="p-3">
                          <div className="font-semibold text-xs text-white truncate group-hover:text-zinc-200 transition-colors">
                            {tmpl.name}
                          </div>
                          <div className="text-[11px] text-muted mt-0.5 font-mono">{tmpl.size.name}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                  {sortedTemplates.length === 0 && (
                    <div className="text-center py-8 text-muted text-xs">
                      No templates match your search. Try a different keyword or category.
                    </div>
                  )}
                  {hasMoreTemplates && (
                    <div
                      ref={templatesSentinelRef}
                      aria-hidden="true"
                      className="flex items-center justify-center py-8 text-xs font-bold text-muted uppercase tracking-[0.2em]"
                    >
                      Loading more templates...
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Removed empty state from bottom, now correctly placed in Recent Projects block */}

            {/* Loading State */}
            {isLoading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="bg-surface-dark-1 border border-white/5 rounded-2xl overflow-hidden animate-pulse"
                  >
                    <div className="aspect-[16/10] bg-white/5" />
                    <div className="p-4 space-y-2">
                      <div className="h-4 bg-white/5 rounded w-3/4" />
                      <div className="h-3 bg-white/5 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {showNodeGraph && (
        <div className="fixed inset-0 z-[100] bg-surface-dark-2">
          <Suspense fallback={null}>
            <NodeGraph
              onClose={() => setShowNodeGraph(false)}
              onExportToCanvas={async (result) => {
                setShowNodeGraph(false);
                const videoPayload = extractNodeVideoPayload(result);
                if (videoPayload) {
                  const st = useStore.getState();
                  const activeKit = st.brandKits?.[0];
                  const { artboard, width, height, durationSec } = buildEditableVideoReelArtboard({
                    ...videoPayload,
                    brandPrimaryColor: activeKit?.colors?.[0] || '#F59E0B',
                    brandFontFamily: activeKit?.fonts?.[0] || 'Montserrat',
                  });
                  const size = { width, height, name: artboard.name };
                  const initialState: any = {
                    artboards: [artboard],
                    activeArtboardId: artboard.id,
                    canvasBackgroundColor: '#0A0A0C',
                    canvasSize: size,
                  };
                  const newProjectId = await createProject(artboard.name, size, initialState);
                  const s = useStore.getState();
                  const created = s.projects.find((p) => p.id === newProjectId);
                  if (created) {
                    loadProject(created.id);
                    onOpenProject(created);
                    s.setShowMotionTimeline?.(true);
                    s.playMotionFromStart?.(durationSec);
                    s.addToast?.('Video shot loaded on editable canvas with safe-zone Headline & CTA.', 'success');
                  }
                  return;
                }
                const imageUrl = result?.image?.src || result?.image;
                if (!imageUrl || typeof imageUrl !== 'string') {
                  return;
                }
                const size = { width: 1080, height: 1080, name: 'Node Graph Render' };
                const imageLayer = {
                  id: `node_img_${Date.now()}`,
                  type: 'image' as const,
                  name: 'Node Graph Output',
                  src: imageUrl,
                  x: 0,
                  y: 0,
                  width: size.width,
                  height: size.height,
                  rotation: 0,
                  opacity: 1,
                  locked: false,
                  visible: true,
                  flipX: false,
                  flipY: false,
                  filters: {
                    brightness: 100,
                    contrast: 100,
                    saturation: 100,
                    grayscale: 0,
                    sepia: 0,
                    blur: 0,
                    hueRotate: 0,
                    vignette: 0,
                    opacity: 1,
                  },
                  blendMode: 'normal' as const,
                  skewX: 0,
                  skewY: 0,
                  perspective: 0,
                  rotateX: 0,
                  rotateY: 0,
                };
                const initialState: any = {
                  artboards: [
                    {
                      id: 'default',
                      name: 'Artboard 1',
                      x: 0,
                      y: 0,
                      width: size.width,
                      height: size.height,
                      layers: [imageLayer],
                    },
                  ],
                  activeArtboardId: 'default',
                  canvasBackgroundColor: '#ffffff',
                  canvasSize: size,
                };
                const newProjectId = await createProject('Node Graph Output', size, initialState);
                const s = useStore.getState();
                const created = s.projects.find((p) => p.id === newProjectId);
                if (created) {
                  loadProject(created.id);
                  onOpenProject(created);
                }
              }}
            />
          </Suspense>
        </div>
      )}

      {showPricingModal && (
        <Suspense fallback={null}>
          <PricingModal onClose={() => setShowPricingModal(false)} />
        </Suspense>
      )}

      <CreateProjectModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateCustomBlankProject}
        subtitle="Pick a paper/social preset or enter any custom width and height."
        confirmLabel="Create Blank Canvas"
      />

      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, projectId: null })}
        onConfirm={confirmDelete}
        title="Delete Project?"
        message="This action cannot be undone. All your carefully crafted layers and AI generations in this design will be permanently removed."
        confirmLabel="Delete Forever"
        variant="danger"
      />
    </div>
  );
};
