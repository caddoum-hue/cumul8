import { describe, expect, it } from "vitest";
import { ACCESS_SECRET_RE, SCAN_TOKEN_RE, normalizeShortCode } from "@/lib/validation";
import { errorCode, frenchError } from "@/lib/errors";

describe("validation des entrées du comptoir", () => {
  it("n'accepte comme carte que le QR individuel, jamais l'URL publique de l'affiche", () => {
    expect(SCAN_TOKEN_RE.test("C8:" + "a".repeat(32))).toBe(true);
    expect(SCAN_TOKEN_RE.test("https://cumul8.fr/e/cafe-pilote")).toBe(false);
    expect(SCAN_TOKEN_RE.test("C8:../../etc")).toBe(false);
    expect(SCAN_TOKEN_RE.test("")).toBe(false);
  });
  it("normalise le code manuel à 6 chiffres", () => {
    expect(normalizeShortCode("123 456")).toBe("123456");
    expect(normalizeShortCode("12345")).toBeNull();
    expect(normalizeShortCode("1234567")).toBeNull();
    expect(normalizeShortCode(undefined)).toBeNull();
  });
  it("valide le format des secrets", () => {
    expect(ACCESS_SECRET_RE.test("A".repeat(43))).toBe(true);
    expect(ACCESS_SECRET_RE.test("court")).toBe(false);
  });
});

describe("messages d'erreur", () => {
  it("traduit les codes renvoyés par la base", () => {
    expect(errorCode("cooldown")).toBe("cooldown");
    expect(errorCode("ERROR: forbidden")).toBe("forbidden");
    expect(frenchError("reward_not_available")).toMatch(/plus disponible/);
    expect(frenchError("inconnu")).toMatch(/Rien n'a été enregistré/);
  });
});

import { csvCell, toCsv } from "@/lib/csv";
describe("export CSV", () => {
  it("neutralise les formules et échappe les séparateurs", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+33")).toBe("'+33");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@SUM")).toBe("'@SUM");
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a"], [[1]])).toBe("﻿a\r\n1\r\n");
  });
});
