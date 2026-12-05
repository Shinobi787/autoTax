import fs from "node:fs";
const categories = [
  "Recipient GSTIN discrepancy",
  "Duplicate document reference",
  "Invoice amount inconsistency",
  "Missing required information",
  "Uncertain classification",
  "Conflicting customer records",
  "Insufficient evidence",
  "Unclassified validation failure",
];
const names = [
  "Fable Industrial Supplies",
  "Cloudleaf Components",
  "Mossbridge Logistics",
  "Paperkite Electricals",
  "Copperfern Exports",
  "Lanternwheel Manufacturing",
  "Pebblebay Trading",
  "Willowbyte Services",
];
const invoices = Array.from({ length: 32 }, (_, n) => {
  const k = n % 8,
    id = `SYN-2026-${2048 + n}`,
    taxablePaise = 15000000 + n * 125000,
    cgstPaise = (taxablePaise * 9) / 100,
    sgstPaise = cgstPaise,
    total = taxablePaise + cgstPaise + sgstPaise;
  const correct = {
    gstin: `27SYNTH${String(1000 + n)}X1ZA`,
    legalName: `${names[n % 8]} (Fictional)`,
    placeOfSupply: "27",
    classification: "8481",
    totalPaise: String(total),
    documentReference: id,
  };
  const submitted = { ...correct };
  if (k === 0) submitted.gstin = correct.gstin.slice(0, -1) + "B";
  if (k === 1) submitted.documentReference = "SYN-REGISTERED-001";
  if (k === 2) submitted.totalPaise = String(total + 10000);
  if (k === 3) submitted.legalName = "";
  if (k === 4) submitted.classification = "UNKNOWN";
  if (k === 5) submitted.gstin = correct.gstin.slice(0, -1) + "C";
  if (k === 6) submitted.gstin = "";
  const master = {
    id: "E02",
    title: "Customer master record",
    source: "Synthetic customer directory",
    values: correct,
    note: "Fictional source record for this exercise. Not a taxpayer registry.",
  };
  const masters =
    k === 6
      ? []
      : k === 5
        ? [
            master,
            {
              ...master,
              id: "E04",
              title: "Conflicting branch master",
              values: { ...correct, gstin: correct.gstin.slice(0, -1) + "D" },
            },
          ]
        : [master];
  const validationResponse = {
    code: `SIM-${String(k + 1).padStart(3, "0")}`,
    message:
      categories[k] +
      ". Simulated business validation; not a government response.",
  };
  const evidence = [
    {
      id: "E01",
      title: "Original submitted invoice",
      source: "Synthetic ERP fixture",
      values: submitted,
      note: "Read-only original invoice. All identifiers and businesses are fictional.",
    },
    ...masters,
    {
      id: "E03",
      title: "Original validation response",
      source: "TaxResolve simulator",
      values: {},
      note: JSON.stringify(validationResponse),
    },
  ];
  return {
    id,
    customer: correct.legalName,
    date: `2026-12-${String(1 + (n % 4)).padStart(2, "0")}`,
    amountPaise: Number(submitted.totalPaise),
    taxablePaise,
    cgstPaise,
    sgstPaise,
    submitted,
    masters,
    validationResponse,
    category: categories[k],
    owner: ["Demo reviewer", "Tax specialist", "Operations analyst"][n % 3],
    status: "Open",
    evidence,
    auditHistory: [],
  };
});
fs.mkdirSync("src/data", { recursive: true });
fs.writeFileSync("src/data/invoices.json", JSON.stringify(invoices, null, 2));
fs.writeFileSync(
  "src/data/evaluation.json",
  JSON.stringify(
    invoices.map((i, n) => ({
      invoiceId: i.id,
      expectedStatus: [0, 2, 3].includes(n % 8)
        ? "ready_for_review"
        : "escalate",
      expectedFields:
        n % 8 === 0
          ? ["gstin"]
          : n % 8 === 2
            ? ["totalPaise"]
            : n % 8 === 3
              ? ["legalName"]
              : [],
    })),
    null,
    2,
  ),
);
