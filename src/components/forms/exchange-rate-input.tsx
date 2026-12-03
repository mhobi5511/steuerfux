"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function ExchangeRateInput({
  dateName,
  rateName = "exchange_rate",
  manualName = "exchange_rate_manual",
  fallbackRate,
  defaultRate = 1,
  label = "Wechselkurs CHF -> EUR",
  hint,
  onRateChange
}: {
  dateName: string;
  rateName?: string;
  manualName?: string;
  fallbackRate: number;
  defaultRate?: number;
  label?: string;
  hint?: string;
  onRateChange?: (rate: number) => void;
}) {
  const [rate, setRate] = useState(defaultRate);
  const [warning, setWarning] = useState<string | null>(null);
  const [manual, setManual] = useState(defaultRate !== 1);
  const [pending, startTransition] = useTransition();
  useEffect(() => { onRateChange?.(rate); }, [rate, onRateChange]);

  async function loadRate() {
    const input = document.querySelector<HTMLInputElement>(`input[name="${dateName}"]`);
    const date = (input?.value ?? "").split("T")[0] ?? "";

    startTransition(async () => {
      try {
        const params = new URLSearchParams({ date, fallback: String(fallbackRate) });
        const response = await fetch(`/api/exchange-rate?${params.toString()}`);
        const data = (await response.json()) as {
          rate?: number;
          warning?: string;
          error?: string;
          manualRequired?: boolean;
        };

        if (!response.ok || typeof data.rate !== "number") {
          setWarning(data.error ?? "Wechselkurs konnte nicht geladen werden.");
          return;
        }

        setRate(data.rate || fallbackRate || 1);
        setManual(Boolean(data.manualRequired));
        setWarning(data.warning ?? null);
      } catch {
        setWarning("Wechselkurs konnte nicht geladen werden. Die Eingabe bleibt erhalten.");
      }
    });
  }

  return (
    <div className="grid min-w-0 gap-3">
      <Field label={label} hint={hint}>
        <Input
          name={rateName}
          type="number"
          step="0.00001"
          value={rate}
          onChange={(event) => {
            setRate(Number(event.target.value));
            setManual(true);
          }}
        />
      </Field>
      <input name={manualName} type="hidden" value={manual ? "true" : "false"} />
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="secondary" onClick={loadRate} disabled={pending}>
          {pending ? "Kurs wird geladen..." : "Kurs laden"}
        </Button>
      </div>
      {warning ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          {warning}
        </div>
      ) : null}
    </div>
  );
}
