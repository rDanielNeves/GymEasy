interface HowToProps {
  readonly steps: readonly string[];
}

/** Bloco "Como usar" recolhível, com 2 a 4 passos curtos. */
export function HowTo({ steps }: HowToProps) {
  return (
    <details className="howto">
      <summary>Como usar</summary>
      <ol>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </details>
  );
}
