/** The same persisted draft is always issued on retries. Never save again to retry a PDF. */
export type InvoiceCreationResult = { success?: string; error?: string; invoiceId?: string; invoiceNumber?: string; customerId?: string; recoveryRequired?: boolean };

export async function completeInvoiceCreation({ formData, savedInvoiceId, save, issue, onSaved }: {
  formData: FormData;
  savedInvoiceId: string | null;
  save: (data: FormData) => Promise<InvoiceCreationResult>;
  issue: (data: FormData) => Promise<InvoiceCreationResult>;
  onSaved: (id: string) => void;
}): Promise<InvoiceCreationResult> {
  let id = savedInvoiceId;
  if (!id) {
    const result = await save(formData);
    if (result.error || !result.invoiceId) return result;
    id = result.invoiceId;
    onSaved(id);
  }
  const request = new FormData();
  request.set("id", id);
  const book = formData.get("buchhaltung_id");
  if (book) request.set("buchhaltung_id", book);
  return issue(request);
}
