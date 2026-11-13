export const ENTITIES = [
  "fund",
  "expense",
  "collective",
  "payment",
  "vendor",
  "contractor",
  "agreement",
  "schedule",
  "material",
  "receipt",
  "reconciliation",
  "adjustment",
  "labour",
  "usage",
  "count",
  "stage",
] as const;
export type Entity = (typeof ENTITIES)[number];
