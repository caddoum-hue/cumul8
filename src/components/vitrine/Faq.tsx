export function Faq({ questions, titre = "Vos questions.", intro }: { questions: [string, string][]; titre?: string; intro?: React.ReactNode }) {
  return (
    <div className="v-faq">
      <div>
        <span className="v-kicker">FAQ</span>
        <h2>{titre}</h2>
        {intro && <p className="doux" style={{ marginTop: 16 }}>{intro}</p>}
      </div>
      <div className="v-faq-liste">
        {questions.map(([q, r]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{r}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
