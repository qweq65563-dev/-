import {
  ASPECT_RATIO_SIZES,
  AiSlideDesignSpec,
  AspectRatio,
  CardLayer,
  CardPage,
  CardTemplate,
  ImageLayer,
  LayoutStyle,
  LogoLayer,
  ShapeLayer,
  TextLayer,
} from '../types/cardnews';

type LayerDraft =
  | Omit<TextLayer, 'zIndex'>
  | Omit<ImageLayer, 'zIndex'>
  | Omit<ShapeLayer, 'zIndex'>
  | Omit<LogoLayer, 'zIndex'>;

export const TEMPLATE_IMAGES = {
  architecture: '/src/assets/images/tpl_minimal_architecture_1796040289989.jpg',
  workspace: '/src/assets/images/tpl_tech_workspace_1796040291579.jpg',
  magazine: '/src/assets/images/tpl_magazine_fashion_1796040290598.jpg',
  travel: '/src/assets/images/tpl_travel_coast_1796040290895.jpg',
  food: '/src/assets/images/tpl_food_artisan_1796040292250.jpg',
};

export const FONT_OPTIONS = [
  { label: '노토 산스 KR (깔끔한 고딕)', value: '"Noto Sans KR", sans-serif' },
  { label: 'IBM Plex Sans KR (모던 테크)', value: '"IBM Plex Sans KR", sans-serif' },
  { label: '노토 세리프 KR (명조 에디토리얼)', value: '"Noto Serif KR", serif' },
  { label: '고운 바탕 (감성 세리프)', value: '"Gowun Batang", serif' },
  { label: '블랙 한 산스 (임팩트 헤드라인)', value: '"Black Han Sans", sans-serif' },
  { label: 'Plus Jakarta Sans (글로벌 산스)', value: '"Plus Jakarta Sans", "Noto Sans KR", sans-serif' },
  { label: 'JetBrains Mono (데이터/코드)', value: '"JetBrains Mono", monospace' },
];

export const BUILTIN_TEMPLATES: CardTemplate[] = [
  // 1. 미니멀 (2)
  {
    id: 'tpl-minimal-atelier',
    name: '아틀리에 화이트 에디토리얼',
    category: '미니멀',
    description: '여백과 정교한 헤어라인 구분선이 돋보이는 미니멀 카드뉴스',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'editorial_minimal',
    palette: {
      bg: '#FAF9F6',
      surface: '#FFFFFF',
      text: '#18181B',
      muted: '#71717A',
      accent: '#7C3AED',
    },
    typography: {
      titleFont: '"Noto Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.architecture,
  },
  {
    id: 'tpl-minimal-monochrome',
    name: '모노크롬 스튜디오 라인',
    category: '미니멀',
    description: '단색 대비와 번호 인덱스가 명확한 정돈된 카드 레이아웃',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'monochrome_line',
    palette: {
      bg: '#FFFFFF',
      surface: '#F4F4F5',
      text: '#09090B',
      muted: '#52525B',
      accent: '#18181B',
    },
    typography: {
      titleFont: '"IBM Plex Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  // 2. 프리미엄 (2)
  {
    id: 'tpl-premium-obsidian',
    name: '옵시디언 럭셔리 다크',
    category: '프리미엄',
    description: '깊은 다크 슬레이트와 샴페인 골드 포인트의 하이엔드 디자인',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'obsidian_gold',
    palette: {
      bg: '#0F1115',
      surface: '#181B22',
      text: '#F9FAFB',
      muted: '#9CA3AF',
      accent: '#D4AF37',
      gradient: 'linear-gradient(155deg, #0F1115 0%, #1C2029 100%)',
    },
    typography: {
      titleFont: '"Noto Serif KR", serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.magazine,
  },
  {
    id: 'tpl-premium-velvet',
    name: '벨벳 보라 에디션',
    category: '프리미엄',
    description: '딥 바이올렛 그라데이션과 세련된 라운드 프레임의 프리미엄 구성',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'luxury_dark',
    palette: {
      bg: '#1E1633',
      surface: '#2B2147',
      text: '#FFFFFF',
      muted: '#C4B5FD',
      accent: '#A78BFA',
      gradient: 'linear-gradient(160deg, #1E1633 0%, #312159 100%)',
    },
    typography: {
      titleFont: '"Plus Jakarta Sans", "Noto Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  // 3. 뉴스 (2)
  {
    id: 'tpl-news-briefing',
    name: '데일리 헤드라인 브리핑',
    category: '뉴스',
    description: '강렬한 크림슨 인디케이터와 속보형 볼드 헤드라인 레이아웃',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'breaking_news',
    palette: {
      bg: '#F8FAFC',
      surface: '#FFFFFF',
      text: '#0F172A',
      muted: '#475569',
      accent: '#DC2626',
    },
    typography: {
      titleFont: '"Black Han Sans", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  {
    id: 'tpl-news-tape',
    name: '이슈 리포트 매거진',
    category: '뉴스',
    description: '상단 이슈 바가 포함된 시사/트렌드 리포트 전용 구성',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'headline_tape',
    palette: {
      bg: '#111827',
      surface: '#1F2937',
      text: '#F9FAFB',
      muted: '#D1D5DB',
      accent: '#F59E0B',
    },
    typography: {
      titleFont: '"Noto Sans KR", sans-serif',
      bodyFont: '"IBM Plex Sans KR", sans-serif',
    },
  },
  // 4. 경제 (2)
  {
    id: 'tpl-economy-ledger',
    name: '마켓 인사이트 그리드',
    category: '경제',
    description: '수치와 핵심 지표가 한눈에 들어오는 경제/재테크 카드뉴스',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'economy_grid',
    palette: {
      bg: '#F3F6FA',
      surface: '#FFFFFF',
      text: '#0B1F3A',
      muted: '#4A607A',
      accent: '#0284C7',
    },
    typography: {
      titleFont: '"IBM Plex Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  {
    id: 'tpl-economy-chart',
    name: '파이낸스 데이터 리포트',
    category: '경제',
    description: '에메랄드 포인트와 KPI 박스 중심의 자산관리 브리핑 스타일',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'chart_focus',
    palette: {
      bg: '#06281E',
      surface: '#0C3B2E',
      text: '#ECFDF5',
      muted: '#A7F3D0',
      accent: '#10B981',
      gradient: 'linear-gradient(150deg, #042118 0%, #0A382B 100%)',
    },
    typography: {
      titleFont: '"Plus Jakarta Sans", "Noto Sans KR", sans-serif',
      bodyFont: '"IBM Plex Sans KR", sans-serif',
    },
  },
  // 5. 교육 (2)
  {
    id: 'tpl-edu-academy',
    name: '스마트 렉처 노트',
    category: '교육',
    description: '개념 정리와 단계별 학습 포인트를 구조화한 교육용 템플릿',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'notebook_study',
    palette: {
      bg: '#FFFDF7',
      surface: '#FFF8E7',
      text: '#1F2937',
      muted: '#6B7280',
      accent: '#4F46E5',
    },
    typography: {
      titleFont: '"Noto Sans KR", sans-serif',
      bodyFont: '"IBM Plex Sans KR", sans-serif',
    },
  },
  {
    id: 'tpl-edu-chalkboard',
    name: '클래스룸 딥 그린',
    category: '교육',
    description: '칠판 질감의 딥 그린 배경과 높은 가독성의 강의 요약 카드',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'edu_chalkboard',
    palette: {
      bg: '#163029',
      surface: '#1F4037',
      text: '#F8FAFC',
      muted: '#CBD5E1',
      accent: '#FBBF24',
    },
    typography: {
      titleFont: '"Noto Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  // 6. IT (2)
  {
    id: 'tpl-it-bento',
    name: '테크 벤토 프로덕트',
    category: 'IT',
    description: 'SaaS/AI 트렌드를 깔끔한 모듈형 박스로 전달하는 IT 레이아웃',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'tech_bento',
    palette: {
      bg: '#F5F3FF',
      surface: '#FFFFFF',
      text: '#1E1B4B',
      muted: '#5B557E',
      accent: '#7C3AED',
    },
    typography: {
      titleFont: '"Plus Jakarta Sans", "Noto Sans KR", sans-serif',
      bodyFont: '"IBM Plex Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.workspace,
  },
  {
    id: 'tpl-it-terminal',
    name: '데브 다크 시스템',
    category: 'IT',
    description: '모노스페이스 인덱스와 다크 네이비 톤의 개발자/AI 뉴스 카드',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'terminal_dark',
    palette: {
      bg: '#0B1120',
      surface: '#131C31',
      text: '#F1F5F9',
      muted: '#94A3B8',
      accent: '#38BDF8',
    },
    typography: {
      titleFont: '"IBM Plex Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  // 7. 비즈니스 (2)
  {
    id: 'tpl-biz-executive',
    name: '이그제큐티브 컨설팅 덱',
    category: '비즈니스',
    description: '컨설팅 보고서처럼 명쾌한 구조의 B2B 비즈니스 카드뉴스',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'biz_executive',
    palette: {
      bg: '#FFFFFF',
      surface: '#F1F5F9',
      text: '#0F172A',
      muted: '#475569',
      accent: '#2563EB',
    },
    typography: {
      titleFont: '"Noto Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.workspace,
  },
  {
    id: 'tpl-biz-corporate',
    name: '네이비 스트래티지 브리프',
    category: '비즈니스',
    description: '신뢰감 있는 딥 블루와 화이트 타이포그래피의 기업 브랜딩 스타일',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'corporate_blue',
    palette: {
      bg: '#0F2547',
      surface: '#173563',
      text: '#FFFFFF',
      muted: '#BFDBFE',
      accent: '#60A5FA',
      gradient: 'linear-gradient(155deg, #0C1F3D 0%, #193A6E 100%)',
    },
    typography: {
      titleFont: '"IBM Plex Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  // 8. 자기계발 (2)
  {
    id: 'tpl-growth-warm',
    name: '웜 샌드 인사이트',
    category: '자기계발',
    description: '차분한 베이지 톤과 감성 세리프가 조화로운 습관/커리어 카드',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'growth_warm',
    palette: {
      bg: '#F7F3EC',
      surface: '#FFFFFF',
      text: '#292524',
      muted: '#78716C',
      accent: '#B45309',
    },
    typography: {
      titleFont: '"Gowun Batang", serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  {
    id: 'tpl-growth-morning',
    name: '모닝 루틴 저널',
    category: '자기계발',
    description: '부드러운 라벤더 틴트와 체크리스트 중심의 성장 기록 템플릿',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'morning_journal',
    palette: {
      bg: '#FAF8FF',
      surface: '#FFFFFF',
      text: '#1F1B2E',
      muted: '#6D6782',
      accent: '#8B5CF6',
    },
    typography: {
      titleFont: '"Noto Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  // 9. 여행 (2)
  {
    id: 'tpl-travel-poster',
    name: '코스트라인 트래블 포스터',
    category: '여행',
    description: '풍경 풀블리드 이미지 위 시네마틱 스크림이 적용된 여행 가이드',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'travel_poster',
    palette: {
      bg: '#0E2433',
      surface: '#153448',
      text: '#FFFFFF',
      muted: '#BAE6FD',
      accent: '#38BDF8',
    },
    typography: {
      titleFont: '"Noto Serif KR", serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.travel,
  },
  {
    id: 'tpl-travel-cinema',
    name: '시네마틱 트립 프레임',
    category: '여행',
    description: '여백 있는 폴라로이드 액자 프레임과 여정 타임라인 스타일',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'cinema_frame',
    palette: {
      bg: '#F4F5F7',
      surface: '#FFFFFF',
      text: '#111827',
      muted: '#6B7280',
      accent: '#0D9488',
    },
    typography: {
      titleFont: '"Plus Jakarta Sans", "Noto Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.travel,
  },
  // 10. 음식 (2)
  {
    id: 'tpl-food-artisan',
    name: '아티장 카페 & 다이닝',
    category: '음식',
    description: '따뜻한 트래버틴 톤과 메뉴판 감성의 미식 큐레이션 레이아웃',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'food_menu',
    palette: {
      bg: '#FBF7F2',
      surface: '#FFFFFF',
      text: '#2E1F14',
      muted: '#7C6250',
      accent: '#C2410C',
    },
    typography: {
      titleFont: '"Noto Serif KR", serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.food,
  },
  {
    id: 'tpl-food-bistro',
    name: '비스트로 세리프 가이드',
    category: '음식',
    description: '에스프레소 다크 배경에 맛집 포인트가 선명하게 돋보이는 디자인',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'bistro_serif',
    palette: {
      bg: '#231915',
      surface: '#33251F',
      text: '#FEF6EE',
      muted: '#D6C0B3',
      accent: '#FB923C',
    },
    typography: {
      titleFont: '"Gowun Batang", serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.food,
  },
  // 11. 매거진 (2)
  {
    id: 'tpl-magazine-vogue',
    name: '모던 아카이브 매거진',
    category: '매거진',
    description: '대담한 세리프 커버 타이틀과 에디토리얼 컬럼 배치',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'magazine_cover',
    palette: {
      bg: '#F5F2EB',
      surface: '#FFFFFF',
      text: '#1C1917',
      muted: '#57534E',
      accent: '#9F1239',
    },
    typography: {
      titleFont: '"Noto Serif KR", serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.magazine,
  },
  {
    id: 'tpl-magazine-swiss',
    name: '스위스 스플릿 에디션',
    category: '매거진',
    description: '좌우/상하 분할 그리드와 기하학적 블록의 트렌디한 잡지 스타일',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'swiss_split',
    palette: {
      bg: '#EFECE6',
      surface: '#FFFFFF',
      text: '#141414',
      muted: '#5C5C5C',
      accent: '#6D28D9',
    },
    typography: {
      titleFont: '"Plus Jakarta Sans", "Noto Sans KR", sans-serif',
      bodyFont: '"IBM Plex Sans KR", sans-serif',
    },
    previewImage: TEMPLATE_IMAGES.architecture,
  },
  // 12. 인포그래픽 (2)
  {
    id: 'tpl-info-stat',
    name: '스탯 & 팩트 인포그래픽',
    category: '인포그래픽',
    description: '대형 핵심 수치와 비교 포인트가 극대화된 정보 전달 카드',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'infographic_stat',
    palette: {
      bg: '#FFFFFF',
      surface: '#F5F3FF',
      text: '#111827',
      muted: '#4B5563',
      accent: '#7C3AED',
    },
    typography: {
      titleFont: '"IBM Plex Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
  {
    id: 'tpl-info-pastel',
    name: '소프트 파스텔 요약 카드',
    category: '인포그래픽',
    description: '부드러운 라벤더·스카이 포인트 카드 블록으로 구성된 요약형 인포그래픽',
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: '4:5',
    layoutStyle: 'pastel_card',
    palette: {
      bg: '#F6F7FB',
      surface: '#FFFFFF',
      text: '#1E293B',
      muted: '#64748B',
      accent: '#6366F1',
    },
    typography: {
      titleFont: '"Noto Sans KR", sans-serif',
      bodyFont: '"Noto Sans KR", sans-serif',
    },
  },
];

export interface SlideDraft {
  role: 'hook' | 'body' | 'data' | 'quote' | 'summary' | 'cta';
  title: string;
  subtitle?: string;
  keyPoint?: string;
  description: string;
  designDirection?: string;
  imagePrompt?: string;
  imageSrc?: string;
  design?: AiSlideDesignSpec;
  fluxImageStatus?: CardPage['fluxImageStatus'];
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function mapAiDesignToLayoutStyle(design: AiSlideDesignSpec, fallback: LayoutStyle): LayoutStyle {
  if (design.decorativeShape === 'split-block') return 'swiss_split';
  if (design.decorativeShape === 'top-bar') return 'breaking_news';
  if (design.decorativeShape === 'border-frame') return 'obsidian_gold';
  if (design.decorativeShape === 'card-surface') return 'tech_bento';
  if (design.decorativeShape === 'hairline') return 'editorial_minimal';
  if (design.imagePlacement === 'full-bg') return 'magazine_cover';
  return fallback;
}

function mapFontCategory(cat?: AiSlideDesignSpec['titleFontCategory'], fallback = '"Noto Sans KR", sans-serif'): string {
  if (cat === 'serif') return '"Noto Serif KR", serif';
  if (cat === 'impact') return '"Black Han Sans", sans-serif';
  if (cat === 'modern') return '"Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  if (cat === 'sans') return '"Noto Sans KR", sans-serif';
  return fallback;
}

/**
 * Generates geometrically distinct, aspect-ratio-adaptive CardPage objects
 * with editable individual layers tailored to each template's layoutStyle and optional AI Design JSON.
 */
export function buildPageFromTemplate(
  template: CardTemplate,
  slide: SlideDraft,
  index: number,
  totalSlides: number,
  aspectRatio: AspectRatio,
  brandName = 'CARDNEWS AI',
  useAiDesign = false,
): CardPage {
  const { width: W, height: H } = ASPECT_RATIO_SIZES[aspectRatio];
  const aiDesign = useAiDesign ? slide.design : undefined;
  const palette = aiDesign
    ? {
        bg: aiDesign.backgroundColor || template.palette.bg,
        surface: aiDesign.surfaceColor || template.palette.surface,
        text: aiDesign.textColor || template.palette.text,
        muted: aiDesign.mutedColor || template.palette.muted,
        accent: aiDesign.accentColor || template.palette.accent,
        gradient:
          aiDesign.backgroundType === 'gradient'
            ? aiDesign.backgroundGradient || template.palette.gradient
            : undefined,
      }
    : template.palette;

  const typography = aiDesign
    ? {
        titleFont: mapFontCategory(aiDesign.titleFontCategory, template.typography.titleFont),
        bodyFont: template.typography.bodyFont,
      }
    : template.typography;

  const layoutStyle = aiDesign
    ? mapAiDesignToLayoutStyle(aiDesign, template.layoutStyle)
    : template.layoutStyle;

  const pad = Math.round(W * 0.085);
  const contentW = W - pad * 2;
  const pageNumStr = `${String(index + 1).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`;
  const slideImage = slide.imageSrc || template.previewImage;

  const isDarkBg =
    layoutStyle === 'obsidian_gold' ||
    layoutStyle === 'luxury_dark' ||
    layoutStyle === 'headline_tape' ||
    layoutStyle === 'chart_focus' ||
    layoutStyle === 'edu_chalkboard' ||
    layoutStyle === 'terminal_dark' ||
    layoutStyle === 'corporate_blue' ||
    layoutStyle === 'travel_poster' ||
    layoutStyle === 'bistro_serif';

  const layers: CardLayer[] = [];
  let z = 1;

  const pushLayer = (layer: LayerDraft) => {
    layers.push({ ...layer, zIndex: z++ } as CardLayer);
  };

  // Determine layout geometry based on template layoutStyle + slide role
  const isCover = slide.role === 'hook' || index === 0;
  const isCta = slide.role === 'cta' || index === totalSlides - 1;
  const isLandscape = W > H;

  // Decorative top or side accents per layoutStyle
  if (layoutStyle === 'breaking_news' || layoutStyle === 'headline_tape') {
    pushLayer({
      id: makeId('shape'),
      type: 'shape',
      name: '헤드라인 상단 바',
      shapeKind: 'rect',
      x: 0,
      y: 0,
      width: W,
      height: Math.round(H * 0.025),
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fill: palette.accent,
      borderRadius: 0,
    });
  } else if (layoutStyle === 'swiss_split') {
    pushLayer({
      id: makeId('shape'),
      type: 'shape',
      name: '스위스 분할 블록',
      shapeKind: 'rect',
      x: 0,
      y: 0,
      width: isLandscape ? Math.round(W * 0.42) : W,
      height: isLandscape ? H : Math.round(H * 0.36),
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fill: palette.accent,
      borderRadius: 0,
    });
  } else if (layoutStyle === 'monochrome_line' || layoutStyle === 'editorial_minimal') {
    pushLayer({
      id: makeId('shape'),
      type: 'shape',
      name: '상단 헤어라인',
      shapeKind: 'line',
      x: pad,
      y: Math.round(H * 0.115),
      width: contentW,
      height: 2,
      rotation: 0,
      opacity: 0.35,
      locked: false,
      visible: true,
      fill: palette.muted,
      borderRadius: 0,
    });
  } else if (layoutStyle === 'obsidian_gold' || layoutStyle === 'luxury_dark') {
    pushLayer({
      id: makeId('shape'),
      type: 'shape',
      name: '에디토리얼 보더 프레임',
      shapeKind: 'rect',
      x: Math.round(W * 0.045),
      y: Math.round(H * 0.045),
      width: Math.round(W * 0.91),
      height: Math.round(H * 0.91),
      rotation: 0,
      opacity: 0.35,
      locked: false,
      visible: true,
      fill: 'transparent',
      stroke: palette.accent,
      strokeWidth: 2,
      borderRadius: 18,
    });
  } else if (layoutStyle === 'tech_bento' || layoutStyle === 'pastel_card' || layoutStyle === 'biz_executive') {
    pushLayer({
      id: makeId('shape'),
      type: 'shape',
      name: '콘텐츠 카드 서피스',
      shapeKind: 'rect',
      x: pad - 16,
      y: Math.round(H * 0.14),
      width: contentW + 32,
      height: Math.round(H * 0.72),
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fill: palette.surface,
      stroke: isDarkBg ? 'rgba(255,255,255,0.12)' : '#E5E7EB',
      strokeWidth: 2,
      borderRadius: 28,
    });
  } else if (layoutStyle === 'infographic_stat' || layoutStyle === 'economy_grid' || layoutStyle === 'chart_focus') {
    pushLayer({
      id: makeId('shape'),
      type: 'shape',
      name: '데이터 하이라이트 패널',
      shapeKind: 'rect',
      x: pad,
      y: isCover ? Math.round(H * 0.56) : Math.round(H * 0.45),
      width: contentW,
      height: Math.round(H * 0.28),
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fill: palette.surface,
      stroke: palette.accent,
      strokeWidth: 2,
      borderRadius: 24,
    });
  }

  // Top Header: Brand / Category Kicker + Page Indicator
  pushLayer({
    id: makeId('logo'),
    type: 'logo',
    name: '브랜드 로고',
    brandText: brandName,
    x: pad,
    y: Math.round(H * 0.062),
    width: Math.round(contentW * 0.65),
    height: 44,
    rotation: 0,
    opacity: 0.9,
    locked: false,
    visible: true,
    color: layoutStyle === 'swiss_split' && !isLandscape ? '#FFFFFF' : palette.accent,
    fontSize: 26,
    fontWeight: 700,
    fontFamily: typography.bodyFont,
  });

  pushLayer({
    id: makeId('txt'),
    type: 'text',
    name: '페이지 번호',
    role: 'pageNumber',
    text: pageNumStr,
    x: W - pad - 160,
    y: Math.round(H * 0.064),
    width: 160,
    height: 40,
    rotation: 0,
    opacity: 0.85,
    locked: false,
    visible: true,
    fontFamily: '"JetBrains Mono", monospace',
    fontSize: 24,
    fontWeight: 600,
    color: layoutStyle === 'swiss_split' && !isLandscape ? '#FFFFFF' : palette.muted,
    lineHeight: 1.2,
    letterSpacing: 1,
    textAlign: 'right',
  });

  // Background full-bleed check upfront so layer text colors stay legible
  const useFullBleedPhoto =
    (aiDesign?.imagePlacement === 'full-bg' && Boolean(slideImage)) ||
    (isCover && !aiDesign && Boolean(slideImage) && (layoutStyle === 'travel_poster' || layoutStyle === 'magazine_cover'));

  // Cover Page Composition
  if (isCover) {
    const wantsCoverImageLayer = aiDesign
      ? aiDesign.hasPhotoVisual && aiDesign.imagePlacement !== 'full-bg' && aiDesign.imagePlacement !== 'none'
      : layoutStyle === 'food_menu' || layoutStyle === 'cinema_frame' || layoutStyle === 'editorial_minimal';

    const useRightSplitCover = Boolean(slideImage) && wantsCoverImageLayer && isLandscape;

    if (slideImage && wantsCoverImageLayer) {
      pushLayer({
        id: makeId('img'),
        type: 'image',
        name: '메인 비주얼 이미지',
        src: slideImage,
        x: useRightSplitCover ? Math.round(W * 0.54) : pad,
        y: useRightSplitCover ? Math.round(H * 0.16) : Math.round(H * 0.50),
        width: useRightSplitCover ? Math.round(W * 0.38) : contentW,
        height: useRightSplitCover ? Math.round(H * 0.72) : Math.round(H * 0.37),
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        objectFit: 'cover',
        cropScale: 1,
        cropX: 0,
        cropY: 0,
        borderRadius: layoutStyle === 'cinema_frame' ? 8 : 24,
        overlayColor: '#000000',
        overlayOpacity: 0,
      });
    }

    const coverTitleY = useFullBleedPhoto
      ? Math.round(H * 0.50)
      : Math.round(H * 0.16);
    const coverTitleW = useRightSplitCover
      ? Math.round(contentW * 0.48)
      : contentW;

    if (slide.keyPoint) {
      pushLayer({
        id: makeId('txt'),
        type: 'text',
        name: '후킹 키커',
        role: 'kicker',
        text: slide.keyPoint,
        x: pad,
        y: coverTitleY - 56,
        width: coverTitleW,
        height: 44,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontFamily: typography.bodyFont,
        fontSize: 28,
        fontWeight: 700,
        color: layoutStyle === 'swiss_split' ? '#FFFFFF' : palette.accent,
        lineHeight: 1.3,
        letterSpacing: 0.5,
        textAlign: 'left',
      });
    }

    pushLayer({
      id: makeId('txt'),
      type: 'text',
      name: '메인 타이틀',
      role: 'title',
      text: slide.title,
      x: pad,
      y: coverTitleY,
      width: coverTitleW,
      height: Math.round(H * 0.22),
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontFamily: typography.titleFont,
      fontSize: isLandscape ? 62 : 70,
      fontWeight: 800,
      color: useFullBleedPhoto || (layoutStyle === 'swiss_split' && !isLandscape) ? '#FFFFFF' : palette.text,
      lineHeight: 1.24,
      letterSpacing: -1.5,
      textAlign: 'left',
    });

    pushLayer({
      id: makeId('txt'),
      type: 'text',
      name: '서브 설명',
      role: 'body',
      text: slide.description,
      x: pad,
      y: useFullBleedPhoto
        ? Math.round(H * 0.76)
        : layoutStyle === 'swiss_split' && !isLandscape
          ? Math.round(H * 0.46)
          : isLandscape
            ? Math.round(H * 0.54)
            : Math.round(H * 0.35),
      width: coverTitleW,
      height: Math.round(H * 0.13),
      rotation: 0,
      opacity: 0.92,
      locked: false,
      visible: true,
      fontFamily: typography.bodyFont,
      fontSize: 32,
      fontWeight: 500,
      color: useFullBleedPhoto ? '#F1F5F9' : palette.muted,
      lineHeight: 1.55,
      letterSpacing: -0.3,
      textAlign: 'left',
    });
  } else if (isCta) {
    // Closing CTA Slide
    pushLayer({
      id: makeId('txt'),
      type: 'text',
      name: '요약 라벨',
      role: 'kicker',
      text: slide.keyPoint || 'ACTION SUMMARY',
      x: pad,
      y: Math.round(H * 0.24),
      width: contentW,
      height: 46,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontFamily: typography.bodyFont,
      fontSize: 28,
      fontWeight: 700,
      color: layoutStyle === 'swiss_split' ? '#FFFFFF' : palette.accent,
      lineHeight: 1.3,
      letterSpacing: 1,
      textAlign: 'center',
    });

    pushLayer({
      id: makeId('txt'),
      type: 'text',
      name: '마무리 타이틀',
      role: 'title',
      text: slide.title,
      x: pad,
      y: Math.round(H * 0.31),
      width: contentW,
      height: Math.round(H * 0.2),
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontFamily: typography.titleFont,
      fontSize: 60,
      fontWeight: 800,
      color: palette.text,
      lineHeight: 1.28,
      letterSpacing: -1,
      textAlign: 'center',
    });

    pushLayer({
      id: makeId('txt'),
      type: 'text',
      name: '마무리 설명',
      role: 'body',
      text: slide.description,
      x: pad,
      y: Math.round(H * 0.51),
      width: contentW,
      height: Math.round(H * 0.16),
      rotation: 0,
      opacity: 0.9,
      locked: false,
      visible: true,
      fontFamily: typography.bodyFont,
      fontSize: 32,
      fontWeight: 400,
      color: palette.muted,
      lineHeight: 1.6,
      letterSpacing: 0,
      textAlign: 'center',
    });

    pushLayer({
      id: makeId('txt'),
      type: 'text',
      name: 'CTA 버튼',
      role: 'cta',
      text: '저장하고 팔로우하기  →',
      x: Math.round((W - 520) / 2),
      y: Math.round(H * 0.72),
      width: 520,
      height: 92,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontFamily: typography.bodyFont,
      fontSize: 30,
      fontWeight: 700,
      color: '#FFFFFF',
      lineHeight: 1.2,
      letterSpacing: 0,
      textAlign: 'center',
      verticalAlign: 'middle',
      backgroundColor: palette.accent,
      borderRadius: 16,
      padding: 20,
    });
  } else {
    // Inner Body / Data / Quote / Summary Slide
    const hasVisualBox =
      Boolean(slideImage) &&
      (aiDesign
        ? aiDesign.hasPhotoVisual && aiDesign.imagePlacement !== 'full-bg' && aiDesign.imagePlacement !== 'none'
        : index % 2 === 1 || slide.role === 'data');

    const innerTextW = hasVisualBox && isLandscape ? Math.round(contentW * 0.48) : contentW;

    pushLayer({
      id: makeId('txt'),
      type: 'text',
      name: '핵심 키워드',
      role: 'kicker',
      text: slide.keyPoint || `POINT ${String(index).padStart(2, '0')}`,
      x: pad,
      y: Math.round(H * 0.17),
      width: innerTextW,
      height: 46,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontFamily: typography.bodyFont,
      fontSize: 28,
      fontWeight: 700,
      color: layoutStyle === 'swiss_split' && !isLandscape ? '#FFFFFF' : palette.accent,
      lineHeight: 1.3,
      letterSpacing: 0.5,
      textAlign: 'left',
    });

    pushLayer({
      id: makeId('txt'),
      type: 'text',
      name: '페이지 제목',
      role: 'title',
      text: slide.title,
      x: pad,
      y: Math.round(H * 0.22),
      width: innerTextW,
      height: Math.round(H * 0.16),
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontFamily: typography.titleFont,
      fontSize: isLandscape ? 48 : 54,
      fontWeight: 800,
      color: useFullBleedPhoto ? '#FFFFFF' : layoutStyle === 'swiss_split' && !isLandscape ? '#FFFFFF' : palette.text,
      lineHeight: 1.28,
      letterSpacing: -1,
      textAlign: 'left',
    });

    if (hasVisualBox && slideImage) {
      pushLayer({
        id: makeId('img'),
        type: 'image',
        name: '보조 이미지',
        src: slideImage,
        x: isLandscape ? Math.round(W * 0.55) : pad,
        y: isLandscape ? Math.round(H * 0.18) : Math.round(H * 0.40),
        width: isLandscape ? Math.round(W * 0.37) : contentW,
        height: isLandscape ? Math.round(H * 0.68) : Math.round(H * 0.25),
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        objectFit: 'cover',
        cropScale: 1,
        cropX: 0,
        cropY: 0,
        borderRadius: 20,
        overlayColor: '#000000',
        overlayOpacity: 0.04,
      });

      pushLayer({
        id: makeId('txt'),
        type: 'text',
        name: '본문 설명',
        role: 'body',
        text: slide.description,
        x: pad,
        y: isLandscape ? Math.round(H * 0.44) : Math.round(H * 0.68),
        width: innerTextW,
        height: isLandscape ? Math.round(H * 0.36) : Math.round(H * 0.22),
        rotation: 0,
        opacity: 0.95,
        locked: false,
        visible: true,
        fontFamily: typography.bodyFont,
        fontSize: isLandscape ? 30 : 32,
        fontWeight: 400,
        color: useFullBleedPhoto ? '#F1F5F9' : palette.text,
        lineHeight: 1.65,
        letterSpacing: -0.2,
        textAlign: 'left',
      });
    } else {
      pushLayer({
        id: makeId('txt'),
        type: 'text',
        name: '본문 설명',
        role: 'body',
        text: slide.description,
        x: pad,
        y: layoutStyle === 'infographic_stat' || layoutStyle === 'economy_grid' || layoutStyle === 'chart_focus'
          ? Math.round(H * 0.48)
          : Math.round(H * 0.43),
        width: contentW,
        height: Math.round(H * 0.34),
        rotation: 0,
        opacity: 0.95,
        locked: false,
        visible: true,
        fontFamily: typography.bodyFont,
        fontSize: 35,
        fontWeight: 500,
        color: useFullBleedPhoto ? '#F1F5F9' : palette.text,
        lineHeight: 1.65,
        letterSpacing: -0.2,
        textAlign: 'left',
      });
    }
  }

  return {
    id: makeId('page'),
    index,
    role: slide.role,
    title: slide.title,
    subtitle: slide.subtitle,
    keyPoint: slide.keyPoint,
    designDirection: slide.designDirection,
    imagePrompt: slide.imagePrompt,
    fluxImageStatus: slide.fluxImageStatus ?? 'idle',
    background: useFullBleedPhoto
      ? {
          type: 'image',
          color: palette.bg,
          imageSrc: slideImage,
          overlayColor: '#090D16',
          overlayOpacity: aiDesign?.overlayOpacity ?? 0.52,
          imageScale: 1,
          imageX: 0,
          imageY: 0,
        }
      : palette.gradient
        ? {
            type: 'gradient',
            color: palette.bg,
            gradient: palette.gradient,
          }
        : {
            type: 'solid',
            color: palette.bg,
          },
    layers,
  };
}

export function createSamplePagesForTemplate(
  template: CardTemplate,
  aspectRatio: AspectRatio,
  customTopic?: string,
): CardPage[] {
  const topic = customTopic || `${template.category} 인사이트 가이드`;
  const slides: SlideDraft[] = [
    {
      role: 'hook',
      keyPoint: template.category.toUpperCase(),
      title: `${topic},\n핵심만 6장으로 정리했습니다`,
      description: '실무에서 바로 적용할 수 있는 구조와 핵심 포인트를 확인해 보세요.',
      imageSrc: template.previewImage,
    },
    {
      role: 'body',
      keyPoint: '01. 문제 정의',
      title: '왜 지금 이 주제에 주목해야 할까요?',
      description:
        '시장 변화와 사용자 기대 수준이 빠르게 높아지면서, 단편적인 정보보다 구조화된 인사이트의 가치가 커지고 있습니다.',
      imageSrc: template.previewImage,
    },
    {
      role: 'data',
      keyPoint: '02. 핵심 데이터',
      title: '성과를 만드는 상위 10%의 공통 기준',
      description:
        '첫 화면의 3초 후킹 문장과 일관된 시각적 위계를 적용한 콘텐츠는 평균 저장률이 2.4배 높게 나타납니다.',
    },
    {
      role: 'body',
      keyPoint: '03. 실전 전략',
      title: '복잡한 내용을 한 문장으로 압축하기',
      description:
        '한 카드에는 하나의 메시지만 담으세요. 제목은 15자 이내, 본문은 2~3줄로 제한할 때 완독률이 극대화됩니다.',
      imageSrc: template.previewImage,
    },
    {
      role: 'summary',
      keyPoint: '04. 체크리스트',
      title: '발행 전 반드시 점검할 3가지 원칙',
      description:
        '① 첫 장 후킹 질문 배치\n② 본문 대비 충분한 여백 확보\n③ 마지막 장 명확한 저장·공유 유도',
    },
    {
      role: 'cta',
      keyPoint: 'SAVE & SHARE',
      title: '도움이 되셨다면\n저장하고 팀원에게 공유하세요',
      description: `${template.name} 템플릿으로 제작된 카드뉴스입니다. 모든 텍스트와 이미지를 자유롭게 편집할 수 있습니다.`,
    },
  ];

  return slides.map((s, idx) =>
    buildPageFromTemplate(template, s, idx, slides.length, aspectRatio, 'CARDNEWS AI'),
  );
}
