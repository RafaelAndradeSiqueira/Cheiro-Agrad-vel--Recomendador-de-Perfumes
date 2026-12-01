import { inferGenderHintFromName } from './gender-hint';

describe('inferGenderHintFromName', () => {
  it.each([
    ['Dior Homme Intense', 'MASCULINE'],
    ['Gucci Pour Homme', 'MASCULINE'],
    ['Le Male Elixir', 'MASCULINE'],
    ['Club de Nuit Intense Man', 'MASCULINE'],
    ['La Femme Prada', 'FEMININE'],
    ['Aventus for Her', 'FEMININE'],
    ['Donna Born in Roma', 'FEMININE'],
  ])('%s -> %s', (name, expected) => {
    expect(inferGenderHintFromName(name).hint).toBe(expected);
  });

  it.each(["Rose of No Man's Land", 'Libre', 'Santal 33', 'Mandarino di Amalfi'])(
    'não infere gênero sem termo explícito: %s',
    (name) => {
      expect(inferGenderHintFromName(name).hint).toBeNull();
    },
  );

  it('não decide quando o nome indica os dois', () => {
    expect(inferGenderHintFromName('Him & Her').hint).toBeNull();
  });
});
