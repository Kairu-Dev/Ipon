import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/constants/transactions";

export interface CategoryOptionLike {
  value?: string;
  name?: string;
  label?: string;
}

export function parseGeminiCategorySuggestion(
  response: string,
  type: "income" | "expense",
  customList?: readonly CategoryOptionLike[]
): string | null {
  const cleanResponse = response.trim();
  if (!cleanResponse) return null;

  const defaultCategories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const sourceList: readonly CategoryOptionLike[] =
    customList && customList.length > 0 ? customList : defaultCategories;

  const matchedCategory = sourceList.find((c) => {
    const val = (c.value ?? c.name ?? "").toLowerCase();
    const lbl = (c.label ?? c.name ?? c.value ?? "").toLowerCase();
    const target = cleanResponse.toLowerCase();
    return (val && val === target) || (lbl && lbl === target);
  });

  if (!matchedCategory) return null;
  return matchedCategory.value ?? matchedCategory.name ?? null;
}
