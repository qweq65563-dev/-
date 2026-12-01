import { CardPage, TextLayer } from '../types/cardnews';

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0.5;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const toLinear = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Picks an overlay scrim that preserves readability for existing Korean text layers
 * when applying a generated FLUX image to the card background.
 */
export function pickContrastSafeBgOverlay(page: CardPage): {
  overlayColor: string;
  overlayOpacity: number;
} {
  const primaryTexts = page.layers.filter(
    (l): l is TextLayer => l.type === 'text' && l.visible && l.role !== 'pageNumber' && l.role !== 'cta',
  );
  if (primaryTexts.length === 0) {
    return { overlayColor: '#090D16', overlayOpacity: 0.48 };
  }
  const avgLum =
    primaryTexts.reduce((sum, l) => sum + hexLuminance(l.color), 0) / primaryTexts.length;

  // Dark text -> use bright frosted scrim; light text -> use deep editorial scrim
  if (avgLum < 0.42) {
    return { overlayColor: '#FFFFFF', overlayOpacity: 0.76 };
  }
  return { overlayColor: '#090D16', overlayOpacity: 0.56 };
}

/**
 * Builds a clean visual prompt tailored to a specific card page's topic, role, and design aesthetic.
 * Explicitly avoids text rendering inside the image so Korean typography stays crisp in DOM/SVG layers.
 */
export function buildPageImagePrompt(page: CardPage, projectTitle?: string): string {
  const textLayers = page.layers.filter((l): l is TextLayer => l.type === 'text');
  const titleText =
    textLayers.find((l) => l.role === 'title')?.text || page.title || projectTitle || '';
  const kickerText =
    textLayers.find((l) => l.role === 'kicker')?.text || page.keyPoint || '';
  const bodyText =
    textLayers.find((l) => l.role === 'body')?.text?.slice(0, 80) || '';

  const roleStyle: Record<CardPage['role'], string> = {
    hook: 'striking magazine editorial hero photography with natural negative space and dramatic depth of field',
    body: 'clean minimalist studio still life or atmospheric editorial scene with soft architectural lighting',
    data: 'abstract geometric light forms, sleek glass and matte paper textures, modern minimalist backdrop',
    quote: 'serene atmospheric interior photography with warm sunlight shadows and calm aesthetic',
    summary: 'organized clean flat-lay desk aesthetic or soft tonal gradient background texture',
    cta: 'warm inviting minimal editorial backdrop with soft diffused glow and ample clean breathing room',
  };

  const subjectParts = [titleText, kickerText, bodyText]
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 2);

  const subjectSummary = subjectParts.length
    ? `Visual theme inspired by: ${subjectParts.join(' - ')}`
    : `Visual theme for editorial card slide ${page.index + 1}`;

  const designHint = page.designDirection
    ? `Style direction: ${page.designDirection}`
    : roleStyle[page.role] || roleStyle.body;

  const toneHint = page.background.color
    ? `harmonizing subtly with palette tone ${page.background.color}`
    : 'refined Korean editorial SaaS aesthetic';

  return `${subjectSummary}. ${designHint}, ${toneHint}, high resolution photography or clean illustration background, empty negative space for typography, no text, no letters, no words`;
}
