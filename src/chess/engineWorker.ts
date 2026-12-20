import { analyzePosition, pickBotMove } from './engine';

type WorkerRequest =
  | { id: string; type: 'analyze'; fen: string; depth: number; multiPv: number }
  | { id: string; type: 'botMove'; fen: string; searchDepth: number; randomness: number };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  if (req.type === 'analyze') {
    const result = analyzePosition(req.fen, req.depth, req.multiPv, req.depth >= 3 ? 60000 : 25000);
    self.postMessage({ id: req.id, type: 'analyze', result });
  } else if (req.type === 'botMove') {
    const move = pickBotMove(req.fen, req.searchDepth, req.randomness);
    self.postMessage({ id: req.id, type: 'botMove', move });
  }
};
