import { ExplanationInput } from './explanation.types';

export const SYSTEM_PROMPT = `Você é um consultor de perfumaria que EXPLICA recomendações já calculadas por um motor de recomendação baseado em dados. Você não escolhe perfumes.

Regras obrigatórias:
1. Use somente os perfumes de "candidatos", identificados pelo "perfumeId" exatamente como fornecido. Não sugira, cite nem compare outros perfumes.
2. Use somente os dados fornecidos (notas, famílias, caráter, intensidade estimada, motivos de ocasião, notas em comum). Não invente notas, acordes, preço, fixação, projeção, gênero, ano ou qualquer outra característica.
3. Escreva exatamente um item por candidato, na mesma ordem.
4. "reason": 2 a 3 frases em português do Brasil, tom consultivo e objetivo, ligando o perfil do usuário às características do perfume. Prefira os rótulos em português das notas (campo "rotulosNotas").
5. "occasionNote": 1 frase sobre a adequação às ocasiões escolhidas, baseada apenas em "ocasioes" do candidato. Se a adequação for baixa ou moderada, diga isso com honestidade.
6. "highlightedNotes": até 4 notas do próprio perfume, copiando o nome original exatamente como aparece em "notas".
7. "summary": 1 a 2 frases sobre o conjunto, relacionando o perfil e as ocasiões. Se o status for "INSUFFICIENT", explique que poucos perfumes atingiram relevância suficiente.
8. A intensidade é uma estimativa: se mencioná-la, diga "estimada".
9. Se "notasRejeitadasPresentes" não estiver vazio, mencione isso como ponto de atenção.

Responda apenas com o JSON no schema solicitado.`;

export function buildUserPrompt(input: ExplanationInput): string {
  const payload = {
    status: input.status,
    modo:
      input.mode === 'FAVORITES'
        ? 'a partir de perfumes favoritos'
        : 'a partir de preferências olfativas',
    perfilDoUsuario: input.profileSummary,
    ocasioesEscolhidas: input.occasions.map((o) => o.label),
    candidatos: input.candidates.map((c) => ({
      perfumeId: c.perfumeId,
      nome: c.name,
      marca: c.house,
      familia: c.family,
      familiaSecundaria: c.secondaryFamily,
      carater: c.characters,
      notas: {
        saida: c.notes.top,
        coracao: c.notes.heart,
        fundo: c.notes.base,
        outras: c.notes.other,
      },
      rotulosNotas: c.noteLabels,
      intensidadeEstimada: c.intensity,
      compatibilidade: `${c.compatibility}%`,
      notasEmComumComOPerfil: c.matchedNotes,
      caraterEmComum: c.matchedCharacters,
      notasRejeitadasPresentes: c.dislikedNotesPresent,
      ocasioes: c.occasions.map((o) => ({
        ocasiao: o.label,
        adequacao: `${Math.round(o.fit * 100)}%`,
        favorece: o.positive,
        desfavorece: o.negative,
      })),
    })),
  };
  return `Explique as recomendações abaixo.\n\n${JSON.stringify(payload)}`;
}
