const sentinelValues = new Set(['None', 'Unknown']);

export const realValues = (values: readonly string[]) =>
  values.filter((value) => !sentinelValues.has(value));
