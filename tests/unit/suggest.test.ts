import { describe, expect, it } from "vitest";
import { suggestCategory, wordsFor, type SuggestTarget } from "../../lib/suggest";

// Mirrors the default categories: 1 Materials (subs 11-15), 2 Labour, 5 Transport, 8 Miscellaneous.
const targets: SuggestTarget[] = [
  { categoryId: 1, subCategoryId: null, words: wordsFor("Materials", "Saman") },
  { categoryId: 1, subCategoryId: 11, words: wordsFor("Cement", "Cement") },
  { categoryId: 1, subCategoryId: 12, words: wordsFor("Bricks", "Eentein") },
  { categoryId: 1, subCategoryId: 13, words: wordsFor("Sariya (steel)", "Sariya") },
  { categoryId: 1, subCategoryId: 14, words: wordsFor("Sand", "Rait") },
  { categoryId: 1, subCategoryId: 15, words: wordsFor("Crush", "Bajri") },
  { categoryId: 1, subCategoryId: 16, words: wordsFor("Paint", "Rang") },
  { categoryId: 2, subCategoryId: null, words: wordsFor("Labour", "Mazdoori") },
  { categoryId: 5, subCategoryId: null, words: wordsFor("Transport", "Karaya") },
  { categoryId: 8, subCategoryId: null, words: wordsFor("Miscellaneous", "Mutafarriq") },
];
const pick = (d: string) => {
  const t = suggestCategory(d, targets);
  return t ? [t.categoryId, t.subCategoryId] : null;
};

describe("category suggestions for slip items", () => {
  it("reads Urdu script slip words", () => {
    expect(pick("اینٹ")).toEqual([1, 12]);
    expect(pick("ریت")).toEqual([1, 14]);
    expect(pick("سیمنٹ")).toEqual([1, 11]);
    expect(pick("سریا")).toEqual([1, 13]);
    expect(pick("مزدوری")).toEqual([2, null]);
    expect(pick("کرایہ")).toEqual([5, null]);
    expect(pick("چائے")).toEqual([8, null]);
  });
  it("reads English and Roman Urdu", () => {
    expect(pick("Cement Maple Leaf")).toEqual([1, 11]);
    expect(pick("bajri 1 trolley")).toEqual([1, 15]);
    expect(pick("Mistri ki mazdoori")).toEqual([2, null]);
    expect(pick("Chai")).toEqual([8, null]);
  });
  it("the thing named last decides, as in 'brick labour'", () => {
    expect(pick("اینٹ کی مزدوری")).toEqual([2, null]);
    expect(pick("Brick labour")).toEqual([2, null]);
    expect(pick("saman: sand")).toEqual([1, 14]);
    expect(pick("سیمنٹ بجری")).toEqual([1, 15]);
  });
  it("matches short words only as whole words", () => {
    expect(pick("paint")).toEqual([1, 16]);
    expect(pick("int 2000")).toEqual([1, 12]);
  });
  it("returns nothing for unknown items", () => {
    expect(pick("")).toBeNull();
    expect(pick("xyz")).toBeNull();
  });
});
