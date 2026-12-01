import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  fetchSafeArticleContent,
  formatGeminiError,
  generateCustomTemplate,
  generateOrEditCardImage,
  animateImageIntoVideo,
} from './server/gemini';
import {
  formatUnifiedAiError,
  getEnginesSnapshot,
  routeBulkEdit,
  routeGenerateCaption,
  routeGenerateCardNews,
  routeGenerateFluxImage,
  routeImproveTitles,
  routePlanOutline,
  routeSummarizeContent,
  testAllEngines,
} from './server/aiRouter';
import { readDb, writeDb } from './server/store';
import type { CardProject, CardTemplate, ContentProfile } from './src/types/cardnews';

dotenv.config();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  // Health & multi-engine status check (never returns API keys)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
      hasGroqKey: Boolean(process.env.GROQ_API_KEY?.trim()),
      hasCloudflareKey: Boolean(
        process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_API_TOKEN?.trim(),
      ),
      engines: getEnginesSnapshot(),
    });
  });

  app.get('/api/engines/status', (_req, res) => {
    res.json({ engines: getEnginesSnapshot() });
  });

  app.post('/api/engines/test', async (_req, res) => {
    try {
      const result = await testAllEngines();
      return res.json(result);
    } catch (error) {
      const formatted = formatUnifiedAiError(error);
      return res.status(formatted.status).json({ error: formatted.message, engines: getEnginesSnapshot() });
    }
  });

  // Fetch & parse blog/news URL safely
  app.post('/api/fetch-url', async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ error: 'URL을 입력해 주세요.' });
      }
      const article = await fetchSafeArticleContent(url);
      return res.json(article);
    } catch (error) {
      return res.status(400).json({
        error: error instanceof Error ? error.message : 'URL 분석에 실패했습니다.',
      });
    }
  });

  // Workspace, folder, project, template & profile state
  app.get('/api/state', (_req, res) => {
    const db = readDb();
    res.json(db);
  });

  app.post('/api/projects', (req, res) => {
    const project = req.body as CardProject;
    if (!project?.id || !project?.title) {
      return res.status(400).json({ error: '유효하지 않은 프로젝트 데이터입니다.' });
    }
    const db = readDb();
    const idx = db.projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      db.projects[idx] = { ...project, updatedAt: new Date().toISOString() };
    } else {
      db.projects.unshift({
        ...project,
        createdAt: project.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    writeDb(db);
    return res.json({ project: db.projects.find((p) => p.id === project.id) });
  });

  app.delete('/api/projects/:id', (req, res) => {
    const db = readDb();
    db.projects = db.projects.filter((p) => p.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  app.post('/api/templates', (req, res) => {
    const tpl = req.body as CardTemplate;
    if (!tpl?.id || !tpl?.name) {
      return res.status(400).json({ error: '유효하지 않은 템플릿입니다.' });
    }
    const db = readDb();
    const idx = db.customTemplates.findIndex((t) => t.id === tpl.id);
    if (idx >= 0) {
      db.customTemplates[idx] = tpl;
    } else {
      db.customTemplates.unshift(tpl);
    }
    writeDb(db);
    res.json({ customTemplates: db.customTemplates });
  });

  app.post('/api/templates/favorite', (req, res) => {
    const { templateId } = req.body as { templateId?: string };
    if (!templateId) return res.status(400).json({ error: 'templateId가 필요합니다.' });
    const db = readDb();
    const exists = db.favoriteTemplateIds.includes(templateId);
    db.favoriteTemplateIds = exists
      ? db.favoriteTemplateIds.filter((id) => id !== templateId)
      : [...db.favoriteTemplateIds, templateId];
    writeDb(db);
    res.json({ favoriteTemplateIds: db.favoriteTemplateIds });
  });

  app.post('/api/profiles', (req, res) => {
    const profile = req.body as ContentProfile;
    if (!profile?.id || !profile?.name) {
      return res.status(400).json({ error: '유효하지 않은 프로필입니다.' });
    }
    const db = readDb();
    const idx = db.profiles.findIndex((p) => p.id === profile.id);
    if (idx >= 0) {
      db.profiles[idx] = profile;
    } else {
      db.profiles.unshift(profile);
    }
    writeDb(db);
    res.json({ profiles: db.profiles });
  });

  app.delete('/api/profiles/:id', (req, res) => {
    const db = readDb();
    db.profiles = db.profiles.filter((p) => p.id !== req.params.id);
    writeDb(db);
    res.json({ profiles: db.profiles });
  });

  app.post('/api/workspaces/folder', (req, res) => {
    const { workspaceId, name } = req.body as { workspaceId?: string; name?: string };
    if (!workspaceId || !name?.trim()) {
      return res.status(400).json({ error: '폴더 이름을 입력해 주세요.' });
    }
    const db = readDb();
    const folder = {
      id: `fld-${Date.now()}`,
      workspaceId,
      name: name.trim(),
    };
    db.folders.push(folder);
    writeDb(db);
    res.json({ folders: db.folders, folder });
  });

  app.put('/api/settings', (req, res) => {
    const db = readDb();
    db.settings = { ...db.settings, ...req.body };
    writeDb(db);
    res.json({ settings: db.settings });
  });

  // Multi-model AI endpoints
  app.post('/api/ai/plan', async (req, res) => {
    try {
      const result = await routePlanOutline(req.body);
      return res.json(result);
    } catch (error) {
      const formatted = formatUnifiedAiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/generate-cardnews', async (req, res) => {
    try {
      const result = await routeGenerateCardNews(req.body);
      return res.json(result);
    } catch (error) {
      const formatted = formatUnifiedAiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/bulk-edit', async (req, res) => {
    try {
      const result = await routeBulkEdit(req.body);
      return res.json(result);
    } catch (error) {
      const formatted = formatUnifiedAiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/caption', async (req, res) => {
    try {
      const result = await routeGenerateCaption(req.body);
      return res.json(result);
    } catch (error) {
      const formatted = formatUnifiedAiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/improve-titles', async (req, res) => {
    try {
      const result = await routeImproveTitles(req.body);
      return res.json(result);
    } catch (error) {
      const formatted = formatUnifiedAiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/summarize', async (req, res) => {
    try {
      const { text, language, maxPoints } = req.body as {
        text?: string;
        language?: string;
        maxPoints?: number;
      };
      if (!text?.trim()) {
        return res.status(400).json({ error: '요약할 원고나 본문 내용을 입력해 주세요.' });
      }
      const result = await routeSummarizeContent({
        text,
        language: language || '한국어',
        maxPoints,
      });
      return res.json(result);
    } catch (error) {
      const formatted = formatUnifiedAiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const handleCloudflareImageGeneration = async (
    req: express.Request,
    res: express.Response,
  ) => {
    try {
      const { prompt, steps, styleHint } = (req.body || {}) as {
        prompt?: unknown;
        steps?: number;
        styleHint?: string;
      };
      if (typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({
          error: '이미지 생성 프롬프트를 입력해 주세요.',
          errorType: 'validation_error',
        });
      }
      const result = await routeGenerateFluxImage({ prompt, steps, styleHint });
      return res.json(result);
    } catch (error) {
      const formatted = formatUnifiedAiError(error);
      return res.status(formatted.status).json({
        error: formatted.message,
        errorType: formatted.errorType || 'api_error',
      });
    }
  };

  app.post('/api/generate-image', handleCloudflareImageGeneration);
  app.post('/api/ai/flux-image', handleCloudflareImageGeneration);

  app.post('/api/ai/generate-template', async (req, res) => {
    try {
      const result = await generateCustomTemplate(req.body);
      return res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/generate-image', async (req, res) => {
    try {
      const result = await generateOrEditCardImage(req.body);
      return res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/animate-video', async (req, res) => {
    try {
      const result = await animateImageIntoVideo(req.body);
      return res.json(result);
    } catch (error) {
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Ensure unmatched /api/* routes always return JSON instead of falling through to Vite HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: '요청한 API 경로를 찾을 수 없습니다.' });
  });

  // Ensure body-parser / Express errors on API routes always return JSON
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api')) {
      const status = (err as { status?: number; statusCode?: number })?.status
        ?? (err as { statusCode?: number })?.statusCode
        ?? 500;
      const message = err instanceof Error ? err.message : '서버 요청 처리 중 오류가 발생했습니다.';
      res.status(status).json({ error: message });
      return;
    }
    next(err);
  });

  // Serve Vite in dev or dist in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CARDNEWS AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
