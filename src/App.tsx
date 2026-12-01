import { useCallback, useEffect, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { CreationStudio } from './components/CreationStudio';
import { TemplatesGallery } from './components/TemplatesGallery';
import { EditorView } from './components/EditorView';
import { SecondaryViews } from './components/SecondaryViews';
import { BUILTIN_TEMPLATES, createSamplePagesForTemplate } from './data/templates';
import {
  AspectRatio,
  CardProject,
  CardTemplate,
  ContentProfile,
  FolderItem,
  NavSection,
  WorkspaceItem,
} from './types/cardnews';
import { safeFetchJson } from './utils/api';
import { buildPageImagePrompt, pickContrastSafeBgOverlay } from './utils/imagePrompt';

function createInitialStarterProject(): CardProject {
  const tpl = BUILTIN_TEMPLATES[0];
  const pages = createSamplePagesForTemplate(
    tpl,
    '4:5',
    '읽히는 카드뉴스의 6가지 구조',
  );
  return {
    id: 'proj-starter-1',
    title: '읽히는 카드뉴스의 6가지 구조',
    workspaceId: 'ws-main',
    folderId: 'fld-all',
    aspectRatio: '4:5',
    templateId: tpl.id,
    pages,
    caption: {
      headline: '저장률을 2배 높이는 카드뉴스 구조, 6장으로 정리했습니다.',
      description:
        '첫 장에서 3초 안에 시선을 붙잡고, 한 카드에 하나의 메시지만 담으면 완독률이 달라집니다.\n지금 바로 편집기에서 문구와 이미지를 바꿔 나만의 카드뉴스로 완성해 보세요.',
      hashtags: ['#카드뉴스제작', '#인스타그램마케팅', '#콘텐츠기획', '#CARDNEWSAI'],
      cta: '저장해 두고 다음 콘텐츠 기획할 때 꺼내보세요.',
      tone: '전문적인',
    },
    sources: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'draft',
  };
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('editor');
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([
    { id: 'ws-main', name: '브랜드 에디토리얼 스튜디오', role: 'Owner' },
  ]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('ws-main');
  const [folders, setFolders] = useState<FolderItem[]>([
    { id: 'fld-all', workspaceId: 'ws-main', name: '전체 프로젝트' },
  ]);
  const [activeFolderId, setActiveFolderId] = useState('fld-all');

  const [projects, setProjects] = useState<CardProject[]>(() => [createInitialStarterProject()]);
  const [activeProjectId, setActiveProjectId] = useState<string>('proj-starter-1');

  const [customTemplates, setCustomTemplates] = useState<CardTemplate[]>([]);
  const [favoriteTemplateIds, setFavoriteTemplateIds] = useState<string[]>([
    'tpl-minimal-atelier',
    'tpl-it-bento',
  ]);
  const [profiles, setProfiles] = useState<ContentProfile[]>([]);
  const [settings, setSettings] = useState<{
    autoSave: boolean;
    defaultAspectRatio: AspectRatio;
    defaultLanguage: string;
    exportQuality: 'standard' | 'high';
  }>({
    autoSave: true,
    defaultAspectRatio: '4:5',
    defaultLanguage: '한국어',
    exportQuality: 'high',
  });
  const [hasGeminiKey, setHasGeminiKey] = useState(true);
  const [engines, setEngines] = useState<
    Record<import('./types/cardnews').EngineId, import('./types/cardnews').EngineStatusInfo> | null
  >(null);
  const [testingEngines, setTestingEngines] = useState(false);
  const [savingStatus, setSavingStatus] = useState<'saved' | 'saving' | 'idle'>('idle');
  const [proxyAuthNotice, setProxyAuthNotice] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const projectsRef = useRef<CardProject[]>(projects);
  projectsRef.current = projects;

  useEffect(() => {
    const onProxyAuth = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setProxyAuthNotice(
        detail ||
          '미리보기 창 세션 인증이 만료되었거나 브라우저에서 서드파티 쿠키가 차단되었습니다.',
      );
    };
    window.addEventListener('cardnews:proxy-auth-required', onProxyAuth);
    return () => window.removeEventListener('cardnews:proxy-auth-required', onProxyAuth);
  }, []);

  const refreshEngineStatus = useCallback(async () => {
    try {
      const res = await safeFetchJson<{
        engines: Record<
          import('./types/cardnews').EngineId,
          import('./types/cardnews').EngineStatusInfo
        >;
      }>('/api/engines/status');
      setEngines(res.engines);
    } catch {
      // Ignore transient status fetch failure
    }
  }, []);

  const handleTestEngines = useCallback(async () => {
    setTestingEngines(true);
    try {
      const res = await safeFetchJson<{
        engines: Record<
          import('./types/cardnews').EngineId,
          import('./types/cardnews').EngineStatusInfo
        >;
      }>('/api/engines/test', { method: 'POST' });
      setEngines(res.engines);
    } catch {
      await refreshEngineStatus();
    } finally {
      setTestingEngines(false);
    }
  }, [refreshEngineStatus]);

  // Hydrate persisted state from Express backend
  useEffect(() => {
    const loadState = async () => {
      try {
        const [db, health] = await Promise.all([
          safeFetchJson<Record<string, any>>('/api/state'),
          safeFetchJson<{
            ok: boolean;
            hasGeminiKey: boolean;
            engines?: Record<
              import('./types/cardnews').EngineId,
              import('./types/cardnews').EngineStatusInfo
            >;
          }>('/api/health'),
        ]);
        setHasGeminiKey(Boolean(health.hasGeminiKey));
        if (health.engines) setEngines(health.engines);
        if (db) {
          if (db.workspaces?.length) {
            setWorkspaces(db.workspaces);
            setActiveWorkspaceId(db.workspaces[0].id);
          }
          if (db.folders?.length) {
            setFolders(db.folders);
            setActiveFolderId(db.folders[0].id);
          }
          if (db.customTemplates) setCustomTemplates(db.customTemplates);
          if (db.favoriteTemplateIds) setFavoriteTemplateIds(db.favoriteTemplateIds);
          if (db.profiles) setProfiles(db.profiles);
          if (db.settings) setSettings(db.settings);

          if (db.projects?.length > 0) {
            setProjects(db.projects);
            setActiveProjectId(db.projects[0].id);
          } else {
            // Persist starter project on first boot
            const starter = createInitialStarterProject();
            setProjects([starter]);
            setActiveProjectId(starter.id);
            await safeFetchJson('/api/projects', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(starter),
            });
          }
        }
      } catch {
        // Keep starter state if backend temporarily unavailable
      }
    };
    loadState();
  }, []);

  const persistProjectToServer = useCallback(async (project: CardProject) => {
    setSavingStatus('saving');
    try {
      await safeFetchJson('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(project),
      });
      setSavingStatus('saved');
    } catch {
      setSavingStatus('idle');
    }
  }, []);

  const handleChangeProject = (next: CardProject, saveImmediately = false) => {
    setProjects((prev) => prev.map((p) => (p.id === next.id ? next : p)));

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    if (saveImmediately) {
      persistProjectToServer(next);
    } else if (settings.autoSave) {
      setSavingStatus('saving');
      saveTimerRef.current = window.setTimeout(() => {
        persistProjectToServer(next);
      }, 650);
    }
  };

  const generateFluxForSinglePage = useCallback(
    async (
      projectId: string,
      pageId: string,
      promptOverride?: string,
      target: 'auto' | 'layer' | 'background' = 'auto',
    ) => {
      const targetProj = projectsRef.current.find((p) => p.id === projectId);
      const targetPage = targetProj?.pages.find((pg) => pg.id === pageId);
      if (!targetProj || !targetPage) return;

      const prompt =
        promptOverride?.trim() ||
        targetPage.imagePrompt?.trim() ||
        buildPageImagePrompt(targetPage, targetProj.title);

      // Mark page as generating
      setProjects((prev) =>
        prev.map((p) =>
          p.id !== projectId
            ? p
            : {
                ...p,
                pages: p.pages.map((pg) =>
                  pg.id === pageId
                    ? {
                        ...pg,
                        imagePrompt: prompt,
                        fluxImageStatus: 'generating',
                        fluxImageError: undefined,
                      }
                    : pg,
                ),
              },
        ),
      );

      try {
        const res = await safeFetchJson<{ imageDataUrl: string }>('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            steps: 4,
            styleHint: targetPage.designDirection,
          }),
        });

        setProjects((prev) => {
          const updated = prev.map((p) => {
            if (p.id !== projectId) return p;
            const nextPages = p.pages.map((pg) => {
              if (pg.id !== pageId) return pg;
              const hasImgLayer = pg.layers.some((l) => l.type === 'image');
              const isBgImg = pg.background.type === 'image';
              const applyToBackground =
                target === 'background' || (target === 'auto' && (isBgImg || !hasImgLayer));
              const applyToLayer =
                target === 'layer' || (target === 'auto' && hasImgLayer);
              const safeOverlay = pickContrastSafeBgOverlay(pg);

              return {
                ...pg,
                imagePrompt: prompt,
                fluxImageStatus: 'ready' as const,
                fluxImageError: undefined,
                background: applyToBackground
                  ? isBgImg
                    ? { ...pg.background, imageSrc: res.imageDataUrl }
                    : {
                        ...pg.background,
                        type: 'image' as const,
                        imageSrc: res.imageDataUrl,
                        overlayColor: safeOverlay.overlayColor,
                        overlayOpacity: safeOverlay.overlayOpacity,
                      }
                  : pg.background,
                layers: applyToLayer
                  ? pg.layers.map((l) =>
                      l.type === 'image' ? { ...l, src: res.imageDataUrl } : l,
                    )
                  : pg.layers,
              };
            });
            const nextProj = { ...p, pages: nextPages, updatedAt: new Date().toISOString() };
            persistProjectToServer(nextProj);
            return nextProj;
          });
          return updated;
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'FLUX 이미지 생성에 실패했습니다.';
        setProjects((prev) =>
          prev.map((p) =>
            p.id !== projectId
              ? p
              : {
                  ...p,
                  pages: p.pages.map((pg) =>
                    pg.id === pageId
                      ? { ...pg, fluxImageStatus: 'error', fluxImageError: msg }
                      : pg,
                  ),
                },
          ),
        );
      } finally {
        refreshEngineStatus();
      }
    },
    [persistProjectToServer, refreshEngineStatus],
  );

  const runFluxBatchForProject = useCallback(
    async (project: CardProject) => {
      const pendingPages = project.pages.filter((pg) => pg.fluxImageStatus === 'generating');
      for (const pg of pendingPages) {
        await generateFluxForSinglePage(project.id, pg.id);
      }
    },
    [generateFluxForSinglePage],
  );

  const handleProjectCreated = async (project: CardProject) => {
    setProjects((prev) => [project, ...prev]);
    setActiveProjectId(project.id);
    setActiveNav('editor');
    await persistProjectToServer(project);
    refreshEngineStatus();
    if (project.pages.some((pg) => pg.fluxImageStatus === 'generating')) {
      void runFluxBatchForProject(project);
    }
  };

  const handleDuplicateProject = async (project: CardProject) => {
    const clone: CardProject = {
      ...structuredClone(project),
      id: `proj-${Date.now()}`,
      title: `${project.title} (복사본)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => [clone, ...prev]);
    await persistProjectToServer(clone);
  };

  const handleDeleteProject = async (id: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeProjectId === id) {
        setActiveProjectId(next[0]?.id ?? '');
      }
      return next;
    });
    try {
      await safeFetchJson(`/api/projects/${id}`, { method: 'DELETE' });
    } catch {
      // Proxy/network error already surfaced via event if auth expired
    }
  };

  const handleToggleFavoriteTemplate = async (templateId: string) => {
    setFavoriteTemplateIds((prev) =>
      prev.includes(templateId) ? prev.filter((id) => id !== templateId) : [...prev, templateId],
    );
    try {
      await safeFetchJson('/api/templates/favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId }),
      });
    } catch {
      // Proxy/network error already surfaced via event if auth expired
    }
  };

  const handleSaveCustomTemplate = async (tpl: CardTemplate) => {
    setCustomTemplates((prev) => [tpl, ...prev]);
    try {
      await safeFetchJson('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tpl),
      });
    } catch {
      // Proxy/network error already surfaced via event if auth expired
    }
  };

  const handleCreateFolder = async (name: string) => {
    const data = await safeFetchJson<{ folders: FolderItem[]; folder: FolderItem }>(
      '/api/workspaces/folder',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId: activeWorkspaceId, name }),
      },
    );
    setFolders(data.folders);
    setActiveFolderId(data.folder.id);
  };

  const handleSaveProfile = async (profile: ContentProfile) => {
    const data = await safeFetchJson<{ profiles: ContentProfile[] }>('/api/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    setProfiles(data.profiles);
  };

  const handleDeleteProfile = async (id: string) => {
    const data = await safeFetchJson<{ profiles: ContentProfile[] }>(`/api/profiles/${id}`, {
      method: 'DELETE',
    });
    setProfiles(data.profiles);
  };

  const handleUpdateSettings = async (patch: Partial<typeof settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      await safeFetchJson('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
    } catch {
      // Proxy/network error already surfaced via event if auth expired
    }
  };

  const allTemplates = [...customTemplates, ...BUILTIN_TEMPLATES];
  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0] || null;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white text-slate-900 relative">
      {proxyAuthNotice && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-2xl bg-amber-50 border border-amber-300 shadow-lg rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 text-xs text-amber-950 leading-relaxed">
            <span className="font-bold">미리보기 연결 안내:</span> {proxyAuthNotice}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-2.5 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg"
            >
              새로고침
            </button>
            <a
              href={typeof window !== 'undefined' ? window.location.href : '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 rounded-lg"
            >
              새 탭에서 열기
            </a>
            <button
              type="button"
              onClick={() => setProxyAuthNotice(null)}
              aria-label="닫기"
              className="px-2 py-1 text-xs font-bold text-amber-700 hover:text-amber-950"
            >
              ×
            </button>
          </div>
        </div>
      )}
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onChangeWorkspace={(wsId) => {
          setActiveWorkspaceId(wsId);
          const firstFld = folders.find((f) => f.workspaceId === wsId);
          if (firstFld) setActiveFolderId(firstFld.id);
        }}
        folders={folders}
        activeFolderId={activeFolderId}
        onChangeFolder={setActiveFolderId}
        onCreateFolder={handleCreateFolder}
        hasActiveProject={Boolean(activeProject)}
      />

      {activeNav === 'editor' && activeProject ? (
        <EditorView
          key={activeProject.id}
          project={activeProject}
          onChangeProject={handleChangeProject}
          onSaveAsTemplate={handleSaveCustomTemplate}
          onRetryFluxImage={(pageId, promptOverride) =>
            generateFluxForSinglePage(activeProject.id, pageId, promptOverride)
          }
          onRefreshEngineStatus={refreshEngineStatus}
          savingStatus={savingStatus}
        />
      ) : activeNav === 'link-to-card' || activeNav === 'ai-create' ? (
        <CreationStudio
          mode={activeNav}
          templates={allTemplates}
          profiles={profiles}
          workspaceId={activeWorkspaceId}
          folderId={activeFolderId}
          engines={engines}
          testingEngines={testingEngines}
          onTestEngines={handleTestEngines}
          onRefreshEngineStatus={refreshEngineStatus}
          onProjectCreated={handleProjectCreated}
          onOpenTemplates={() => setActiveNav('templates')}
        />
      ) : activeNav === 'templates' ? (
        <TemplatesGallery
          templates={allTemplates}
          favoriteIds={favoriteTemplateIds}
          onToggleFavorite={handleToggleFavoriteTemplate}
          onCreateCustomTemplate={handleSaveCustomTemplate}
          workspaceId={activeWorkspaceId}
          folderId={activeFolderId}
          onUseTemplate={handleProjectCreated}
        />
      ) : (
        <SecondaryViews
          section={activeNav}
          projects={projects}
          folders={folders}
          activeFolderId={activeFolderId}
          profiles={profiles}
          settings={settings}
          hasGeminiKey={hasGeminiKey}
          engines={engines}
          testingEngines={testingEngines}
          onTestEngines={handleTestEngines}
          onOpenProject={(proj) => {
            setActiveProjectId(proj.id);
            setActiveNav('editor');
          }}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onSaveProfile={handleSaveProfile}
          onDeleteProfile={handleDeleteProfile}
          onUpdateSettings={handleUpdateSettings}
          onNavigate={setActiveNav}
        />
      )}
    </div>
  );
}
