"use client";

export type Contact = { email: string; phone: string; optin: boolean };

/** Email et téléphone facultatifs. L'accord pour les offres est séparé, jamais coché d'avance. */
export function Coordonnees({ prefixe, name, value, onChange }: { prefixe: string; name: string; value: Contact; onChange: (v: Contact) => void }) {
  return (
    <>
      <label htmlFor={`${prefixe}-email`}>Email (facultatif)</label>
      <input id={`${prefixe}-email`} type="email" inputMode="email" autoComplete="email" maxLength={254} value={value.email} onChange={(e) => onChange({ ...value, email: e.target.value })} />
      <label htmlFor={`${prefixe}-tel`}>Téléphone (facultatif)</label>
      <input id={`${prefixe}-tel`} type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={value.phone} onChange={(e) => onChange({ ...value, phone: e.target.value })} />
      {(value.email.trim() || value.phone.trim()) && (
        <label className="case" style={{ marginTop: 12, fontWeight: 500 }}>
          <input type="checkbox" checked={value.optin} onChange={(e) => onChange({ ...value, optin: e.target.checked })} />
          <span className="small">J’accepte de recevoir les offres de {name} par email ou téléphone (facultatif).</span>
        </label>
      )}
    </>
  );
}
