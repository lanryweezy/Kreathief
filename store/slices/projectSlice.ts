import { StateCreator } from 'zustand';
import { Project, CanvasSize, Artboard } from '../../types';
import { storageService } from '../../services/storageService';
import { v4 as uuidv4 } from '../../utils/uuid';
import { createNebulaDemoDesign } from './project/demoDesign';
import { log } from '../../utils/log';
import { config } from '../../config';
import { mergeDefaultBrandKits } from '../../config/defaultBrandKits';
import type { StoreState } from '../useStore';

export interface ProjectSlice {
  projects: Project[];
  projectId: string;
  projectTitle: string;
  isSaving: boolean;
  syncStatus: 'synced' | 'offline' | 'syncing' | 'error';
  lastSaved: Date | null;
  hasUnsavedChanges: boolean;
  autoSaveEnabled: boolean;
  communityProjects: any[];
  shareToCommunity: (project: Project) => void;

  setSyncStatus: (status: 'synced' | 'offline' | 'syncing' | 'error') => void;
  setProjectId: (id: string) => void;
  setProjectTitle: (title: string) => void;
  setIsSaving: (isSaving: boolean) => void;
  setHasUnsavedChanges: (hasChanges: boolean) => void;
  setAutoSaveEnabled: (enabled: boolean) => void;
  saveProject: () => Promise<void>;
  startAutoSave: () => void;
  stopAutoSave: () => void;
  createProject: (name: string, size?: CanvasSize, initialState?: any) => Promise<string>;
  deleteProject: (id: string) => Promise<void>;
  duplicateProject: (project: Project) => Promise<void>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<void>;
  loadProject: (id: string) => void;
  loadAllProjects: () => Promise<void>;
  setProjects: (projects: Project[]) => void;
  initializeProject: (project: Project) => void;

  // Comments
  addCanvasComment: (x: number, y: number, content: string, author: { name: string; avatar?: string }) => void;
  resolveCanvasComment: (id: string) => void;
  deleteCanvasComment: (id: string) => void;
  updateCanvasComment: (id: string, content: string) => void;
}

let autoSaveTimer: NodeJS.Timeout | null = null;

export function sanitizeLayer(layer: any): any {
  if (!layer || typeof layer !== 'object') {
    return layer;
  }
  const safe = { ...layer };
  const str = (v: any, def = ''): string => {
    if (v === null || v === undefined) {
      return def;
    }
    if (typeof v === 'string') {
      return v;
    }
    if (typeof v === 'object') {
      return def;
    }
    return String(v);
  };
  const num = (v: any, def = 0): number => {
    if (typeof v === 'number') {
      return v;
    }
    if (typeof v === 'string') {
      const n = Number(v);
      return isNaN(n) ? def : n;
    }
    return def;
  };
  safe.id = str(safe.id, `layer_${uuidv4().slice(0, 12)}`);
  safe.name = str(safe.name, `${safe.type || 'shape'} Layer`);
  safe.type = str(safe.type, 'shape');
  safe.x = num(safe.x);
  safe.y = num(safe.y);
  safe.width = num(safe.width, 100);
  safe.height = num(safe.height, 100);
  safe.rotation = num(safe.rotation);
  safe.opacity = typeof safe.opacity === 'number' ? safe.opacity : num(safe.opacity, 1);
  safe.locked = !!safe.locked;
  safe.visible = safe.visible !== false;
  if (safe.text !== null && typeof safe.text === 'object') {
    safe.text = str(safe.text);
  }
  if (safe.fontFamily !== null && typeof safe.fontFamily === 'object') {
    safe.fontFamily = str(safe.fontFamily);
  }
  if (safe.fill !== null && typeof safe.fill === 'object') {
    const isGradientFill =
      ('stops' in safe.fill && Array.isArray(safe.fill.stops)) ||
      ('colors' in safe.fill && Array.isArray(safe.fill.colors)) ||
      safe.fill.type === 'linear' ||
      safe.fill.type === 'radial';
    if (isGradientFill) {
      safe.fill = {
        ...safe.fill,
        type: safe.fill.type === 'radial' ? 'radial' : 'linear',
        ...(Array.isArray(safe.fill.stops)
          ? {
              stops: safe.fill.stops.map((s: any, idx: number) => ({
                color: str(s?.color, '#000000'),
                offset: typeof s?.offset === 'number' ? s.offset : idx,
              })),
            }
          : {}),
        ...(Array.isArray(safe.fill.colors)
          ? {
              colors: safe.fill.colors.map((c: any, idx: number) => ({
                color: str(c?.color, '#000000'),
                position: typeof c?.position === 'number' ? c.position : idx,
              })),
            }
          : {}),
      };
    } else {
      safe.fill = str(safe.fill);
    }
  }
  if (safe.stroke !== null && typeof safe.stroke === 'object' && typeof safe.stroke.color !== 'string') {
    safe.stroke = { ...safe.stroke, color: str(safe.stroke.color, '#000000') };
  }
  if (safe.blendMode !== null && typeof safe.blendMode === 'object') {
    safe.blendMode = str(safe.blendMode);
  }
  if (safe.maskLayerId !== null && typeof safe.maskLayerId === 'object') {
    safe.maskLayerId = str(safe.maskLayerId);
  }
  if (safe.groupId !== null && typeof safe.groupId === 'object') {
    safe.groupId = str(safe.groupId);
  }
  if (safe.masterId !== null && typeof safe.masterId === 'object') {
    safe.masterId = str(safe.masterId);
  }
  if (safe.componentId !== null && typeof safe.componentId === 'object') {
    safe.componentId = str(safe.componentId);
  }
  if (safe.src !== null && typeof safe.src === 'object') {
    safe.src = str(safe.src);
  }
  if (safe.pathData !== null && typeof safe.pathData === 'object') {
    safe.pathData = str(safe.pathData);
  }
  if (safe.filter !== null && typeof safe.filter === 'object') {
    safe.filter = str(safe.filter);
  }
  if (safe.color !== null && typeof safe.color === 'object') {
    safe.color = str(safe.color, '#000000');
  }
  if (typeof safe.shadow === 'object' && safe.shadow !== null) {
    safe.shadow = { ...safe.shadow, color: str(safe.shadow?.color, '#000000') };
  }
  if (typeof safe.cornerRadius === 'object') {
    safe.cornerRadius = num(safe.cornerRadius);
  }
  if (typeof safe.fontSize === 'object') {
    safe.fontSize = num(safe.fontSize, 16);
  }
  if (typeof safe.fontWeight === 'object') {
    safe.fontWeight = str(safe.fontWeight, 'normal');
  }
  if (typeof safe.fontStyle === 'object') {
    safe.fontStyle = str(safe.fontStyle, 'normal');
  }
  if (typeof safe.textAlign === 'object') {
    safe.textAlign = str(safe.textAlign, 'left');
  }
  if (typeof safe.textDecoration === 'object') {
    safe.textDecoration = str(safe.textDecoration);
  }
  if (typeof safe.textTransform === 'object') {
    safe.textTransform = str(safe.textTransform);
  }
  if (typeof safe.letterSpacing === 'object') {
    safe.letterSpacing = num(safe.letterSpacing);
  }
  if (typeof safe.strokeWidth === 'object') {
    safe.strokeWidth = num(safe.strokeWidth, 1);
  }
  return safe;
}

function sanitizeArtboardLayers(artboards: any[]): any[] {
  return artboards.map((ab) => ({
    ...ab,
    id: typeof ab.id === 'string' ? ab.id : String(ab.id || ''),
    name: typeof ab.name === 'string' ? ab.name : String(ab.name || 'Artboard'),
    layers: Array.isArray(ab.layers) ? ab.layers.map(sanitizeLayer) : [],
  }));
}

export const createProjectSlice: StateCreator<StoreState, [], [], ProjectSlice> = (set, get) => ({
  projects: [],
  projectId: uuidv4(),
  projectTitle: 'Untitled Design',
  isSaving: false,
  syncStatus: 'synced',
  lastSaved: null,
  hasUnsavedChanges: false,
  autoSaveEnabled: true,
  communityProjects: [],
  shareToCommunity: (project: Project) => {
    set((state) => ({
      communityProjects: [
        {
          id: `tpl_shared_${Date.now()}`,
          title: project.name,
          author: 'You',
          likes: 0,
          downloads: 0,
          thumbnail: project.thumbnail || 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?w=800&q=80',
          tags: ['Community', 'Shared'],
          category: 'Social',
          state: project.state,
        },
        ...state.communityProjects,
      ],
    }));
  },

  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setProjectId: (projectId) => set({ projectId }),
  setProjectTitle: (projectTitle) => {
    set({ projectTitle, hasUnsavedChanges: true });
  },
  setIsSaving: (isSaving) => set({ isSaving }),
  setHasUnsavedChanges: (hasUnsavedChanges) => set({ hasUnsavedChanges }),
  setAutoSaveEnabled: (autoSaveEnabled) => {
    set({ autoSaveEnabled });
    if (autoSaveEnabled) {
      get().startAutoSave();
    } else {
      get().stopAutoSave();
    }
  },

  startAutoSave: () => {
    if (autoSaveTimer) {
      clearInterval(autoSaveTimer);
    }

    autoSaveTimer = setInterval(
      () => {
        const state = get();
        if (state.projectId && state.hasUnsavedChanges && !state.isSaving && state.autoSaveEnabled) {
          state.saveProject();
        }
      },
      (get().user?.preferences?.autoSaveInterval || 5) * 60 * 1000
    ); // User preference in minutes or default 5
  },

  stopAutoSave: () => {
    if (autoSaveTimer) {
      clearInterval(autoSaveTimer);
      autoSaveTimer = null;
    }
  },

  saveProject: async () => {
    const {
      projectId,
      projectTitle,
      artboards,
      activeArtboardId,
      canvasBackgroundColor,
      canvasFilters,
      canvasSize,
      brandKits,
      showGrid,
      showRulers,
    } = get();
    if (!projectId) {
      return;
    }

    set({ isSaving: true, syncStatus: 'syncing' });
    const pastAtSaveStart = get().past;
    try {
      const existingProject = get().projects.find((p: Project) => p.id === projectId);
      const updatedProject: Project = {
        id: projectId,
        name: projectTitle,
        thumbnail: existingProject?.thumbnail,
        updatedAt: Date.now(),
        state: {
          artboards,
          activeArtboardId,
          canvasBackgroundColor,
          canvasFilters,
          canvasSize,
          brandKits,
          showGrid,
          showRulers,
          creativeBriefMemory: (get() as any).creativeBriefMemory || null,
          unifiedTimeline: Array.isArray((get() as any).unifiedTimeline)
            ? (get() as any).unifiedTimeline.slice(-150)
            : [],
          agentBrief: (get() as any).agentBrief || null,
        },
        comments: existingProject?.comments || [],
      };
      await storageService.saveProject(updatedProject);
      await storageService.saveSessionMirror(projectId, updatedProject.state, get().past, get().future, projectTitle);
      set((state) => ({
        isSaving: false,
        syncStatus: 'synced',
        lastSaved: new Date(),
        // Only clear the dirty flag if neither canvas history nor title changed while the save was in flight
        hasUnsavedChanges: state.past !== pastAtSaveStart || state.projectTitle !== projectTitle,
        projects: state.projects.some((p: Project) => p.id === projectId)
          ? state.projects.map((p: Project) => (p.id === projectId ? updatedProject : p))
          : [updatedProject, ...state.projects],
      }));
    } catch (e) {
      log.error('Save failed', e, { projectId });
      set({ isSaving: false, syncStatus: 'error' });
      // Show error toast
      get().addToast?.('Failed to sync to cloud', 'error');
    }
  },

  createProject: async (name, size, initialState) => {
    const id = uuidv4();
    const defaultArtboard: Artboard =
      name.toLowerCase().includes('demo') || name.toLowerCase().includes('nebula')
        ? createNebulaDemoDesign()
        : {
            id: 'default',
            name: 'Artboard 1',
            x: 0,
            y: 0,
            width: size?.width || 1080,
            height: size?.height || 1080,
            layers: [],
          };

    if (defaultArtboard.id === 'nebula_demo') {
      defaultArtboard.id = uuidv4();
    }

    const newProject: Project = {
      id,
      name,
      updatedAt: Date.now(),
      comments: [],
      state: initialState || {
        artboards: [defaultArtboard],
        activeArtboardId: defaultArtboard.id,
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
        canvasSize: size || { width: 1080, height: 1080, name: 'Square (IG Post)' },
      },
    };
    await storageService.saveProject(newProject);
    set((state) => ({ projects: [newProject, ...state.projects] }));
    get().initializeProject(newProject);
    return id;
  },

  deleteProject: async (id) => {
    await storageService.deleteProject(id);
    set((state) => ({ projects: state.projects.filter((p: Project) => p.id !== id) }));
  },

  duplicateProject: async (project) => {
    const newProject = {
      ...project,
      id: uuidv4(),
      name: `${project.name} Copy`,
      updatedAt: Date.now(),
    };
    await storageService.saveProject(newProject);
    set((state) => ({ projects: [newProject, ...state.projects] }));
  },

  updateProject: async (id, updates) => {
    const { projects } = get();
    const project = projects.find((p: Project) => p.id === id);
    if (!project) {
      return;
    }

    const updatedProject = { ...project, ...updates, updatedAt: Date.now() };
    await storageService.saveProject(updatedProject);
    set((state) => ({
      projects: state.projects.map((p: Project) => (p.id === id ? updatedProject : p)),
    }));
  },

  loadProject: (id) => {
    const { projects } = get();
    const project = projects.find((p: Project) => p.id === id);
    if (project) {
      get().initializeProject(project);
    }
  },

  loadAllProjects: async () => {
    const projects = await storageService.getAllProjects();
    set({ projects });
  },

  setProjects: (projects) => set({ projects }),

  initializeProject: (project) => {
    get().cancelPendingSessionMirror?.();
    // Migration: if project has root layers but no artboards, create a default artboard
    let artboards = sanitizeArtboardLayers(project.state.artboards || []);
    let activeArtboardId = project.state.activeArtboardId || (artboards.length > 0 ? artboards[0].id : 'default');

    if (artboards.length === 0 && (project.state as any).layers?.length >= 0) {
      artboards = [
        {
          id: 'default',
          name: 'Artboard 1',
          x: 0,
          y: 0,
          width: project.state.canvasSize?.width || 1080,
          height: project.state.canvasSize?.height || 1080,
          layers: sanitizeArtboardLayers([{ layers: (project.state as any).layers || [] }])[0]?.layers || [],
        },
      ];
      activeArtboardId = 'default';
    } else if (artboards.length > 0 && artboards[0].layers.length === 0 && (project.state as any).layers?.length > 0) {
      // Handle templates where layers are at the root state level but artboards exist
      artboards = [
        {
          ...artboards[0],
          layers: Array.isArray((project.state as any).layers) ? (project.state as any).layers.map(sanitizeLayer) : [],
        },
        ...artboards.slice(1),
      ];
    }

    const fallbackBg = project.state.canvasBackgroundColor || '#ffffff';
    artboards = artboards.map((ab: any) => (ab.backgroundColor ? ab : { ...ab, backgroundColor: fallbackBg }));
    const activeBoard = artboards.find((ab: any) => ab.id === activeArtboardId) || artboards[0];

    set({
      projectId: project.id,
      projectTitle: project.name,
      artboards,
      activeArtboardId,
      canvasBackgroundColor: activeBoard?.backgroundColor || fallbackBg,
      canvasFilters: project.state.canvasFilters || {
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
      canvasSize: project.state.canvasSize,
      brandKits: mergeDefaultBrandKits(project.state.brandKits),
      selectedLayerIds: [],
      showGrid: project.state?.showGrid || false,
      showRulers: project.state?.showRulers || false,
      creativeBriefMemory: (project.state as any).creativeBriefMemory || null,
      unifiedTimeline: Array.isArray((project.state as any).unifiedTimeline)
        ? (project.state as any).unifiedTimeline
        : [],
      agentBrief: (project.state as any).agentBrief || null,
      lastSaved: new Date(project.updatedAt),
      hasUnsavedChanges: false,
      past: [],
      future: [],
      __lastStateSnapshot: null,
    } as any);

    if (artboards.length === 0 && project.name === 'Untitled Design') {
      const demo = createNebulaDemoDesign();
      set({ artboards: [demo], activeArtboardId: demo.id });
    }

    // Start auto-save
    get().startAutoSave();
  },

  // Comments Actions
  addCanvasComment: (x, y, content, author) => {
    const { projectId, user } = get();
    if (!projectId || !user) {
      return;
    }

    const newComment = {
      id: uuidv4(),
      x,
      y,
      content,
      author,
      createdAt: Date.now(),
      resolved: false,
      userId: user.id,
    };

    set((state) => ({
      projects: state.projects.map((p: Project) =>
        p.id === projectId ? { ...p, comments: [...(p.comments || []), newComment] } : p
      ),
    }));
    get().saveProject();

    // Persist to Supabase in background
    import('../../services/commentService')
      .then(({ commentService }) =>
        commentService.addCanvasComment(projectId, user.id, user.name, user.avatar || null, x, y, content)
      )
      .catch((err) => {
        log.error('Comment sync failed', err, { projectId });
        get().addToast?.('Comment could not be synced to cloud', 'error');
      });
  },

  resolveCanvasComment: (id) => {
    const { projectId } = get();
    if (!projectId) {
      return;
    }

    set((state) => ({
      projects: state.projects.map((p: Project) =>
        p.id === projectId
          ? {
              ...p,
              comments: (p.comments || []).map((c) => (c.id === id ? { ...c, resolved: !c.resolved } : c)),
            }
          : p
      ),
    }));
    get().saveProject();

    import('../../services/commentService')
      .then(({ commentService }) => commentService.resolveCanvasComment(id))
      .catch((err) => {
        log.error('Comment resolve sync failed', err, { projectId, commentId: id });
        get().addToast?.('Comment could not be synced to cloud', 'error');
      });
  },

  deleteCanvasComment: (id) => {
    const { projectId } = get();
    if (!projectId) {
      return;
    }

    set((state) => ({
      projects: state.projects.map((p: Project) =>
        p.id === projectId
          ? {
              ...p,
              comments: (p.comments || []).filter((c) => c.id !== id),
            }
          : p
      ),
    }));
    get().saveProject();

    import('../../services/commentService')
      .then(({ commentService }) => commentService.deleteCanvasComment(id))
      .catch((err) => {
        log.error('Comment delete sync failed', err, { projectId, commentId: id });
        get().addToast?.('Comment could not be synced to cloud', 'error');
      });
  },

  updateCanvasComment: (id, content) => {
    const { projectId } = get();
    if (!projectId) {
      return;
    }

    set((state) => ({
      projects: state.projects.map((p: Project) =>
        p.id === projectId
          ? {
              ...p,
              comments: (p.comments || []).map((c) => (c.id === id ? { ...c, content, createdAt: Date.now() } : c)),
            }
          : p
      ),
    }));
    get().saveProject();
  },
});
