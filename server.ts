import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { POSTGRES_DDL_SCHEMA } from './src/core/dbSchema';
import { SKILL_REGISTRY, STATIC_AGENT_PREFIX } from './src/core/contextEngine';
import { evaluateEgressRequest } from './src/core/securityPolicy';
import { RawTriggerPayload } from './src/core/stateMachine';
import { orchestrator } from './src/server/taskOrchestrator';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/tasks', (_req, res) => {
    res.json({ tasks: orchestrator.listTasks() });
  });

  app.get('/api/tasks/:id', (req, res) => {
    const task = orchestrator.getTask(req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json({ task });
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const deleted = orchestrator.deleteTask(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json({ deleted: true, taskId: req.params.id });
  });

  app.get('/api/tasks/:id/stream', (req, res) => {
    const task = orchestrator.getTask(req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.write(`data: ${JSON.stringify(task)}\n\n`);

    const unsubscribe = orchestrator.subscribe(task.id, (updated) => {
      res.write(`data: ${JSON.stringify(updated)}\n\n`);
    });

    req.on('close', () => {
      unsubscribe();
    });
  });

  app.post('/api/triggers/ingest', async (req, res) => {
    try {
      const payload = req.body as RawTriggerPayload;
      if (!payload || !payload.source) {
        res.status(400).json({ error: 'Trigger source is required.' });
        return;
      }
      const result = await orchestrator.ingestAndCreateTask(payload);
      res.status(result.duplicate ? 200 : 201).json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to ingest trigger';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/tasks/:id/hitl', async (req, res) => {
    try {
      const { decision, updatedPlanMarkdown, comment } = req.body as {
        decision: 'approved' | 'edited' | 'rejected';
        updatedPlanMarkdown?: string;
        comment?: string;
      };
      if (!decision || !['approved', 'edited', 'rejected'].includes(decision)) {
        res.status(400).json({ error: 'Invalid HITL decision' });
        return;
      }
      const updated = await orchestrator.handleHitlDecision(
        req.params.id,
        decision,
        updatedPlanMarkdown,
        comment
      );
      res.json({ task: updated });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'HITL transition failed';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/tasks/:id/take-control', (req, res) => {
    try {
      const { active, streamProtocol } = req.body as {
        active: boolean;
        streamProtocol?: 'webrtc' | 'novnc';
      };
      const task = orchestrator.toggleTakeControl(req.params.id, Boolean(active), streamProtocol);
      res.json({ task });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Task not found' });
    }
  });

  app.post('/api/tasks/:id/chat', async (req, res) => {
    try {
      const { content } = req.body as { content: string };
      if (!content || !content.trim()) {
        res.status(400).json({ error: 'Chat message content is required' });
        return;
      }
      const task = await orchestrator.sendChatMessage(req.params.id, content);
      res.json({ task });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to process chat message';
      res.status(msg.includes('not found') ? 404 : 500).json({ error: msg });
    }
  });

  app.post('/api/tasks/:id/browser/navigate', (req, res) => {
    try {
      const { url } = req.body as { url: string };
      if (!url) {
        res.status(400).json({ error: 'URL is required' });
        return;
      }
      const task = orchestrator.navigateBrowser(req.params.id, url);
      res.json({ task });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Task not found' });
    }
  });

  app.post('/api/tasks/:id/snapshot', (req, res) => {
    try {
      const task = orchestrator.createSnapshot(req.params.id);
      res.json({ task });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Task not found' });
    }
  });

  app.patch('/api/tasks/:id/mode', (req, res) => {
    try {
      const { performanceMode, computeMode, agentPreset } = req.body as {
        performanceMode?: 'lite' | 'standard' | 'max';
        computeMode?: 'ephemeral' | 'persistent';
        agentPreset?:
          | 'google_ship_all_in_one'
          | 'openhands_codeact'
          | 'aider_repo_map'
          | 'cline_hitl_shell'
          | 'swe_agent_repair'
          | 'browser_media_studio';
      };
      let task = orchestrator.getTask(req.params.id);
      if (!task) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }
      if (performanceMode) task = orchestrator.updatePerformanceMode(req.params.id, performanceMode);
      if (computeMode) task = orchestrator.updateComputeMode(req.params.id, computeMode);
      if (agentPreset) task = orchestrator.updateAgentPreset(req.params.id, agentPreset);
      res.json({ task });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  app.get('/api/billing', (req, res) => {
    const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
    res.json(orchestrator.getBillingSummary(taskId));
  });

  app.get('/api/mcp', (_req, res) => {
    res.json({ servers: orchestrator.listMcpServers() });
  });

  app.patch('/api/mcp/:id', (req, res) => {
    const updated = orchestrator.updateMcpServer(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'MCP server not found' });
      return;
    }
    res.json({ server: updated });
  });

  app.get('/api/crons', (_req, res) => {
    res.json({ crons: orchestrator.listCronJobs() });
  });

  app.post('/api/crons', (req, res) => {
    const cron = orchestrator.addCronJob(req.body);
    res.status(201).json({ cron });
  });

  app.post('/api/crons/:id/toggle', (req, res) => {
    const cron = orchestrator.toggleCronJob(req.params.id);
    if (!cron) {
      res.status(404).json({ error: 'Cron job not found' });
      return;
    }
    res.json({ cron });
  });

  app.get('/api/security/egress', (_req, res) => {
    res.json({ logs: orchestrator.listEgressLogs() });
  });

  app.post('/api/security/egress-test', (req, res) => {
    const { target } = req.body as { target: string };
    if (!target) {
      res.status(400).json({ error: 'Target URL or host is required' });
      return;
    }
    const verdict = evaluateEgressRequest(target);
    const audit = orchestrator.recordEgressAudit({
      target,
      allowed: verdict.allowed,
      ruleMatched: verdict.ruleMatched,
      reason: verdict.reason,
    });
    res.json({ verdict, audit });
  });

  app.get('/api/architecture', (_req, res) => {
    res.json({
      sqlSchema: POSTGRES_DDL_SCHEMA,
      skills: SKILL_REGISTRY,
      staticPrefix: STATIC_AGENT_PREFIX,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Jules x Manus 2.0 server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
