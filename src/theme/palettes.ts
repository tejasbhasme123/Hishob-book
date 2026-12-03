export const lightColors = {
  background: '#F7F5EF', card: '#FFFFFF', green: '#184F40', greenSoft: '#E6EFE8',
  text: '#20362D', muted: '#62746A', border: '#D9E1D9', danger: '#A33029',
  dangerSoft: '#FBECE7', gold: '#A06120', onPrimary: '#FFFFFF',
  emphasis: '#184F40', onEmphasis: '#FFFFFF', emphasisMuted: '#E0ECE3', emphasisDanger: '#FFD3C7',
  chart: ['#236B59', '#D18B43', '#6486B8', '#A56891', '#6C9A73', '#CF6C58', '#8E86B0', '#7EADB0', '#BCAC65', '#7C8798', '#B2775C', '#5C8465'],
};
export type ThemeColors = typeof lightColors;

export const darkColors: ThemeColors = {
  background: '#111A17', card: '#1C2923', green: '#91D6B6', greenSoft: '#283F33',
  text: '#EDF5EF', muted: '#B1C3B7', border: '#445B4D', danger: '#FFB4A8',
  dangerSoft: '#482A28', gold: '#EFBA78', onPrimary: '#11281D',
  emphasis: '#264B3C', onEmphasis: '#F2FFF7', emphasisMuted: '#C4E4D2', emphasisDanger: '#FFBEB2',
  chart: ['#91D6B6', '#EFBA78', '#94B8ED', '#D6A0C2', '#A1CEA4', '#F6A28F', '#BAB0EA', '#91D2D7', '#DDD08F', '#B3C1D5', '#DDA98A', '#9CBFA6'],
};

export function getThemeColors(mode: 'light' | 'dark'): ThemeColors {
  return mode === 'dark' ? darkColors : lightColors;
}