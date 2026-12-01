import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { ASPECT_RATIO_SIZES, AspectRatio, CardLayer, CardPage } from '../types/cardnews';

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

async function waitForImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 4000);
        }),
    ),
  );
}

function buildOffscreenCardNode(page: CardPage, aspectRatio: AspectRatio): HTMLElement {
  const { width, height } = ASPECT_RATIO_SIZES[aspectRatio];
  const root = document.createElement('div');
  root.style.position = 'relative';
  root.style.width = `${width}px`;
  root.style.height = `${height}px`;
  root.style.overflow = 'hidden';
  root.style.backgroundColor = page.background.color || '#FFFFFF';
  if (page.background.type === 'gradient' && page.background.gradient) {
    root.style.backgroundImage = page.background.gradient;
  }

  // Background image
  if (page.background.type === 'image' && page.background.imageSrc) {
    const bgImg = document.createElement('img');
    bgImg.src = page.background.imageSrc;
    bgImg.crossOrigin = 'anonymous';
    bgImg.style.position = 'absolute';
    bgImg.style.inset = '0';
    bgImg.style.width = '100%';
    bgImg.style.height = '100%';
    bgImg.style.objectFit = 'cover';
    const scale = page.background.imageScale ?? 1;
    const ox = page.background.imageX ?? 0;
    const oy = page.background.imageY ?? 0;
    bgImg.style.transform = `scale(${scale}) translate(${ox}%, ${oy}%)`;
    root.appendChild(bgImg);

    if ((page.background.overlayOpacity ?? 0) > 0) {
      const scrim = document.createElement('div');
      scrim.style.position = 'absolute';
      scrim.style.inset = '0';
      scrim.style.backgroundColor = page.background.overlayColor || '#000000';
      scrim.style.opacity = String(page.background.overlayOpacity ?? 0.45);
      root.appendChild(scrim);
    }
  }

  const sortedLayers = [...page.layers]
    .filter((l) => l.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  for (const layer of sortedLayers) {
    const el = renderLayerDom(layer);
    root.appendChild(el);
  }

  return root;
}

function renderLayerDom(layer: CardLayer): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.position = 'absolute';
  wrap.style.left = `${layer.x}px`;
  wrap.style.top = `${layer.y}px`;
  wrap.style.width = `${layer.width}px`;
  wrap.style.height = `${layer.height}px`;
  wrap.style.opacity = String(layer.opacity);
  wrap.style.transform = layer.rotation ? `rotate(${layer.rotation}deg)` : 'none';
  wrap.style.transformOrigin = 'center center';
  wrap.style.boxSizing = 'border-box';

  if (layer.type === 'shape') {
    wrap.style.backgroundColor = layer.fill || 'transparent';
    wrap.style.borderRadius =
      layer.shapeKind === 'circle'
        ? '9999px'
        : layer.shapeKind === 'pill'
          ? '9999px'
          : `${layer.borderRadius}px`;
    if (layer.stroke && (layer.strokeWidth ?? 0) > 0) {
      wrap.style.border = `${layer.strokeWidth}px solid ${layer.stroke}`;
    }
  } else if (layer.type === 'image') {
    wrap.style.overflow = 'hidden';
    wrap.style.borderRadius = `${layer.borderRadius}px`;
    const img = document.createElement('img');
    img.src = layer.src;
    img.crossOrigin = 'anonymous';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = layer.objectFit || 'cover';
    img.style.transform = `scale(${layer.cropScale || 1}) translate(${layer.cropX || 0}%, ${layer.cropY || 0}%)`;
    wrap.appendChild(img);

    if ((layer.overlayOpacity ?? 0) > 0) {
      const overlay = document.createElement('div');
      overlay.style.position = 'absolute';
      overlay.style.inset = '0';
      overlay.style.backgroundColor = layer.overlayColor || '#000000';
      overlay.style.opacity = String(layer.overlayOpacity);
      wrap.appendChild(overlay);
    }
  } else if (layer.type === 'logo') {
    wrap.style.display = 'flex';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '10px';
    if (layer.logoSrc) {
      const img = document.createElement('img');
      img.src = layer.logoSrc;
      img.crossOrigin = 'anonymous';
      img.style.height = '100%';
      img.style.width = 'auto';
      img.style.objectFit = 'contain';
      wrap.appendChild(img);
    }
    const span = document.createElement('span');
    span.textContent = layer.brandText;
    span.style.color = layer.color;
    span.style.fontFamily = layer.fontFamily;
    span.style.fontSize = `${layer.fontSize}px`;
    span.style.fontWeight = String(layer.fontWeight);
    span.style.letterSpacing = '0.04em';
    wrap.appendChild(span);
  } else if (layer.type === 'text') {
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.justifyContent =
      layer.verticalAlign === 'middle'
        ? 'center'
        : layer.verticalAlign === 'bottom'
          ? 'flex-end'
          : 'flex-start';
    if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
      wrap.style.backgroundColor = layer.backgroundColor;
      wrap.style.borderRadius = `${layer.borderRadius ?? 0}px`;
      wrap.style.padding = `${layer.padding ?? 0}px`;
    }
    const txt = document.createElement('div');
    txt.textContent = layer.text;
    txt.style.width = '100%';
    txt.style.color = layer.color;
    txt.style.fontFamily = layer.fontFamily;
    txt.style.fontSize = `${layer.fontSize}px`;
    txt.style.fontWeight = String(layer.fontWeight);
    txt.style.lineHeight = String(layer.lineHeight);
    txt.style.letterSpacing = `${layer.letterSpacing}px`;
    txt.style.textAlign = layer.textAlign;
    txt.style.whiteSpace = 'pre-wrap';
    txt.style.wordBreak = 'keep-all';
    txt.style.overflowWrap = 'break-word';
    wrap.appendChild(txt);
  }

  return wrap;
}

export async function renderPageToPngDataUrl(
  page: CardPage,
  aspectRatio: AspectRatio,
): Promise<string> {
  const { width, height } = ASPECT_RATIO_SIZES[aspectRatio];

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${width}px`;
  host.style.height = `${height}px`;
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';

  const cardNode = buildOffscreenCardNode(page, aspectRatio);
  host.appendChild(cardNode);
  document.body.appendChild(host);

  try {
    await waitForImages(cardNode);
    try {
      const dataUrl = await toPng(cardNode, {
        width,
        height,
        pixelRatio: 1,
        cacheBust: true,
      });
      return dataUrl;
    } catch {
      const dataUrl = await toPng(cardNode, {
        width,
        height,
        pixelRatio: 1,
        cacheBust: true,
        skipFonts: true,
      });
      return dataUrl;
    }
  } finally {
    document.body.removeChild(host);
  }
}

function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'cardnews';
}

export async function downloadSinglePagePng(
  page: CardPage,
  index: number,
  projectTitle: string,
  aspectRatio: AspectRatio,
): Promise<void> {
  const dataUrl = await renderPageToPngDataUrl(page, aspectRatio);
  const safeName = sanitizeFileName(projectTitle);
  triggerDownload(dataUrl, `${safeName}_card_${String(index + 1).padStart(2, '0')}.png`);
}

export async function downloadAllPagesZip(
  pages: CardPage[],
  projectTitle: string,
  aspectRatio: AspectRatio,
): Promise<void> {
  const zip = new JSZip();
  const safeName = sanitizeFileName(projectTitle);

  for (let i = 0; i < pages.length; i++) {
    const dataUrl = await renderPageToPngDataUrl(pages[i], aspectRatio);
    const base64 = dataUrl.split(',')[1];
    zip.file(`${safeName}_${String(i + 1).padStart(2, '0')}.png`, base64, { base64: true });
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const blobUrl = URL.createObjectURL(blob);
  triggerDownload(blobUrl, `${safeName}_cards_${pages.length}p.zip`);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
}

export async function downloadAllPagesPdf(
  pages: CardPage[],
  projectTitle: string,
  aspectRatio: AspectRatio,
): Promise<void> {
  const { width, height } = ASPECT_RATIO_SIZES[aspectRatio];
  const orientation = width > height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling'],
  });

  for (let i = 0; i < pages.length; i++) {
    if (i > 0) {
      pdf.addPage([width, height], orientation);
    }
    const dataUrl = await renderPageToPngDataUrl(pages[i], aspectRatio);
    pdf.addImage(dataUrl, 'PNG', 0, 0, width, height);
  }

  const safeName = sanitizeFileName(projectTitle);
  pdf.save(`${safeName}_${pages.length}p.pdf`);
}
