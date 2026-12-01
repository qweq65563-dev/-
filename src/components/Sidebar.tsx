import React, { useState } from 'react';
import {
  Bot,
  ChevronDown,
  CreditCard,
  FileCode2,
  Folder,
  FolderPlus,
  HelpCircle,
  LayoutTemplate,
  Link2,
  PenTool,
  Send,
  Settings,
  Share2,
  Sparkles,
  User,
  UserCheck,
  Layers,
} from 'lucide-react';
import { FolderItem, NavSection, WorkspaceItem } from '../types/cardnews';

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  workspaces: WorkspaceItem[];
  activeWorkspaceId: string;
  onChangeWorkspace: (id: string) => void;
  folders: FolderItem[];
  activeFolderId: string;
  onChangeFolder: (id: string) => void;
  onCreateFolder: (name: string) => Promise<void>;
  hasActiveProject: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  workspaces,
  activeWorkspaceId,
  onChangeWorkspace,
  folders,
  activeFolderId,
  onChangeFolder,
  onCreateFolder,
  hasActiveProject,
}) => {
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const workspaceFolders = folders.filter((f) => f.workspaceId === activeWorkspaceId);

  const handleAddFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await onCreateFolder(newFolderName.trim());
    setNewFolderName('');
    setAddingFolder(false);
  };

  const navButton = (id: NavSection, label: string, Icon: React.ElementType, disabled = false) => {
    const active = activeNav === id;
    return (
      <button
        key={id}
        type="button"
        disabled={disabled}
        onClick={() => onSelectNav(id)}
        className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap ${
          active
            ? 'bg-violet-50 text-violet-700'
            : disabled
              ? 'text-slate-300 cursor-not-allowed'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-violet-600' : 'text-slate-400'}`} />
        <span className="truncate">{label}</span>
      </button>
    );
  };

  return (
    <aside className="w-[248px] shrink-0 h-screen bg-white border-r border-slate-200/80 flex flex-col select-none">
      {/* Brand Header */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-100">
        <button
          type="button"
          onClick={() => onSelectNav(hasActiveProject ? 'editor' : 'ai-create')}
          className="flex items-center gap-2.5 text-left w-full group"
        >
          <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center text-white font-bold text-xs tracking-tight shrink-0">
            C
          </div>
          <span className="text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap">
            CARDNEWS AI
          </span>
        </button>

        {/* Workspace Selector */}
        <div className="mt-3 space-y-2">
          <div className="relative">
            <select
              aria-label="워크스페이스 선택"
              value={activeWorkspaceId}
              onChange={(e) => onChangeWorkspace(e.target.value)}
              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 pr-7 text-xs font-medium text-slate-700 focus:outline-none focus:border-violet-400"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Folder Selector */}
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Folder className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="폴더 선택"
                value={activeFolderId}
                onChange={(e) => onChangeFolder(e.target.value)}
                className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-7 pr-6 py-1.5 text-xs text-slate-600 focus:outline-none focus:border-violet-400"
              >
                {workspaceFolders.map((fld) => (
                  <option key={fld.id} value={fld.id}>
                    {fld.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <button
              type="button"
              onClick={() => setAddingFolder((v) => !v)}
              title="새 폴더 추가"
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-violet-700 hover:border-violet-300 transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {addingFolder && (
            <form onSubmit={handleAddFolder} className="flex items-center gap-1 pt-1">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="폴더 이름"
                className="flex-1 min-w-0 text-xs px-2 py-1 border border-slate-200 rounded-md focus:outline-none focus:border-violet-400"
              />
              <button
                type="submit"
                className="px-2 py-1 text-xs font-medium bg-violet-600 text-white rounded-md hover:bg-violet-700 whitespace-nowrap"
              >
                추가
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Scrollable Menu Groups */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Editor Quick Access */}
        {hasActiveProject && (
          <div>
            {navButton('editor', '카드뉴스 편집기', PenTool)}
          </div>
        )}

        {/* 콘텐츠 제작 */}
        <div>
          <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 tracking-wide">
            콘텐츠 제작
          </div>
          <div className="space-y-0.5">
            {navButton('link-to-card', '링크로 카드뉴스 만들기', Link2)}
            {navButton('ai-create', 'AI로 콘텐츠 제작', Sparkles)}
            {navButton('templates', '템플릿 갤러리', LayoutTemplate)}
            {navButton('automation', '콘텐츠 자동화', Bot)}
            {navButton('profiles', '콘텐츠 프로필', UserCheck)}
          </div>
        </div>

        {/* SNS 운영 */}
        <div>
          <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 tracking-wide">
            SNS 운영
          </div>
          <div className="space-y-0.5">
            {navButton('sns-publish', '게시물 발행', Send)}
            {navButton('sns-accounts', 'SNS 계정', Share2)}
            {navButton('posts-manage', '게시물 관리', Layers)}
          </div>
        </div>
      </div>

      {/* Bottom Utility Navigation */}
      <div className="px-3 py-3 border-t border-slate-100 space-y-0.5 bg-slate-50/40">
        {navButton('help', '도움말', HelpCircle)}
        {navButton('api-mcp', 'API 및 MCP', FileCode2)}
        {navButton('pricing', '요금제', CreditCard)}
        {navButton('user-profile', '사용자 프로필', User)}
        {navButton('settings', '설정', Settings)}
      </div>
    </aside>
  );
};
