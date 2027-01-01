import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../../constants';
import { ModalWrapper } from './ModalWrapper';
import {
  profileService,
  isGuestAccount,
  loadPersistedUserSettings,
  savePersistedUserSettings,
  normalizeExportFormatPreference,
} from '../../services/profileService';
import { PLANS } from '../../config/plans';
import {
  loadPersistentTasteMemory,
  addCustomTasteRule,
  removeTasteMemoryItem,
  clearPersistentTasteMemory,
  syncTasteMemoryToCloud,
  type PersistentTasteMemory,
} from '../../services/copyBrandIntelligenceEngine';
import { getMyReferralSummary, REFERRAL_BONUS_CREDITS, type ReferralSummary } from '../../services/referralService';

function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 MB';
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.max(1, Math.round(kb))} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(2)} MB`;
  }
  return `${(mb / 1024).toFixed(2)} GB`;
}

function measureProjectsBytes(projects: any[]): number {
  if (!Array.isArray(projects) || projects.length === 0) {
    return 0;
  }
  try {
    const serialized = JSON.stringify(projects);
    return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(serialized).byteLength : serialized.length;
  } catch {
    return 0;
  }
}

type ProfileTab = 'general' | 'preferences' | 'subscription';
const EMPTY_PROJECTS: any[] = [];

export const ProfileModal: React.FC = () => {
  const { showProfileModal, setShowProfileModal, setShowPricingModal, user, setUser, addToast, credits, projects } =
    useStore(
      useShallow((state) => ({
        showProfileModal: state.showProfileModal,
        setShowProfileModal: state.setShowProfileModal,
        setShowPricingModal: (state as any).setShowPricingModal,
        user: state.user,
        setUser: state.setUser,
        addToast: state.addToast,
        credits: (state as any).credits ?? PLANS.free.monthlyCredits,
        projects: Array.isArray(state.projects) ? state.projects : EMPTY_PROJECTS,
      }))
    );

  const [activeTab, setActiveTab] = useState<ProfileTab>('general');

  // Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [bio, setBio] = useState('');
  const [website, setWebsite] = useState('');
  const [location, setLocation] = useState('');
  const [twitter, setTwitter] = useState('');
  const [github, setGithub] = useState('');
  const [linkedin, setLinkedin] = useState('');

  // Preferences State
  const [autoSaveInterval, setAutoSaveInterval] = useState<number>(5);
  const [defaultFormat, setDefaultFormat] = useState<string>('png');
  const [snapToObjects, setSnapToObjects] = useState<boolean>(true);
  const [highDpiRendering, setHighDpiRendering] = useState<boolean>(true);
  const [browserStorageBytes, setBrowserStorageBytes] = useState<number>(0);
  const [tasteMemory, setTasteMemory] = useState<PersistentTasteMemory>(() => loadPersistentTasteMemory());
  const [newRuleText, setNewRuleText] = useState('');
  const [newRuleKind, setNewRuleKind] = useState<'prefer' | 'avoid'>('prefer');
  const [referralInfo, setReferralInfo] = useState<ReferralSummary | null>(null);
  const [copiedRefLink, setCopiedRefLink] = useState(false);

  useEffect(() => {
    if (!showProfileModal || !user?.id || isGuestAccount(user)) {
      return;
    }
    let active = true;
    getMyReferralSummary(user.id)
      .then((info) => {
        if (active) {
          setReferralInfo(info);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showProfileModal, user]);

  const handleClose = useCallback(() => {
    setShowProfileModal(false);
  }, [setShowProfileModal]);

  // Measure real storage usage via StorageManager API when modal opens
  useEffect(() => {
    if (!showProfileModal) {
      return;
    }
    let active = true;
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
      navigator.storage
        .estimate()
        .then((estimate) => {
          if (active && typeof estimate.usage === 'number' && Number.isFinite(estimate.usage)) {
            setBrowserStorageBytes(estimate.usage);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [showProfileModal, projects.length]);

  const projectBytes = useMemo(() => measureProjectsBytes(projects), [projects]);

  // Initialize form when modal opens or user changes, merging persisted local settings
  useEffect(() => {
    if (user && showProfileModal) {
      const persisted = loadPersistedUserSettings(user.id);
      setName(user.name || persisted?.name || '');
      setEmail(user.email || '');
      setRole(user.role || persisted?.role || '');
      setBio(user.bio || persisted?.bio || '');
      setWebsite(user.website || persisted?.website || '');
      setLocation(user.location || persisted?.location || '');
      setTwitter(user.socials?.twitter || persisted?.socials?.twitter || '');
      setGithub(user.socials?.github || persisted?.socials?.github || '');
      setLinkedin(user.socials?.linkedin || persisted?.socials?.linkedin || '');

      const mergedPrefs = { ...(persisted?.preferences || {}), ...(user.preferences || {}) } as any;
      setAutoSaveInterval(mergedPrefs.autoSaveInterval ?? 5);
      setDefaultFormat(normalizeExportFormatPreference(mergedPrefs.defaultFormat));
      setSnapToObjects(mergedPrefs.snapToObjects ?? true);
      setHighDpiRendering(mergedPrefs.highDpiRendering ?? true);
      setTasteMemory(loadPersistentTasteMemory());
    }
  }, [user, showProfileModal]);

  if (!showProfileModal || !user) {
    return null;
  }

  const normalizedPlan = String(user.plan || 'free').toLowerCase();
  const activePlanKey = normalizedPlan === 'pro' ? 'pro' : normalizedPlan === 'team' ? 'team' : 'free';
  const activePlanConfig = PLANS[activePlanKey];
  const maxCredits = activePlanConfig.monthlyCredits;
  const currentCredits = Math.max(0, credits);
  const creditPercent = Math.min(100, Math.round((currentCredits / Math.max(1, maxCredits)) * 100));
  const usedStorageBytes = Math.max(projectBytes, browserStorageBytes);
  const quotaBytes = activePlanConfig.storageGb * 1024 * 1024 * 1024;
  const storagePercent = quotaBytes > 0 ? Math.min(100, Math.round((usedStorageBytes / quotaBytes) * 100)) : 0;
  const formattedUsedStorage = formatStorageBytes(usedStorageBytes);
  const isGuest = isGuestAccount(user);

  const handleSave = async () => {
    const normalizedFormat = normalizeExportFormatPreference(defaultFormat);
    const updatedUser = {
      ...user,
      name,
      email,
      role,
      bio,
      website,
      location,
      socials: {
        twitter,
        github,
        linkedin,
      },
      preferences: {
        theme: user.preferences?.theme || 'dark',
        autoSaveInterval,
        defaultFormat: normalizedFormat,
        snapToObjects,
        highDpiRendering,
      } as any,
      apiKeys: user.apiKeys,
    };
    setUser(updatedUser);

    let emailUpdateFailed = false;
    if (email && email.trim() !== user.email && !isGuest) {
      try {
        const { supabase } = await import('../../lib/supabase/client');
        const { error: emailErr } = await supabase.auth.updateUser({ email: email.trim() });
        if (emailErr) {
          emailUpdateFailed = true;
          addToast(emailErr.message || 'Could not update account email.', 'error');
        } else {
          addToast('Confirmation link sent to your new email address.', 'info');
        }
      } catch {
        // Non-fatal if offline
      }
    }

    savePersistedUserSettings(user.id, {
      name,
      role,
      bio,
      website,
      location,
      avatar: user.avatar,
      socials: updatedUser.socials,
      preferences: updatedUser.preferences,
    });

    if (isGuest) {
      try {
        localStorage.setItem('kreathief_guest_session', JSON.stringify(updatedUser));
      } catch {
        // Ignore quota errors
      }
    } else {
      // Sync to Supabase Profile backend only for authenticated non-guest accounts
      try {
        await profileService.updateProfile(user.id, {
          name,
          bio,
          website,
          location,
          role,
          socials: updatedUser.socials,
          preferences: updatedUser.preferences,
          avatar_url: user.avatar,
        });
      } catch (e) {
        console.warn('Failed to sync profile to cloud', e);
      }
    }

    if (!emailUpdateFailed) {
      addToast('Profile and studio settings updated.', 'success');
      setShowProfileModal(false);
    }
  };

  const handleChangePhoto = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = async (evt) => {
          const avatarUrl = evt.target?.result as string;
          const updated = { ...user, avatar: avatarUrl };
          setUser(updated);
          savePersistedUserSettings(user.id, {
            ...(loadPersistedUserSettings(user.id) || {}),
            avatar: avatarUrl,
          });
          if (!isGuestAccount(user)) {
            await profileService.updateProfile(user.id, { avatar_url: avatarUrl }).catch(() => {});
          }
          addToast('Profile picture updated!', 'success');
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };

  const handleGenerateRandomAvatar = async () => {
    const randomSeed = crypto.randomUUID();
    const newAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${randomSeed}`;
    const updated = { ...user, avatar: newAvatar };
    setUser(updated);
    savePersistedUserSettings(user.id, {
      ...(loadPersistedUserSettings(user.id) || {}),
      avatar: newAvatar,
    });
    if (!isGuestAccount(user)) {
      await profileService.updateProfile(user.id, { avatar_url: newAvatar }).catch(() => {});
    }
    addToast('Generated new AI Bot avatar!', 'info');
  };

  const tabs: { id: ProfileTab; label: string; icon: React.FC<any> }[] = [
    { id: 'general', label: 'General & Bio', icon: Icons.User },
    { id: 'preferences', label: 'Studio Settings', icon: Icons.Sliders },
    { id: 'subscription', label: 'Plan & Storage', icon: Icons.Star },
  ];

  return (
    <ModalWrapper isOpen={showProfileModal} onClose={handleClose} maxWidth="max-w-4xl" showCloseButton={false}>
      <div className="flex flex-col md:flex-row min-h-[580px] bg-[#0c0c0e] text-white overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
        {/* Left Navigation Sidebar */}
        <div className="w-full md:w-64 bg-[#121215] border-b md:border-b-0 md:border-r border-white/[0.06] p-5 flex flex-col justify-between shrink-0">
          <div>
            {/* User Mini Card */}
            <div className="flex items-center gap-3.5 mb-6 p-3 rounded-xl bg-white/[0.03] border border-white/[0.05]">
              <div className="relative group shrink-0">
                <img
                  src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.id}`}
                  alt={user.name}
                  className="w-12 h-12 rounded-xl object-cover ring-2 ring-brand-500/30"
                />
                <button
                  onClick={handleChangePhoto}
                  title="Upload Photo"
                  aria-label="Upload Photo"
                  className="absolute inset-0 bg-black/60 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                >
                  <Icons.Camera className="w-4 h-4" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold truncate text-white">{user.name}</div>
                <div className="text-[11px] font-medium text-brand-400 truncate uppercase tracking-wider mt-0.5">
                  {user.plan || 'Free'} Plan
                </div>
              </div>
            </div>

            <div className="text-[10px] font-black uppercase tracking-widest text-white/40 px-3 mb-2">Account Hub</div>

            {/* Nav Tabs */}
            <nav className="space-y-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-white/[0.12] text-white border border-white/15 font-bold'
                        : 'text-white/60 hover:text-white hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-white/50'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-white/[0.06] mt-6 md:mt-0 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleGenerateRandomAvatar}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white/70 hover:text-white text-[11px] font-semibold transition-colors border border-white/[0.05]"
            >
              <Icons.RefreshCw className="w-3.5 h-3.5 text-zinc-300" />
              Randomize Avatar
            </button>
          </div>
        </div>

        {/* Right Main Content Area */}
        <div className="flex-1 flex flex-col justify-between p-6 md:p-8 overflow-y-auto max-h-[75vh] custom-scrollbar">
          <div>
            {/* Header Title */}
            <div className="flex items-center justify-between pb-5 mb-6 border-b border-white/[0.06]">
              <div>
                <h2 className="text-lg font-black text-white tracking-tight">
                  {tabs.find((t) => t.id === activeTab)?.label}
                </h2>
                <p className="text-xs text-white/50 mt-0.5">
                  {activeTab === 'general' && 'Manage your personal identity, bio, and social presence.'}
                  {activeTab === 'preferences' && 'Configure auto-save timers and export defaults.'}
                  {activeTab === 'subscription' && 'Monitor your generation credits, storage limits, and plan level.'}
                </p>
              </div>
              <button
                onClick={() => setShowProfileModal(false)}
                aria-label="Close profile modal"
                className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] text-white/60 hover:text-white transition-colors"
              >
                <Icons.X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab 1: General & Bio */}
            {activeTab === 'general' && (
              <div className="space-y-5 animate-fade-in">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="profile-name" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                      Full Name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/35 transition-colors"
                      placeholder="Your name"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-email" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                      Email Address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/35 transition-colors"
                      placeholder="your.email@example.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="profile-role" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                      Professional Role / Title
                    </label>
                    <input
                      id="profile-role"
                      type="text"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/35 transition-colors"
                      placeholder="e.g. Senior Creative Director"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-location" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                      Location
                    </label>
                    <input
                      id="profile-location"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/35 transition-colors"
                      placeholder="e.g. Lagos, NG"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-bio" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                    Creator Bio
                  </label>
                  <textarea
                    id="profile-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-white/35 transition-colors resize-none"
                    placeholder="Tell the community about your creative work and style..."
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-white/[0.05]">
                  <div>
                    <label htmlFor="profile-website" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                      Website URL
                    </label>
                    <input
                      id="profile-website"
                      type="text"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white/35 transition-colors"
                      placeholder="https://yourportfolio.com"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-twitter" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                      Twitter / X Handle
                    </label>
                    <input
                      id="profile-twitter"
                      type="text"
                      value={twitter}
                      onChange={(e) => setTwitter(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white/35 transition-colors"
                      placeholder="@creator_ai"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-linkedin" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                      LinkedIn Profile
                    </label>
                    <input
                      id="profile-linkedin"
                      type="text"
                      value={linkedin}
                      onChange={(e) => setLinkedin(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white/35 transition-colors"
                      placeholder="in/username"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Studio Settings */}
            {activeTab === 'preferences' && (
              <div className="space-y-5 animate-fade-in">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="profile-autosave" className="text-[11px] font-semibold text-zinc-400 mb-1.5 block">
                      Auto-Save Interval
                    </label>
                    <select
                      id="profile-autosave"
                      value={autoSaveInterval}
                      onChange={(e) => setAutoSaveInterval(Number(e.target.value))}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/35 transition-colors"
                    >
                      <option value={1} className="bg-[#111113]">
                        Every 1 Minute
                      </option>
                      <option value={5} className="bg-[#111113]">
                        Every 5 Minutes (Recommended)
                      </option>
                      <option value={15} className="bg-[#111113]">
                        Every 15 Minutes
                      </option>
                      <option value={0} className="bg-[#111113]">
                        Off (Manual Save Only)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-default-format"
                      className="text-[11px] font-semibold text-zinc-400 mb-1.5 block"
                    >
                      Default Export Format
                    </label>
                    <select
                      id="profile-default-format"
                      value={defaultFormat}
                      onChange={(e) => setDefaultFormat(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/35 transition-colors"
                    >
                      <option value="png" className="bg-[#111113]">
                        PNG (Transparent, High Quality)
                      </option>
                      <option value="jpeg" className="bg-[#111113]">
                        JPEG (Compact Size)
                      </option>
                      <option value="svg" className="bg-[#111113]">
                        SVG (Vector Scalable)
                      </option>
                      <option value="pdf" className="bg-[#111113]">
                        PDF (Print & Document)
                      </option>
                    </select>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] space-y-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white">Snap to Objects & Guides</div>
                      <div className="text-[11px] text-white/50">
                        Automatically align layers when dragging on canvas
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={snapToObjects}
                      onChange={(e) => setSnapToObjects(e.target.checked)}
                      className="w-4 h-4 accent-brand-600 rounded cursor-pointer"
                    />
                  </label>
                  <label className="border-t border-white/[0.05] pt-3 flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white">High-DPI Canvas Rendering</div>
                      <div className="text-[11px] text-white/50">
                        Render vectors at 2x resolution on Retina displays
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={highDpiRendering}
                      onChange={(e) => setHighDpiRendering(e.target.checked)}
                      className="w-4 h-4 accent-brand-600 rounded cursor-pointer"
                    />
                  </label>
                </div>

                {/* AI Agent Taste Memory */}
                <div
                  data-testid="agent-memory-section"
                  className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white">AI Agent Memory</div>
                      <div className="text-[11px] text-white/50">
                        Learned design preferences synced to your account across sessions and devices.
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="reset-agent-memory-btn"
                      onClick={() => {
                        clearPersistentTasteMemory();
                        void syncTasteMemoryToCloud(null);
                        setTasteMemory(loadPersistentTasteMemory());
                        addToast('AI Agent Memory reset.', 'info');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-red-500/15 border border-white/10 hover:border-red-500/30 text-[10px] font-bold uppercase tracking-wider text-white/70 hover:text-red-300 transition-colors shrink-0"
                    >
                      Reset Memory
                    </button>
                  </div>

                  {/* Quick Add Rule */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      aria-label="Memory rule type"
                      value={newRuleKind}
                      onChange={(e) => setNewRuleKind(e.target.value === 'avoid' ? 'avoid' : 'prefer')}
                      className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                    >
                      <option value="prefer" className="bg-[#111113]">
                        Prefer
                      </option>
                      <option value="avoid" className="bg-[#111113]">
                        Avoid
                      </option>
                    </select>
                    <input
                      type="text"
                      data-testid="agent-memory-rule-input"
                      value={newRuleText}
                      onChange={(e) => setNewRuleText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newRuleText.trim()) {
                          e.preventDefault();
                          const next = addCustomTasteRule(newRuleText, newRuleKind);
                          setTasteMemory(next);
                          setNewRuleText('');
                        }
                      }}
                      placeholder={
                        newRuleKind === 'avoid'
                          ? 'e.g. Never use script fonts or neon pink'
                          : 'e.g. Prefer high-contrast Swiss editorial layouts'
                      }
                      className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-brand-500"
                    />
                    <button
                      type="button"
                      data-testid="agent-memory-add-btn"
                      onClick={() => {
                        if (!newRuleText.trim()) {
                          return;
                        }
                        const next = addCustomTasteRule(newRuleText, newRuleKind);
                        setTasteMemory(next);
                        setNewRuleText('');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-bold transition-colors shrink-0"
                    >
                      Add
                    </button>
                  </div>

                  {/* Active Memory Chips */}
                  {(() => {
                    const chips: Array<{
                      field:
                        | 'backgroundPreference'
                        | 'preferredLayouts'
                        | 'preferredFonts'
                        | 'approvedDirections'
                        | 'notes'
                        | 'dislikedStyles';
                      label: string;
                      value: string;
                      tone: 'prefer' | 'avoid';
                    }> = [];
                    if (tasteMemory.backgroundPreference) {
                      chips.push({
                        field: 'backgroundPreference',
                        label:
                          tasteMemory.backgroundPreference === 'dark'
                            ? 'Prefers dark backgrounds'
                            : 'Prefers light backgrounds',
                        value: tasteMemory.backgroundPreference,
                        tone: 'prefer',
                      });
                    }
                    tasteMemory.preferredLayouts.forEach((v) =>
                      chips.push({ field: 'preferredLayouts', label: v, value: v, tone: 'prefer' })
                    );
                    tasteMemory.preferredFonts.forEach((v) =>
                      chips.push({ field: 'preferredFonts', label: v, value: v, tone: 'prefer' })
                    );
                    tasteMemory.approvedDirections.forEach((v) =>
                      chips.push({ field: 'approvedDirections', label: `Approved: ${v}`, value: v, tone: 'prefer' })
                    );
                    tasteMemory.notes.forEach((v) =>
                      chips.push({ field: 'notes', label: v, value: v, tone: 'prefer' })
                    );
                    tasteMemory.dislikedStyles.forEach((v) =>
                      chips.push({ field: 'dislikedStyles', label: `Avoid: ${v}`, value: v, tone: 'avoid' })
                    );

                    if (chips.length === 0) {
                      return (
                        <p className="text-[11px] text-white/40 italic">
                          No learned style rules yet. The agent learns automatically as you approve concepts, revert
                          edits, or add rules above.
                        </p>
                      );
                    }
                    return (
                      <div className="flex flex-wrap gap-1.5">
                        {chips.map((chip) => (
                          <span
                            key={`${chip.field}:${chip.value}`}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border ${
                              chip.tone === 'avoid'
                                ? 'bg-red-500/10 border-red-500/25 text-red-200'
                                : 'bg-white/[0.05] border-white/10 text-white/85'
                            }`}
                          >
                            <span className="max-w-[240px] truncate">{chip.label}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${chip.label}`}
                              onClick={() => setTasteMemory(removeTasteMemoryItem(chip.field, chip.value))}
                              className="text-white/45 hover:text-white leading-none"
                            >
                              x
                            </button>
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Tab 3: Plan & Storage */}
            {activeTab === 'subscription' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="p-6 rounded-3xl bg-gradient-to-r from-brand-900/40 via-[#1a1428] to-surface-dark-1 border border-brand-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-500/20 border border-brand-500/40 text-[10px] font-bold text-brand-300 uppercase tracking-wider mb-2">
                      <Icons.Star className="w-3 h-3" /> {activePlanConfig.name} Tier
                    </div>
                    <h3 className="text-xl font-bold text-white">Kreathief Creative Suite</h3>
                    <p className="text-xs text-white/60 mt-1">
                      You are currently on the{' '}
                      <span className="text-white font-semibold">{activePlanConfig.name} Plan</span> with access to
                      vector design tools, AI assistants, and cloud project storage.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {activePlanKey !== 'free' && (
                      <button
                        onClick={async () => {
                          try {
                            const { billingService } = await import('../../services/billingService');
                            const url = await billingService.openBillingPortal();
                            window.location.href = url;
                          } catch (err: any) {
                            addToast(err?.message || 'Unable to open billing portal right now.', 'error');
                          }
                        }}
                        className="px-4 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white text-xs font-semibold tracking-wide transition-all"
                      >
                        Manage Billing
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setShowProfileModal(false);
                        setShowPricingModal?.(true);
                      }}
                      className="px-5 py-3 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-bold tracking-wide transition-all"
                    >
                      {activePlanKey === 'free' ? 'Upgrade Plan' : 'Change Plan / Top Up'}
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                    <div className="flex justify-between items-center text-xs font-bold mb-2">
                      <span className="text-white">Monthly AI Generation Credits</span>
                      <span className="text-brand-400">
                        {currentCredits} / {maxCredits} Credits
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-white rounded-full transition-all"
                        style={{ width: `${creditPercent}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <span className="text-[11px] text-white/40">
                        Free monthly credits reset on the 1st of every month.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileModal(false);
                          setShowPricingModal?.(true);
                        }}
                        className="text-[11px] font-semibold text-white hover:text-zinc-300 underline underline-offset-2 shrink-0"
                      >
                        Top up +1,000 Credits
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                    <div className="flex justify-between items-center text-xs font-bold mb-2">
                      <span className="text-white">
                        Local Browser &amp; Project Cache ({projects.length}{' '}
                        {projects.length === 1 ? 'project' : 'projects'})
                      </span>
                      <span className="text-zinc-200 tabular-nums" data-testid="profile-storage-usage">
                        {formattedUsedStorage} / {activePlanConfig.storageGb.toFixed(1)} GB plan quota
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-zinc-300 rounded-full transition-all"
                        style={{ width: `${storagePercent}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-white/40 mt-2">
                      Includes custom fonts, uploaded images, artboards, and exported snapshots.
                    </div>
                  </div>

                  {/* Viral Referral Credit Loop */}
                  {!isGuestAccount(user) && referralInfo && (
                    <div
                      data-testid="referral-invite-card"
                      className="p-5 rounded-2xl bg-gradient-to-br from-emerald-950/35 via-white/[0.02] to-brand-950/30 border border-emerald-500/25 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-400">
                            Invite & Earn Free Credits
                          </div>
                          <h4 className="text-sm font-bold text-white mt-0.5">
                            Give +{REFERRAL_BONUS_CREDITS} AI Credits, Get +{REFERRAL_BONUS_CREDITS} AI Credits
                          </h4>
                          <p className="text-[11px] text-white/55 mt-1">
                            Share your personal link. When a designer signs up, both accounts receive +
                            {REFERRAL_BONUS_CREDITS} free AI credits automatically.
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold text-emerald-300">
                            {referralInfo.referralsCount} invited
                          </div>
                          <div className="text-[10px] text-white/45">
                            +{referralInfo.bonusCreditsEarned} credits earned
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          readOnly
                          aria-label="Your referral invite link"
                          value={referralInfo.shareUrl}
                          onFocus={(e) => e.currentTarget.select()}
                          className="flex-1 px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-white/85 focus:outline-none focus:border-emerald-400/50"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(referralInfo.shareUrl);
                                setCopiedRefLink(true);
                                addToast('Invite link copied to clipboard.', 'success');
                                setTimeout(() => setCopiedRefLink(false), 2500);
                              } catch {
                                addToast('Select and copy the invite link above.', 'info');
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-bold transition-colors cursor-pointer"
                          >
                            {copiedRefLink ? 'Copied' : 'Copy Link'}
                          </button>
                          <a
                            href={`https://x.com/intent/tweet?text=${encodeURIComponent(
                              `Designing editable AI posters, 3D mockups, and 300 DPI CMYK print PDFs in @kreathief. Join with my link for +${REFERRAL_BONUS_CREDITS} free AI credits:`
                            )}&url=${encodeURIComponent(referralInfo.shareUrl)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white transition-colors"
                          >
                            Share on X
                          </a>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Action Footer */}
          <div className="pt-5 mt-6 border-t border-white/[0.06] flex items-center justify-between">
            <span className="text-[11px] text-white/40 font-mono hidden sm:inline">User ID: {user.id}</span>
            <div className="flex items-center gap-3 ml-auto">
              <button
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-white/70 hover:text-white text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-6 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-bold transition-all"
              >
                Save All Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalWrapper>
  );
};
