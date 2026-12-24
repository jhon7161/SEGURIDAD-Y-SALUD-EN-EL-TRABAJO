export function supportsEquipmentItems(category: string | null): boolean {
  const value = (category ?? '').toLowerCase();
  return (
    value.includes('botiqu') ||
    value.includes('derrame') ||
    value.includes('kit') ||
    value.includes('camilla') ||
    value.includes('gabinete') ||
    value.includes('hidrante') ||
    value.includes('especial') ||
    value.includes('detector') ||
    value.includes('dea')
  );
}
