import { createHash } from 'node:crypto';
import { EmbeddingProvider } from '../src/modules/embeddings/embedding.provider';
import {
  JsonCompletion,
  JsonCompletionRequest,
  LlmClient,
  LlmUnavailableError,
} from '../src/modules/explanation/llm.client';

export class FakeEmbeddingProvider implements EmbeddingProvider {
  readonly model = 'test/fake-embedding';
  readonly dimensions = 1024;
  calls = 0;

  isConfigured(): boolean {
    return true;
  }

  async embed(texts: string[]): Promise<number[][]> {
    this.calls++;
    return texts.map((text) => {
      const vector = new Array<number>(this.dimensions).fill(0);
      for (const token of text
        .toLowerCase()
        .split(/[^a-z&]+/)
        .filter((t) => t.length > 2)) {
        const index = createHash('md5').update(token).digest().readUInt32BE(0) % this.dimensions;
        vector[index] += 1;
      }
      const norm = Math.hypot(...vector) || 1;
      return vector.map((v) => v / norm);
    });
  }
}

export class FakeLlmClient implements LlmClient {
  fail = false;
  calls = 0;

  isConfigured(): boolean {
    return true;
  }

  async completeJson<T>(request: JsonCompletionRequest<T>): Promise<JsonCompletion<T>> {
    this.calls++;
    if (this.fail) throw new LlmUnavailableError('falha simulada do provedor');
    const payload = JSON.parse(request.user.slice(request.user.indexOf('{'))) as {
      candidatos: { perfumeId: string; nome: string; notas: { fundo: string[] } }[];
    };
    const raw = {
      summary: 'Resumo simulado das recomendações.',
      items: payload.candidatos.map((c) => ({
        perfumeId: c.perfumeId.toUpperCase(),
        reason: `Motivo simulado para ${c.nome}.`,
        occasionNote: 'Nota de ocasião simulada.',
        highlightedNotes: [...c.notas.fundo.slice(0, 2), 'Nota Inventada'],
      })),
    };
    const result = request.validate(raw);
    if (!result.ok) throw new Error(result.error);
    return { value: result.value, model: 'test/fake-llm' };
  }
}
