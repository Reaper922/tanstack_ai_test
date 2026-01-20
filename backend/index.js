import express from 'express';
import cors from 'cors';
import { Readable } from 'node:stream';
import { chat, toServerSentEventsStream } from '@tanstack/ai';
import { ollamaText } from '@tanstack/ai-ollama';

const app = express();
const port = process.env.PORT;

app.use(
  cors({
    origin: 'http://localhost:5173',
    methods: ['POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(express.json());

app.options('/api/chat', cors());

app.post('/api/chat', (req, res) => {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const abortController = new AbortController();

  const { messages } = req.body;
  const stream = chat({
    adapter: ollamaText('llama3.2:1b'),
    messages,
    abortController,
  });

  const readableStream = toServerSentEventsStream(stream, abortController);

  const nodeStream = Readable.fromWeb(readableStream);

  nodeStream.on('error', (err) => {
    if (!res.headersSent) res.status(500);
    res.end();
  });

  res.on('close', () => {
    abortController.abort();
    nodeStream.destroy();
  });

  nodeStream.pipe(res);
});

app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});
