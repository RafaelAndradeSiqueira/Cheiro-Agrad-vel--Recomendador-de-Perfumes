# Avisos de terceiros

## Scento Perfume Database

Este projeto usa dados do **Scento Perfume Database**:

- Fonte: Scento — https://www.scento.com/perfume-database
- Repositório: https://github.com/Scento-com/perfume-dataset (snapshot de 2026-10-29, commit `086769e`)
- Licença: Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/

Citação: Scento. _Scento Perfume Database_ (2026-10-29). https://www.scento.com/perfume-database

### Alterações feitas sobre os dados

Os arquivos originais ficam sem modificação em `backend/data/scento/`. Durante a importação, a aplicação:

- normaliza os registros e separa as notas por posição na pirâmide olfativa;
- adiciona **rótulos em português** para notas, famílias, caráter e ocasiões (traduções da aplicação, não da Scento);
- calcula **dados derivados**, sempre identificados como estimativas: intensidade estimada, adequação por ocasião, indicação de gênero (apenas quando o próprio nome do perfume a explicita) e embeddings vetoriais.

A Scento não endossa este projeto nem as recomendações geradas por ele.
