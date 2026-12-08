interface OnboardingProps {
  readonly onFinish: () => void;
}

const FIRST_STEPS = [
  "Crie um treino em Treinos, escolhendo o grupo muscular e os exercícios.",
  "Inicie uma sessão e registre repetições e carga de cada série.",
  "Use o timer de descanso entre as séries.",
  "Acompanhe sua evolução em Medidas e no Histórico.",
];

/** Tela de primeiros passos, exibida na primeira abertura. */
export function Onboarding({ onFinish }: OnboardingProps) {
  return (
    <section className="onboarding" aria-labelledby="onboarding-title">
      <h2 id="onboarding-title">Bem-vindo ao GymEasy</h2>
      <p className="muted">Acompanhe seus treinos em quatro passos:</p>
      <ol>
        {FIRST_STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="hint">Tudo o que você registrar fica salvo na sua conta.</p>
      <button type="button" onClick={onFinish}>
        Começar
      </button>
    </section>
  );
}
