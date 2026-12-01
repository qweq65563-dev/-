export type AspectRatio = '4:5' | '1:1' | '9:16' | '16:9' | '3:4';

export interface CanvasSize {
  width: number;
  height: number;
  label: string;
}

export const ASPECT_RATIO_SIZES: Record<AspectRatio, CanvasSize> = {
  '4:5': { width: 1080, height: 1350, label: '4:5 (인스타그램 피드)' },
  '1:1': { width: 1080, height: 1080, label: '1:1 (정방형)' },
  '9:16': { width: 1080, height: 1920, label: '9:16 (릴스 / 쇼츠)' },
  '16:9': { width: 1920, height: 1080, label: '16:9 (와이드)' },
  '3:4': { width: 1080, height: 1440, label: '3:4 (에디토리얼)' },
};

export type LayerType = 'text' | 'image' | 'shape' | 'logo';

export interface BaseLayer {
  id: string;
  type: LayerType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  zIndex: number;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  lineHeight: number;
  letterSpacing: number;
  textAlign: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  backgroundColor?: string;
  borderRadius?: number;
  padding?: number;
  role?: 'kicker' | 'title' | 'subtitle' | 'body' | 'badge' | 'cta' | 'pageNumber';
}

export interface ImageLayer extends BaseLayer {
  type: 'image';
  src: string;
  objectFit: 'cover' | 'contain';
  cropScale: number;
  cropX: number;
  cropY: number;
  borderRadius: number;
  overlayColor?: string;
  overlayOpacity?: number;
  alt?: string;
}

export interface ShapeLayer extends BaseLayer {
  type: 'shape';
  shapeKind: 'rect' | 'circle' | 'line' | 'pill';
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  borderRadius: number;
}

export interface LogoLayer extends BaseLayer {
  type: 'logo';
  brandText: string;
  logoSrc?: string;
  color: string;
  fontSize: number;
  fontWeight: number;
  fontFamily: string;
}

export type CardLayer = TextLayer | ImageLayer | ShapeLayer | LogoLayer;

export interface CardBackground {
  type: 'solid' | 'gradient' | 'image';
  color: string;
  gradient?: string;
  imageSrc?: string;
  overlayColor?: string;
  overlayOpacity?: number;
  imageScale?: number;
  imageX?: number;
  imageY?: number;
}

export interface AiSlideDesignSpec {
  themeStyle:
    | 'editorial_minimal'
    | 'dark_luxury'
    | 'magazine_cover'
    | 'bento_card'
    | 'news_bold'
    | 'warm_journal'
    | 'infographic_grid';
  backgroundType: 'solid' | 'gradient' | 'image';
  backgroundColor: string;
  backgroundGradient?: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  textAlign: 'left' | 'center';
  titleFontCategory: 'sans' | 'serif' | 'impact' | 'modern';
  hasPhotoVisual: boolean;
  imagePlacement: 'full-bg' | 'bottom-card' | 'right-split' | 'none';
  decorativeShape: 'top-bar' | 'border-frame' | 'card-surface' | 'hairline' | 'split-block' | 'none';
  overlayOpacity?: number;
}

export interface CardPage {
  id: string;
  index: number;
  role: 'hook' | 'body' | 'data' | 'quote' | 'summary' | 'cta';
  title: string;
  subtitle?: string;
  keyPoint?: string;
  designDirection?: string;
  imagePrompt?: string;
  fluxImageStatus?: 'idle' | 'generating' | 'ready' | 'error';
  fluxImageError?: string;
  background: CardBackground;
  layers: CardLayer[];
}

export interface CardCaption {
  description: string;
  hashtags: string[];
  headline: string;
  cta: string;
  tone: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface CardProject {
  id: string;
  title: string;
  workspaceId: string;
  folderId: string;
  aspectRatio: AspectRatio;
  templateId: string;
  pages: CardPage[];
  caption: CardCaption;
  sources: GroundingSource[];
  engineUsed?: string;
  createdAt: string;
  updatedAt: string;
  status: 'draft' | 'ready' | 'exported';
}

export type EngineId = 'gemini' | 'groq' | 'cloudflare' | 'cloudflareLlama';
export type EngineHealthState =
  | 'connected'
  | 'ready'
  | 'missing_key'
  | 'quota_exceeded'
  | 'billing_required'
  | 'error';

export interface EngineStatusInfo {
  id: EngineId;
  name: string;
  model: string;
  role: string;
  configured: boolean;
  status: EngineHealthState;
  message: string;
  lastCheckedAt: string | null;
}

export type TemplateCategory =
  | '미니멀'
  | '프리미엄'
  | '뉴스'
  | '경제'
  | '교육'
  | 'IT'
  | '비즈니스'
  | '자기계발'
  | '여행'
  | '음식'
  | '매거진'
  | '인포그래픽';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  '미니멀',
  '프리미엄',
  '뉴스',
  '경제',
  '교육',
  'IT',
  '비즈니스',
  '자기계발',
  '여행',
  '음식',
  '매거진',
  '인포그래픽',
];

export type LayoutStyle =
  | 'editorial_minimal'
  | 'luxury_dark'
  | 'breaking_news'
  | 'economy_grid'
  | 'edu_chalkboard'
  | 'tech_bento'
  | 'biz_executive'
  | 'growth_warm'
  | 'travel_poster'
  | 'food_menu'
  | 'magazine_cover'
  | 'infographic_stat'
  | 'swiss_split'
  | 'pastel_card'
  | 'monochrome_line'
  | 'obsidian_gold'
  | 'headline_tape'
  | 'chart_focus'
  | 'notebook_study'
  | 'terminal_dark'
  | 'corporate_blue'
  | 'morning_journal'
  | 'cinema_frame'
  | 'bistro_serif';

export interface CardTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  supportedRatios: AspectRatio[];
  defaultRatio: AspectRatio;
  layoutStyle: LayoutStyle;
  palette: {
    bg: string;
    surface: string;
    text: string;
    muted: string;
    accent: string;
    gradient?: string;
  };
  typography: {
    titleFont: string;
    bodyFont: string;
  };
  previewImage?: string;
  isCustom?: boolean;
  isFavorite?: boolean;
}

export interface WorkspaceItem {
  id: string;
  name: string;
  role: string;
}

export interface FolderItem {
  id: string;
  workspaceId: string;
  name: string;
}

export interface ContentProfile {
  id: string;
  name: string;
  brandHandle: string;
  tone: string;
  primaryColor: string;
  accentColor: string;
  titleFont: string;
  bodyFont: string;
  defaultCta: string;
  audience: string;
}

export interface AiPlanOutline {
  projectTitle: string;
  hookStrategy: string;
  targetAudience: string;
  slides: {
    index: number;
    role: 'hook' | 'body' | 'data' | 'quote' | 'summary' | 'cta';
    title: string;
    keyPoint: string;
    description: string;
    visualIdea: string;
  }[];
  sources?: GroundingSource[];
}

export type NavSection =
  | 'link-to-card'
  | 'ai-create'
  | 'templates'
  | 'editor'
  | 'automation'
  | 'profiles'
  | 'sns-publish'
  | 'sns-accounts'
  | 'posts-manage'
  | 'help'
  | 'api-mcp'
  | 'pricing'
  | 'user-profile'
  | 'settings';
