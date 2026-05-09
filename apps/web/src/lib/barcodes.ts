// Diet Coke / Coke Zero / Coca-Cola Light SKUs.
// Calories are per single can/bottle for that SKU.
export type DietCokeSku = {
  barcode: string;
  name: string;
  size_ml: number;
  calories: number;
};

export const DIET_COKE_CATALOG: Record<string, DietCokeSku> = {
  "5000112637939": { barcode: "5000112637939", name: "Diet Coke 330ml", size_ml: 330, calories: 1 },
  "5449000000996": { barcode: "5449000000996", name: "Coca-Cola Light 330ml", size_ml: 330, calories: 1 },
  "5449000131805": { barcode: "5449000131805", name: "Coca-Cola Zero 330ml", size_ml: 330, calories: 1 },
  "049000028904":  { barcode: "049000028904",  name: "Diet Coke 12oz",   size_ml: 355, calories: 1 },
  "049000050103":  { barcode: "049000050103",  name: "Diet Coke 7.5oz",  size_ml: 222, calories: 1 },
  "8901030865278": { barcode: "8901030865278", name: "Diet Coke 300ml IN", size_ml: 300, calories: 1 },
  "8901030822005": { barcode: "8901030822005", name: "Coke Zero 300ml IN", size_ml: 300, calories: 1 },
};

export const lookupDietCoke = (raw: string): DietCokeSku | null => {
  const key = raw.replace(/\D/g, "");
  return DIET_COKE_CATALOG[key] ?? null;
};

// Default kcal per can when AI/manual log without barcode (Diet Coke ≈ 1 kcal/can)
export const DEFAULT_KCAL_PER_CAN = 1;