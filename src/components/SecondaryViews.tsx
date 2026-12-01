import React, { useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Layers,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AspectRatio,
  CardProject,
  ContentProfile,
  EngineId,
  EngineStatusInfo,
  FolderItem,
  NavSection,
} from '../types/cardnews';
import { CardRenderer } from './CardRenderer';
import { downloadAllPagesZip } from '../utils/exporter';
import { FONT_OPTIONS } from '../data/templates';
import { EngineStatusStrip } from './EngineStatusStrip';

interface SecondaryViewsProps {
  section: NavSection;
  projects: CardProject[];
  folders: FolderItem[];
  activeFolderId: string;
  profiles: ContentProfile[];
  settings: {
    autoSave: boolean;
    defaultAspectRatio: AspectRatio;
    defaultLanguage: string;
    exportQuality: 'standard' | 'high';
  };
  hasGeminiKey: boolean;
  engines: Record<EngineId, EngineStatusInfo> | null;
  testingEngines: boolean;
  onTestEngines: () => void;
  onOpenProject: (project: CardProject) => void;
  onDuplicateProject: (project: CardProject) => void;
  onDeleteProject: (id: string) => void;
  onSaveProfile: (profile: ContentProfile) => void;
  onDeleteProfile: (id: string) => void;
  onUpdateSettings: (patch: Partial<SecondaryViewsProps['settings']>) => void;
  onNavigate: (nav: NavSection) => void;
}

export const SecondaryViews: React.FC<SecondaryViewsProps> = ({
  section,
  projects,
  folders,
  activeFolderId,
  profiles,
  settings,
  hasGeminiKey,
  engines,
  testingEngines,
  onTestEngines,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onSaveProfile,
  onDeleteProfile,
  onUpdateSettings,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingProfile, setEditingProfile] = useState<ContentProfile | null>(null);

  // 1. 게시물 관리 (Projects Library)
  if (section === 'posts-manage') {
    const filtered = projects.filter((p) => {
      const folderMatch =
        activeFolderId === 'fld-all' || !activeFolderId || p.folderId === activeFolderId;
      const qMatch =
        !searchQuery.trim() ||
        p.title.toLowerCase().includes(searchQuery.toLowerCase());
      return folderMatch && qMatch;
    });

    return (
      <div className="flex-1 h-screen overflow-y-auto bg-[#F8F8FB] p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">게시물 관리</h1>
              <p className="text-sm text-slate-500 mt-1">
                저장된 카드뉴스 프로젝트를 불러오거나 복제·삭제·일괄 다운로드할 수 있습니다.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="프로젝트 검색..."
                  className="pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
                />
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ai-create')}
                className="px-4 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                새 카드뉴스 만들기
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white border border-slate-200/80 rounded-xl p-12 text-center space-y-3">
              <Layers className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">저장된 프로젝트가 없습니다</p>
              <p className="text-xs text-slate-500">
                AI로 콘텐츠를 생성하거나 템플릿 갤러리에서 첫 번째 카드뉴스를 시작해 보세요.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('ai-create')}
                className="px-4 py-2 text-xs font-semibold bg-violet-600 text-white rounded-lg hover:bg-violet-700"
              >
                AI 콘텐츠 제작하기
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((proj) => {
                const folderName =
                  folders.find((f) => f.id === proj.folderId)?.name || '전체 프로젝트';
                return (
                  <div
                    key={proj.id}
                    className="bg-white border border-slate-200/80 rounded-xl overflow-hidden hover:border-violet-300 transition-colors flex flex-col"
                  >
                    <div
                      onClick={() => onOpenProject(proj)}
                      className="bg-slate-100 p-4 flex items-center justify-center cursor-pointer"
                    >
                      {proj.pages[0] && (
                        <div className="rounded-lg overflow-hidden shadow-sm border border-slate-200">
                          <CardRenderer
                            page={proj.pages[0]}
                            aspectRatio={proj.aspectRatio}
                            scale={0.18}
                          />
                        </div>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="text-[11px] text-slate-400 font-medium tabular-nums">
                          {folderName} · {proj.pages.length}장 · {proj.aspectRatio}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 mt-1 truncate">
                          {proj.title}
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                          수정일: {new Date(proj.updatedAt).toLocaleString('ko-KR')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj)}
                          className="flex-1 py-1.5 text-xs font-semibold bg-violet-50 text-violet-700 hover:bg-violet-100 rounded-lg inline-flex items-center justify-center gap-1"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          편집기 열기
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadAllPagesZip(proj.pages, proj.title, proj.aspectRatio)
                          }
                          title="PNG ZIP 다운로드"
                          className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:text-violet-700"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(proj)}
                          title="복제"
                          className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(proj.id)}
                          title="삭제"
                          className="p-1.5 border border-slate-200 rounded-lg text-slate-500 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. 콘텐츠 프로필
  if (section === 'profiles') {
    const startNew = () =>
      setEditingProfile({
        id: `prof-${Date.now()}`,
        name: '새 브랜드 프로필',
        brandHandle: '@brand.studio',
        tone: '명확하고 신뢰감 있는 전문가 어조',
        primaryColor: '#18181B',
        accentColor: '#7C3AED',
        titleFont: '"Noto Sans KR", sans-serif',
        bodyFont: '"Noto Sans KR", sans-serif',
        defaultCta: '저장하고 팔로우하여 다음 인사이트도 받아보세요.',
        audience: '디지털 마케터, 창업자',
      });

    return (
      <div className="flex-1 h-screen overflow-y-auto bg-[#F8F8FB] p-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">콘텐츠 프로필</h1>
              <p className="text-sm text-slate-500 mt-1">
                AI 콘텐츠 생성 시 적용할 브랜드 핸들, 말투(톤앤매너), 타깃 오디언스를 관리합니다.
              </p>
            </div>
            <button
              type="button"
              onClick={startNew}
              className="px-4 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              프로필 추가
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profiles.map((prof) => (
              <div
                key={prof.id}
                className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-violet-700">{prof.brandHandle}</div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{prof.name}</h3>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingProfile(prof)}
                      className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50"
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(prof.id)}
                      className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md text-slate-500 hover:text-red-600"
                    >
                      삭제
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-600">문체: {prof.tone}</p>
                <p className="text-xs text-slate-500">타깃: {prof.audience}</p>
                <p className="text-xs text-slate-500">기본 CTA: {prof.defaultCta}</p>
              </div>
            ))}
          </div>

          {editingProfile && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveProfile(editingProfile);
                setEditingProfile(null);
              }}
              className="bg-white border border-violet-200 rounded-xl p-6 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">프로필 편집</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  프로필 이름
                  <input
                    type="text"
                    required
                    value={editingProfile.name}
                    onChange={(e) =>
                      setEditingProfile({ ...editingProfile, name: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  브랜드 핸들 / 로고 표기
                  <input
                    type="text"
                    required
                    value={editingProfile.brandHandle}
                    onChange={(e) =>
                      setEditingProfile({ ...editingProfile, brandHandle: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  브랜드 문체 (Tone)
                  <input
                    type="text"
                    value={editingProfile.tone}
                    onChange={(e) =>
                      setEditingProfile({ ...editingProfile, tone: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  제목 기본 글꼴
                  <select
                    value={editingProfile.titleFont}
                    onChange={(e) =>
                      setEditingProfile({ ...editingProfile, titleFont: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-normal bg-white"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-700">
                기본 CTA 문구
                <input
                  type="text"
                  value={editingProfile.defaultCta}
                  onChange={(e) =>
                    setEditingProfile({ ...editingProfile, defaultCta: e.target.value })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-normal"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-violet-600 text-white rounded-lg hover:bg-violet-700"
                >
                  프로필 저장
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // 3. 설정
  if (section === 'settings') {
    return (
      <div className="flex-1 h-screen overflow-y-auto bg-[#F8F8FB] p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">설정</h1>
            <p className="text-sm text-slate-500 mt-1">
              편집기 기본 비율, 자동 저장, 출력 품질 환경을 관리합니다.
            </p>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-5">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-slate-800">프로젝트 자동 저장</div>
                <div className="text-xs text-slate-500">
                  편집 변경 사항을 서버 저장소에 자동으로 기록합니다.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoSave}
                onChange={(e) => onUpdateSettings({ autoSave: e.target.checked })}
                className="w-4 h-4 accent-violet-600"
              />
            </label>

            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
              <label className="text-xs font-semibold text-slate-700">
                기본 카드 비율
                <select
                  value={settings.defaultAspectRatio}
                  onChange={(e) =>
                    onUpdateSettings({ defaultAspectRatio: e.target.value as AspectRatio })
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-normal"
                >
                  <option value="4:5">4:5 (1080x1350px)</option>
                  <option value="1:1">1:1 (1080x1080px)</option>
                  <option value="3:4">3:4 (1080x1440px)</option>
                  <option value="9:16">9:16 (1080x1920px)</option>
                  <option value="16:9">16:9 (1920x1080px)</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">
                기본 출력 언어
                <select
                  value={settings.defaultLanguage}
                  onChange={(e) => onUpdateSettings({ defaultLanguage: e.target.value })}
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-normal"
                >
                  <option value="한국어">한국어</option>
                  <option value="English">English</option>
                  <option value="日本語">日本語</option>
                  <option value="中文">中文</option>
                </select>
              </label>
            </div>
          </div>

          <EngineStatusStrip
            engines={engines}
            testing={testingEngines}
            onTestEngines={onTestEngines}
          />
        </div>
      </div>
    );
  }

  // 4. 도움말
  if (section === 'help') {
    return (
      <div className="flex-1 h-screen overflow-y-auto bg-[#F8F8FB] p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">도움말 및 단축키</h1>
            <p className="text-sm text-slate-500 mt-1">
              CARDNEWS AI 편집기 사용 방법과 주요 단축키를 안내합니다.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900">캔버스 편집 안내</h2>
              <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
                <li>• 텍스트 레이어를 더블클릭하면 캔버스 위에서 바로 문구를 수정할 수 있습니다.</li>
                <li>• 모서리 핸들을 드래그해 크기를 조절하고, 상단 원형 핸들로 회전할 수 있습니다.</li>
                <li>• 하단 썸네일을 드래그 앤 드롭하여 카드 순서를 즉시 변경할 수 있습니다.</li>
                <li>• 상단 우측의 &lsquo;AI 전체 수정&rsquo;으로 전체 톤/배경/글자 크기를 일괄 조정하세요.</li>
              </ul>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900">단축키 및 내보내기</h2>
              <ul className="text-xs text-slate-600 space-y-2 leading-relaxed tabular-nums">
                <li>• 실행 취소: Ctrl + Z (Mac: Cmd + Z)</li>
                <li>• 다시 실행: Ctrl + Y / Ctrl + Shift + Z</li>
                <li>• PNG 기본 해상도: 1080 × 1350 px (4:5 기준)</li>
                <li>• ZIP / PDF 일괄 내보내기 지원</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 5. 사용자 프로필
  if (section === 'user-profile') {
    return (
      <div className="flex-1 h-screen overflow-y-auto bg-[#F8F8FB] p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <h1 className="text-2xl font-bold text-slate-900">사용자 프로필</h1>
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-violet-100 text-violet-700 font-bold flex items-center justify-center text-lg">
                Q
              </div>
              <div>
                <div className="text-base font-bold text-slate-900">스튜디오 에디터</div>
                <div className="text-xs text-slate-500">qweq65563@gmail.com</div>
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400">저장된 프로젝트</span>
                <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
                  {projects.length}개
                </div>
              </div>
              <div>
                <span className="text-slate-400">서버 AI 연결 상태</span>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {hasGeminiKey || engines?.groq.configured || engines?.cloudflare.configured
                    ? '멀티모델 구성됨 (서버 환경변수)'
                    : 'API 키 미설정'}
                </div>
              </div>
            </div>
          </div>

          <EngineStatusStrip
            engines={engines}
            testing={testingEngines}
            onTestEngines={onTestEngines}
          />
        </div>
      </div>
    );
  }

  // 6. 준비 중 / 외부 연동 필요 섹션들 (명확하게 준비 중으로 표시)
  const comingSoonInfo: Record<
    string,
    { title: string; desc: string; note: string; ctaLabel?: string; ctaNav?: NavSection }
  > = {
    automation: {
      title: '콘텐츠 자동화',
      desc: 'RSS·뉴스 키워드 모니터링 후 정기 스케줄로 카드뉴스 초안을 자동 생성하는 워크플로우입니다.',
      note: '정기 크론 스케줄러 및 외부 웹훅 트리거 연동은 현재 준비 중입니다. 지금 바로 AI 콘텐츠 제작에서 URL·주제 기반 자동 생성을 사용하실 수 있습니다.',
      ctaLabel: 'AI로 콘텐츠 제작하기',
      ctaNav: 'ai-create',
    },
    'sns-publish': {
      title: '게시물 발행',
      desc: '완성된 카드뉴스 이미지와 AI 캡션을 인스타그램, 스레드, 링크드인에 바로 게시합니다.',
      note: 'SNS 플랫폼 직접 자동 발행 API 연동은 준비 중입니다. 게시물 관리에서 PNG ZIP 또는 PDF를 다운로드하여 업로드해 주세요.',
      ctaLabel: '게시물 관리로 이동',
      ctaNav: 'posts-manage',
    },
    'sns-accounts': {
      title: 'SNS 계정 연동',
      desc: 'Instagram Business, Threads, LinkedIn, X 계정을 연결해 예약 발행을 관리합니다.',
      note: '외부 SNS OAuth 계정 연동 기능은 현재 준비 중입니다.',
    },
    'api-mcp': {
      title: 'API 및 MCP 연동',
      desc: 'Gemini API, Groq API, Cloudflare Workers AI(FLUX.1 Schnell · Llama 3.3 70B) 연결 상태 및 외부 MCP 브리지 안내입니다.',
      note: '외부 MCP 서버 브리지 및 외부 API 토큰 발급 기능은 현재 준비 중입니다. 모든 AI API 키는 서버 환경변수(Settings > Secrets)로만 안전하게 관리되며, 무료 한도 초과 시 대체 모델 전환 및 자동 유료 결제 차단이 적용됩니다.',
    },
    pricing: {
      title: '요금제',
      desc: '워크스페이스 규모와 월간 생성량에 맞는 플랜을 확인합니다.',
      note: '결제 및 구독 플랜 전환 시스템은 준비 중입니다. 현재 서버 환경변수에 연결된 무료 티어 한도 내에서 자동 유료 결제 없이 안전하게 작동합니다.',
    },
  };

  const info = comingSoonInfo[section] ?? comingSoonInfo.automation;

  return (
    <div className="flex-1 h-screen overflow-y-auto bg-[#F8F8FB] p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">{info.title}</h1>
          <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
            {section === 'api-mcp' ? 'MCP 브리지 준비 중' : '연동 준비 중'}
          </span>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">{info.desc}</p>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600 leading-relaxed">
            {info.note}
          </div>
          {info.ctaLabel && info.ctaNav && (
            <button
              type="button"
              onClick={() => onNavigate(info.ctaNav!)}
              className="px-4 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg inline-flex items-center gap-1.5"
            >
              <span>{info.ctaLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {section === 'api-mcp' && (
          <EngineStatusStrip
            engines={engines}
            testing={testingEngines}
            onTestEngines={onTestEngines}
          />
        )}
      </div>
    </div>
  );
};
