import fs from 'fs';
import path from 'path';
import type {
  CardProject,
  CardTemplate,
  ContentProfile,
  FolderItem,
  WorkspaceItem,
} from '../src/types/cardnews';

export interface DbState {
  workspaces: WorkspaceItem[];
  folders: FolderItem[];
  projects: CardProject[];
  customTemplates: CardTemplate[];
  favoriteTemplateIds: string[];
  profiles: ContentProfile[];
  settings: {
    autoSave: boolean;
    defaultAspectRatio: '4:5' | '1:1' | '9:16' | '16:9' | '3:4';
    defaultLanguage: string;
    exportQuality: 'standard' | 'high';
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'cardnews-db.json');

const DEFAULT_DB: DbState = {
  workspaces: [
    { id: 'ws-main', name: '브랜드 에디토리얼 스튜디오', role: 'Owner' },
    { id: 'ws-marketing', name: '그로스 마케팅 팀', role: 'Editor' },
  ],
  folders: [
    { id: 'fld-all', workspaceId: 'ws-main', name: '전체 프로젝트' },
    { id: 'fld-insta', workspaceId: 'ws-main', name: '인스타그램 연재' },
    { id: 'fld-trends', workspaceId: 'ws-main', name: '주간 트렌드 브리핑' },
    { id: 'fld-mkt-1', workspaceId: 'ws-marketing', name: '캠페인 런칭' },
  ],
  projects: [],
  customTemplates: [],
  favoriteTemplateIds: ['tpl-minimal-atelier', 'tpl-it-bento', 'tpl-magazine-vogue'],
  profiles: [
    {
      id: 'prof-editorial',
      name: '미니멀 에디토리얼 브랜드',
      brandHandle: '@cardnews.studio',
      tone: '차분하고 신뢰감 있는 전문가 어조',
      primaryColor: '#18181B',
      accentColor: '#7C3AED',
      titleFont: '"Noto Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
      defaultCta: '저장해 두고 필요할 때 다시 꺼내보세요.',
      audience: '2030 직장인, 마케터, 브랜드 기획자',
    },
    {
      id: 'prof-tech',
      name: 'IT · 프로덕트 인사이트',
      brandHandle: '@tech.briefing',
      tone: '명확하고 구조화된 테크 리포트 문체',
      primaryColor: '#0F172A',
      accentColor: '#2563EB',
      titleFont: '"IBM Plex Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
      defaultCta: '더 많은 AI 워크플로우는 프로필 링크에서 확인하세요.',
      audience: '개발자, PM, 스타트업 파운더',
    },
  ],
  settings: {
    autoSave: true,
    defaultAspectRatio: '4:5',
    defaultLanguage: '한국어',
    exportQuality: 'high',
  },
};

export function readDb(): DbState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
    return structuredClone(DEFAULT_DB);
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DbState>;
    return {
      workspaces: parsed.workspaces ?? DEFAULT_DB.workspaces,
      folders: parsed.folders ?? DEFAULT_DB.folders,
      projects: parsed.projects ?? [],
      customTemplates: parsed.customTemplates ?? [],
      favoriteTemplateIds: parsed.favoriteTemplateIds ?? DEFAULT_DB.favoriteTemplateIds,
      profiles: parsed.profiles ?? DEFAULT_DB.profiles,
      settings: { ...DEFAULT_DB.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

export function writeDb(next: DbState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}
