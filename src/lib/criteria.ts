import rawCriteria from "../../data/criteria.json";
import { CriteriaFileSchema, type CriteriaFile, type Criterion } from "./schemas";

let cachedCriteriaFile: CriteriaFile | null = null;

/**
 * Loads and validates the 10 EB-1A criteria summaries from data/criteria.json.
 */
export function getCriteriaData(): CriteriaFile {
  if (!cachedCriteriaFile) {
    cachedCriteriaFile = CriteriaFileSchema.parse(rawCriteria);
  }
  return cachedCriteriaFile;
}

/**
 * Finds a single criterion summary by numeric ID (1..10).
 */
export function getCriterionById(id: number | null): Criterion | null {
  if (id === null) return null;
  const { criteria } = getCriteriaData();
  return criteria.find((item) => item.id === id) ?? null;
}
