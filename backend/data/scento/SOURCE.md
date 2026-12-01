# Snapshot do Scento Perfume Database

- Origem: https://github.com/Scento-com/perfume-dataset
- Commit: `086769ecf1add770ea6646bd4d88d39f0e7cddeb` (2026-11-01)
- Versão declarada no `datapackage.json`: `2026.10.29`
- Licença: Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/
- Atribuição obrigatória: **Scento — https://www.scento.com/perfume-database**

Os arquivos desta pasta são cópias **sem modificação** do repositório de origem. A aplicação
normaliza os dados no momento da importação (ids internos, separação das notas por posição na pirâmide,
traduções PT-BR de rótulos e estimativas derivadas, como intensidade e adequação por ocasião). Essas
alterações ficam no banco da aplicação e são identificadas como dados derivados, nunca como dados da Scento.

Para atualizar o snapshot, substitua os arquivos e rode `docker compose run --rm init`. A importação é
idempotente e não duplica perfumes, porque usa o `id` da Scento como chave.
