/** Données structurées schema.org lues par les moteurs de recherche. Contenu fixe du site uniquement, jamais de saisie utilisateur. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
