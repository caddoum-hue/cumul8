import { describe, it, expect, beforeAll } from "vitest";
import { newEstablishment, newUser, rpc, sql } from "./helpers";
import { loadTeam } from "@/lib/team";

describe("Équipe du gérant", () => {
  let owner: Awaited<ReturnType<typeof newUser>>;
  let staff: Awaited<ReturnType<typeof newUser>>;
  let est: { id: string; slug: string };

  beforeAll(async () => {
    owner = await newUser("gerant");
    staff = await newUser("employe");
    await sql("update public.profiles set display_name=$1 where id=$2", ["Kader", owner.id]);
    await sql("update public.profiles set display_name=$1 where id=$2", ["Sofia", staff.id]);
    est = await newEstablishment(owner.client);
    const token = await rpc<string>(owner.client, "create_invitation", { p_est: est.id, p_email: staff.email });
    await rpc(staff.client, "accept_invitation", { p_token: token });
  });

  it("l'ancienne jointure profiles(...) échoue : c'était la cause de la liste vide", async () => {
    const { error } = await owner.client.from("memberships").select("user_id, profiles(display_name)").eq("establishment_id", est.id);
    expect(error?.code).toBe("PGRST200");
  });

  it("le gérant voit toute son équipe avec les prénoms", async () => {
    const { members, error } = await loadTeam(owner.client, est.id);
    expect(error).toBeNull();
    expect(members.map((m) => [m.name, m.role, m.revoked_at])).toEqual([["Kader", "owner", null], ["Sofia", "staff", null]]);
  });

  it("après révocation, l'employé reste listé comme révoqué", async () => {
    await rpc(owner.client, "revoke_member", { p_est: est.id, p_user: staff.id });
    const { members } = await loadTeam(owner.client, est.id);
    const sofia = members.find((m) => m.user_id === staff.id)!;
    expect(sofia.name).toBe("Sofia");
    expect(sofia.revoked_at).not.toBeNull();
  });

  it("un employé ne voit que sa propre ligne, pas le reste de l'équipe", async () => {
    const { members } = await loadTeam(staff.client, est.id);
    expect(members.map((m) => m.user_id)).toEqual([staff.id]);
  });
});
