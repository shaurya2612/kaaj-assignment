/** Three-step workflow overview for the landing page. */

const STEPS = [
  {
    number: '01',
    title: 'A lender’s policy is read and checked by a person',
    body: 'Upload a lender PDF; rules are drafted in plain words with every sentence quoted, and a reviewer approves or edits them before publishing.',
  },
  {
    number: '02',
    title: 'A business answers a few questions',
    body: 'Enter the core business profile once and start a loan request. Lender-specific questions wait until they can change an outcome.',
  },
  {
    number: '03',
    title: 'Every lender gives an answer with its reasons',
    body: 'All published lenders are checked in parallel, returning eligibility, the best program, a 0–100 fit score, and the rule and quote behind each criterion.',
  },
] as const;

export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works-heading" className="space-y-8 border-t pt-14 sm:pt-16">
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wider text-primary uppercase">How it works</p>
        <h2 id="how-it-works-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          From lender PDF to clear match results in three steps
        </h2>
      </div>
      <ol className="grid gap-6 md:grid-cols-3">
        {STEPS.map((step) => (
          <li key={step.number} className="space-y-2 rounded-xl border bg-card p-6">
            <p className="text-sm font-semibold text-primary tabular-nums">{step.number}</p>
            <h3 className="text-base font-semibold tracking-tight">{step.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
