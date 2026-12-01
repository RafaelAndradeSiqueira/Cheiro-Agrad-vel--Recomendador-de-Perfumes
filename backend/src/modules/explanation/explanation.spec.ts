import { Occasion, RecommendationMode, RecommendationStatus } from '../../generated/prisma/enums';
import { ExplanationCandidate } from './explanation.types';
import { reconcileExplanation } from './explanation.validator';
import { extractJson } from './llm.client';
import { templateExplanation, templateSummary } from './template-explainer';

const candidate = (overrides: Partial<ExplanationCandidate> = {}): ExplanationCandidate => ({
  perfumeId: 'aaaa-1111',
  name: 'Teste',
  house: 'Casa',
  family: 'Flores Brancas',
  secondaryFamily: null,
  characters: ['floral'],
  notes: { top: ['Bergamot'], heart: ['Jasmine'], base: ['Musk'], other: [] },
  noteLabels: { Bergamot: 'Bergamota', Jasmine: 'Jasmim', Musk: 'Almíscar' },
  intensity: 'moderada',
  compatibility: 80,
  matchedNotes: ['Jasmine', 'Musk'],
  matchedCharacters: ['floral'],
  familyMatch: 1,
  matchedFamily: { label: 'Flores Brancas', as: 'primary' },
  vectorMatch: 0.8,
  dislikedNotesPresent: [],
  occasions: [
    {
      occasion: Occasion.WORK,
      label: 'Trabalho',
      fit: 0.72,
      positive: ['caráter limpo'],
      negative: [],
    },
  ],
  ...overrides,
});

describe('reconcileExplanation (barreira anti-alucinação)', () => {
  it('aceita id com outra caixa e devolve o id canônico', () => {
    const { items, missing } = reconcileExplanation(
      {
        summary: 'ok',
        items: [
          { perfumeId: 'AAAA-1111', reason: 'r', occasionNote: 'o', highlightedNotes: ['Jasmim'] },
        ],
      },
      [candidate()],
    );
    expect(missing).toEqual([]);
    expect(items.get('aaaa-1111')?.highlightedNotes).toEqual(['Jasmine']);
  });

  it('descarta perfumes fora dos candidatos e notas que o perfume não tem', () => {
    const { items, missing, rejectedIds } = reconcileExplanation(
      {
        summary: 'ok',
        items: [
          { perfumeId: 'inventado', reason: 'r', occasionNote: 'o', highlightedNotes: [] },
          {
            perfumeId: 'aaaa-1111',
            reason: 'r',
            occasionNote: 'o',
            highlightedNotes: ['Oud', 'Bergamota'],
          },
        ],
      },
      [candidate(), candidate({ perfumeId: 'bbbb-2222' })],
    );
    expect(rejectedIds).toEqual(['inventado']);
    expect(items.get('aaaa-1111')?.highlightedNotes).toEqual(['Bergamot']);
    expect(missing).toEqual(['bbbb-2222']);
  });
});

describe('templateExplanation', () => {
  it('cita a família secundária quando foi ela que casou com o perfil', () => {
    const text = templateExplanation(
      candidate({
        family: 'Frutas do Pomar',
        matchedFamily: { label: 'Flores Brancas', as: 'secondary' },
      }),
      RecommendationMode.FAVORITES,
    );
    expect(text.reason).toContain('Da família Frutas do Pomar, com nuances de Flores Brancas');
    expect(text.reason).not.toContain('É da família Frutas do Pomar');
  });

  it('avisa sobre notas rejeitadas e usa rótulos em português', () => {
    const text = templateExplanation(
      candidate({ dislikedNotesPresent: ['Musk'] }),
      RecommendationMode.PREFERENCES,
    );
    expect(text.reason).toContain('Atenção: contém Almíscar');
    expect(text.reason).toContain('Jasmim');
    expect(text.occasionNote).toMatch(/^Boa escolha para trabalho/);
  });

  it('resume honestamente quando não há resultados suficientes', () => {
    const summary = templateSummary({
      mode: RecommendationMode.FAVORITES,
      status: RecommendationStatus.INSUFFICIENT,
      profileSummary: [],
      occasions: [{ key: Occasion.GYM, label: 'Academia' }],
      candidates: [],
    });
    expect(summary).toMatch(/Não encontramos perfumes com relevância suficiente/);
  });
});

describe('extractJson', () => {
  it('extrai JSON cercado por ```json e texto', () => {
    expect(extractJson('Claro!\n```json\n{"a": 1}\n```')).toEqual({ a: 1 });
  });
  it('falha quando não há objeto JSON', () => {
    expect(() => extractJson('sem json')).toThrow();
  });
});
