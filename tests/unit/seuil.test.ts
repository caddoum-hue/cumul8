import { describe, expect, it } from "vitest";
import { effetSeuil } from "@/lib/seuil";

describe("effet d'un nouveau nombre de tampons", () => {
  it("compte les clients et les cadeaux débloqués", () => {
    expect(effetSeuil({ "3": 4, "5": 2, "9": 1 }, 5)).toEqual({ clients: 3, cadeaux: 3 });
    expect(effetSeuil({ "9": 2 }, 4)).toEqual({ clients: 2, cadeaux: 4 });
    expect(effetSeuil({ "3": 4 }, 10)).toEqual({ clients: 0, cadeaux: 0 });
  });
});
