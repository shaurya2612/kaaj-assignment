/**
 * "Add a requirement" for an unmapped sentence: pick the question it's about (or add one), what the
 * answer must be, how strict it is and which program it belongs to (D-050). Changing the question
 * clears the answer, and the requirement is previewed as it will read (D-054). A new question is
 * checked before it's saved, and a refusal is shown here with what to do next (D-055).
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Clause, FieldReview, Program } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { AnswerInputs } from './answer-inputs';
import { NewFieldInputs } from './new-field-inputs';
import { formProblem, previewOf, type NewRuleForm } from './new-rule';
import { PlacementInputs } from './placement-inputs';
import { QuestionSelect } from './question-select';
import { QuestionReview } from './question-review';
import { RulePreview } from './rule-text';

const NO_ANSWER = { check: null, number: Number.NaN, codes: [] };
const EMPTY: NewRuleForm = {
  fieldKey: null,
  newField: { label: '', question: '', inputType: 'number', group: 'business' },
  ...NO_ANSWER,
  severity: 'hard',
  program: null,
  reviewerSource: '',
};

/** The check on a new question: its last answer, whether it's running, and how to respond. */
export type QuestionCheck = { review: FieldReview | null; checking: boolean; onClear: () => void; onAddAnyway: (form: NewRuleForm) => void };
/** `clause` is the sentence the rule is for, or null for a rule the reviewer adds themselves (D-059). */
type Props = { clause: Clause | null; programs: Program[]; catalog: Catalog; saving: boolean; check: QuestionCheck; onClose: () => void; onSubmit: (form: NewRuleForm) => void };

export function NewRuleDialog({ clause, programs, catalog, saving, check, onClose, onSubmit }: Props) {
  const [form, setForm] = useState<NewRuleForm>(EMPTY);
  const set = (part: Partial<NewRuleForm>) => (check.onClear(), setForm((f) => ({ ...f, ...part })));
  const field = form.fieldKey ? catalog.field(form.fieldKey) : { inputType: form.newField.inputType, unit: null };
  const problem = formProblem(form, catalog.fields, !clause);
  const preview = previewOf(form, clause, catalog.vocab);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add a policy rule</DialogTitle>
          <DialogDescription>
            {clause
              ? `The rule the system will check for this sentence from the policy: “${clause.source?.quote ?? clause.term}”`
              : 'A rule you add yourself, not from a sentence in the policy PDF. Say where it comes from, so others can check it.'}
          </DialogDescription>
        </DialogHeader>
        <form id="new-rule" className="space-y-4" onSubmit={(e) => (e.preventDefault(), !problem && onSubmit(form))}>
          {!clause && (
            <div className="space-y-1.5">
              <Label htmlFor="nr-source">Where does this rule come from?</Label>
              <Textarea id="nr-source" rows={2} value={form.reviewerSource} onChange={(e) => set({ reviewerSource: e.target.value })} placeholder="e.g. Lender’s email of 3 Dec: startups need 2 years in business." />
            </div>
          )}
          <QuestionSelect value={form.fieldKey} catalog={catalog} onChange={(fieldKey) => set({ fieldKey, ...NO_ANSWER })} />
          {form.fieldKey === null && (
            <NewFieldInputs
              value={form.newField}
              onChange={(newField) => set({ newField, ...(newField.inputType !== form.newField.inputType ? NO_ANSWER : {}) })}
            />
          )}
          <AnswerInputs {...form} field={field} options={form.fieldKey ? (catalog.options(form.fieldKey) ?? []) : []} onChange={set} />
          <PlacementInputs severity={form.severity} program={form.program} programs={programs} onChange={set} />
          {preview && <RulePreview {...preview} programName={programs.find((p) => p.key === form.program)?.name} />}
          {problem && form.check && <p className="text-sm text-flag">{problem}</p>}
          {check.review && (
            <QuestionReview
              review={check.review}
              onUseSuggestion={(w) => set({ newField: { ...form.newField, label: w.label, question: w.question } })}
              onUseExisting={(key) => set({ fieldKey: key, ...NO_ANSWER })}
              onAddAnyway={() => check.onAddAnyway(form)}
            />
          )}
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="new-rule" disabled={!!problem || saving || check.checking}>
            {check.checking ? 'Checking the question…' : 'Add policy rule'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
