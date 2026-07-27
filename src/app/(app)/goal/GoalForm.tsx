"use client";

import { useActionState } from "react";
import { updateGoalSettings, type GoalFormState } from "./actions";

type Props = {
  defaults: {
    currentSavings: number;
    currentPortfolioValue: number;
    monthlyContribution: number;
    targetAmountLow: number;
    targetAmountHigh: number;
    targetDate: string;
    expectedAnnualReturnPct: number;
    cashInterestRatePct: number;
    inflationAssumptionPct: number;
    investmentFeesPct: number;
    estimatedTaxPct: number;
  };
};

const initialState: GoalFormState = {};

function Field({
  label,
  name,
  defaultValue,
  step = "0.01",
  type = "number",
  suffix,
}: {
  label: string;
  name: string;
  defaultValue: string | number;
  step?: string;
  type?: string;
  suffix?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-xs font-medium text-text-secondary">
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={type}
          step={step}
          defaultValue={defaultValue}
          required
          className="w-full rounded-md border border-border-subtle bg-bg-inset px-3 py-2 text-sm text-text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-muted">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

export default function GoalForm({ defaults }: Props) {
  const [state, formAction, pending] = useActionState(updateGoalSettings, initialState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      <Field label="Current savings (cash)" name="currentSavings" defaultValue={defaults.currentSavings} suffix="EUR" />
      <Field
        label="Current portfolio value"
        name="currentPortfolioValue"
        defaultValue={defaults.currentPortfolioValue}
        suffix="EUR"
      />
      <Field
        label="Monthly contribution"
        name="monthlyContribution"
        defaultValue={defaults.monthlyContribution}
        suffix="EUR"
      />
      <Field label="Target minimum" name="targetAmountLow" defaultValue={defaults.targetAmountLow} suffix="EUR" />
      <Field label="Target maximum" name="targetAmountHigh" defaultValue={defaults.targetAmountHigh} suffix="EUR" />
      <Field label="Target date" name="targetDate" type="date" defaultValue={defaults.targetDate} />
      <Field
        label="Expected annual return"
        name="expectedAnnualReturnPct"
        defaultValue={defaults.expectedAnnualReturnPct}
        suffix="%/yr"
      />
      <Field
        label="Cash interest rate"
        name="cashInterestRatePct"
        defaultValue={defaults.cashInterestRatePct}
        suffix="%/yr"
      />
      <Field
        label="Inflation assumption"
        name="inflationAssumptionPct"
        defaultValue={defaults.inflationAssumptionPct}
        suffix="%/yr"
      />
      <Field
        label="Investment fees"
        name="investmentFeesPct"
        defaultValue={defaults.investmentFeesPct}
        suffix="%/yr"
      />
      <Field
        label="Estimated tax drag"
        name="estimatedTaxPct"
        defaultValue={defaults.estimatedTaxPct}
        suffix="%/yr"
      />
      <div className="flex items-end">
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg-base transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save & recalculate"}
        </button>
      </div>
      {state.error && (
        <p className="col-span-full rounded-md border border-negative/30 bg-negative-muted px-3 py-2 text-sm text-negative">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="col-span-full rounded-md border border-positive/30 bg-positive-muted px-3 py-2 text-sm text-positive">
          Saved.
        </p>
      )}
    </form>
  );
}
