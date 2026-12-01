import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import type { Occasion, PerfumeSearchItem } from '../api/types';
import { OccasionPicker } from './OccasionPicker';
import { SearchCombobox } from './SearchCombobox';

const OPTIONS: { key: Occasion; label: string; shortLabel: string }[] = [
  { key: 'WORK', label: 'Trabalho', shortLabel: 'Trabalho' },
  { key: 'GYM', label: 'Academia', shortLabel: 'Academia' },
  { key: 'DAILY', label: 'Dia a dia', shortLabel: 'Dia a dia' },
  { key: 'DATE', label: 'Encontros', shortLabel: 'Encontro' },
  { key: 'PARTY', label: 'Festas', shortLabel: 'Festa' },
];

function OccasionHarness({ error }: { error?: string }) {
  const [value, setValue] = useState<Occasion[]>([]);
  return <OccasionPicker value={value} onChange={setValue} options={OPTIONS} error={error} />;
}

describe('OccasionPicker', () => {
  it('mostra o erro de ocasião obrigatória', () => {
    render(<OccasionHarness error="Escolha pelo menos uma ocasião de uso." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha pelo menos uma ocasião de uso.');
  });

  it('permite no máximo 4 ocasiões', async () => {
    const user = userEvent.setup();
    render(<OccasionHarness />);
    for (const name of ['Trabalho', 'Academia', 'Dia a dia', 'Encontro']) {
      await user.click(screen.getByRole('checkbox', { name }));
    }
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(4);
    expect(screen.getByRole('checkbox', { name: 'Festa' })).toBeDisabled();
  });
});

const perfume = (id: string, name: string): PerfumeSearchItem => ({
  id,
  name,
  house: 'Casa',
  family: { key: 'White Bloom', label: 'Flores Brancas' },
});
const useFakeSearch = () => ({ data: [perfume('4', 'Quarto')], isFetching: false });

describe('SearchCombobox', () => {
  it('desabilita a busca quando o limite de 3 favoritos é atingido', () => {
    render(
      <SearchCombobox<PerfumeSearchItem>
        label="Perfumes"
        placeholder="Buscar"
        selected={[perfume('1', 'Um'), perfume('2', 'Dois'), perfume('3', 'Três')]}
        max={3}
        limitMessage="Você já escolheu 3."
        onAdd={() => {}}
        onRemove={() => {}}
        useSearch={useFakeSearch}
        renderOption={(p) => p.name}
        renderChip={(p) => p.name}
      />,
    );
    const input = screen.getByRole('combobox');
    expect(input).toBeDisabled();
    expect(input).toHaveAttribute('placeholder', 'Você já escolheu 3.');
    expect(screen.getAllByRole('button', { name: 'Remover' })).toHaveLength(3);
  });
});
