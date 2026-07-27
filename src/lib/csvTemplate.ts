export const HOLDINGS_CSV_COLUMNS = [
  "ticker",
  "name",
  "exchange",
  "assetType",
  "quantity",
  "avgCost",
  "currentPrice",
  "currency",
  "purchaseDate",
  "broker",
  "fees",
  "thesis",
  "targetAllocationPct",
  "sector",
  "country",
] as const;

export const CSV_TEMPLATE_HEADER = HOLDINGS_CSV_COLUMNS.join(",");
