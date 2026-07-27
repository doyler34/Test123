"use client";

import { useActionState } from "react";
import { importHoldingsCsv, type CsvImportState } from "./actions";
import { CSV_TEMPLATE_HEADER } from "@/lib/csvTemplate";

const initialState: CsvImportState = {};

export default function CsvImportForm() {
  const [state, formAction, pending] = useActionState(importHoldingsCsv, initialState);
  const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(CSV_TEMPLATE_HEADER + "\n")}`;

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          name="file"
          accept=".csv,text/csv"
          required
          className="text-sm text-text-secondary file:mr-3 file:rounded-md file:border file:border-border-default file:bg-bg-inset file:px-3 file:py-1.5 file:text-sm file:text-text-secondary hover:file:border-accent"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border border-border-default px-3 py-1.5 text-sm text-text-secondary transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {pending ? "Importing…" : "Import CSV"}
        </button>
        <a href={templateHref} download="holdings-template.csv" className="text-xs text-accent hover:underline">
          Download CSV template
        </a>
      </div>
      {state.error && <p className="text-sm text-negative">{state.error}</p>}
      {typeof state.imported === "number" && (
        <p className="text-sm text-positive">Imported {state.imported} holding(s).</p>
      )}
      {state.skipped && state.skipped.length > 0 && (
        <div className="rounded-md border border-warning/30 bg-warning-muted p-3 text-xs text-warning">
          <p className="mb-1 font-medium">Skipped {state.skipped.length} row(s):</p>
          <ul className="space-y-0.5">
            {state.skipped.map((s) => (
              <li key={s.row}>Row {s.row}: {s.reason}</li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
