import assert from "node:assert/strict";
import test from "node:test";
import { completeInvoiceCreation } from "../src/lib/invoice-creation";

test("direct issue saves once, then passes the confirmed draft and accounting scope to the existing issuer", async () => {
  const calls: string[] = [];
  const formData = new FormData();
  formData.set("buchhaltung_id", "swiss-book");
  const result = await completeInvoiceCreation({
    formData, savedInvoiceId: null,
    save: async (data) => { assert.equal(data, formData); calls.push("save"); return { invoiceId: "draft-1" }; },
    onSaved: (id) => { assert.equal(id, "draft-1"); calls.push("confirmed"); },
    issue: async (data) => { assert.equal(data.get("id"), "draft-1"); assert.equal(data.get("buchhaltung_id"), "swiss-book"); calls.push("issue"); return { success: "Ausgestellt", invoiceId: "draft-1" }; }
  });
  assert.deepEqual(calls, ["save", "confirmed", "issue"]);
  assert.equal(result.invoiceId, "draft-1");
});

test("a rejected or partially persisted save never starts issuance", async () => {
  for (const failure of [{ error: "Ungültiger Empfänger", customerId: "existing" }, { error: "Positionen fehlen", invoiceId: "partial", recoveryRequired: true }]) {
    const result = await completeInvoiceCreation({
      formData: new FormData(), savedInvoiceId: null,
      save: async () => failure,
      issue: async () => { assert.fail("Must not issue after failed persistence"); },
      onSaved: () => assert.fail("Must not mark partial persistence as confirmed")
    });
    assert.equal(result, failure);
  }
});

test("a lost save response never starts issuance", async () => {
  await assert.rejects(completeInvoiceCreation({
    formData: new FormData(), savedInvoiceId: null,
    save: async () => { throw new Error("timeout"); },
    issue: async () => { assert.fail("Cannot issue an unconfirmed save"); },
    onSaved: () => assert.fail("No confirmed draft exists")
  }), /timeout/);
});

test("lost issue responses retry the same draft without saving again", async () => {
  let saves = 0, issues = 0;
  let savedInvoiceId: string | null = null;
  const args = {
    formData: new FormData(),
    save: async () => { saves++; return { invoiceId: "same-draft" }; },
    onSaved: (id: string) => { savedInvoiceId = id; },
    issue: async (data: FormData) => {
      issues++; assert.equal(data.get("id"), "same-draft");
      if (issues === 1) throw new Error("response lost after commit");
      return { success: "Bereits ausgestellt", invoiceId: "same-draft" };
    }
  };
  await assert.rejects(completeInvoiceCreation({ ...args, savedInvoiceId }), /response lost/);
  const result = await completeInvoiceCreation({ ...args, savedInvoiceId });
  assert.equal(saves, 1); assert.equal(issues, 2); assert.equal(result.invoiceId, "same-draft");
});

test("an issuing validation error retains the confirmed draft for a safe retry", async () => {
  let confirmed: string | null = null;
  const result = await completeInvoiceCreation({
    formData: new FormData(), savedInvoiceId: null,
    save: async () => ({ invoiceId: "saved" }),
    onSaved: (id) => { confirmed = id; },
    issue: async () => ({ error: "Bankdaten fehlen" })
  });
  assert.equal(confirmed, "saved"); assert.equal(result.error, "Bankdaten fehlen");
});
