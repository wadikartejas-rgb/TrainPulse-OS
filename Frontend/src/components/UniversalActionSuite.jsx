import React, { useState } from "react";
import { Download, FileSpreadsheet, LoaderCircle, Mail, Presentation, Sparkles, X } from "lucide-react";
import {
  downloadBatchReport,
  downloadDocument,
  generateBatchSummary,
  generateDocumentSummary,
} from "../services/api";

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function openPrintView(title, content) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) throw new Error("Allow pop-ups to open the print / Save as PDF view.");
  printWindow.document.open();
  printWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title><style>
    body{font:14px/1.6 Arial,sans-serif;color:#172033;margin:40px}
    h1{font-size:22px;border-bottom:1px solid #d5dbe5;padding-bottom:12px}
    pre{font:13px/1.6 Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere}
    @media print{body{margin:18mm}h1{break-after:avoid}}
  </style></head><body><h1>${escapeHtml(title)}</h1><pre>${escapeHtml(content)}</pre></body></html>`);
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => printWindow.print(), 200);
}

export default function UniversalActionSuite({
  title,
  content = "",
  token,
  batchId,
  batchName,
  onGenerate,
  onDownloadXlsx,
}) {
  const [summary, setSummary] = useState("");
  const [engine, setEngine] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [presenting, setPresenting] = useState(false);

  const displayContent = summary || content || "No content is available.";
  const mailContent = displayContent.length > 5000
    ? `${displayContent.slice(0, 5000)}\n\n[Draft content truncated; open the source document for the remainder.]`
    : displayContent;

  async function run(action, callback) {
    setBusy(action);
    setError("");
    try {
      await callback();
    } catch (requestError) {
      setError(requestError?.response?.data?.detail || requestError?.message || `Could not ${action.toLowerCase()}.`);
    } finally {
      setBusy("");
    }
  }

  async function generate() {
    const result = onGenerate
      ? await onGenerate()
      : batchId
        ? await generateBatchSummary(batchId, token)
        : await generateDocumentSummary(title, content, token);
    setSummary(result.summary);
    setEngine(result.engine || "local");
  }

  function downloadPdf() {
    openPrintView(title, displayContent);
  }

  return (
    <div className="mt-4 border-t border-white/[.06] pt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn2 !py-2" disabled={Boolean(busy)} onClick={() => run("Generate", generate)}>
          {busy === "Generate" ? <LoaderCircle size={13} className="animate-spin" /> : <Sparkles size={13} />}
          Generate
        </button>
        <button
          type="button"
          className="btn2 !py-2"
          disabled={Boolean(busy)}
          onClick={() => run("Download", () => onDownloadXlsx
            ? onDownloadXlsx()
            : batchId
              ? downloadBatchReport(batchId, token, batchName || title)
              : downloadDocument(title, displayContent, token))}
        >
          <FileSpreadsheet size={13} /> Download .xlsx
        </button>
        <button type="button" className="btn2 !py-2" disabled={Boolean(busy)} onClick={() => run("Download PDF", downloadPdf)}>
          <Download size={13} /> Download PDF
        </button>
        <a
          className="btn2 !py-2"
          href={`https://outlook.office.com/mail/deeplink/compose?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${mailContent}\n\n--\nDraft only. Review and attach any files before sending.`)}`}
          target="_blank"
          rel="noreferrer"
        >
          <Mail size={13} /> Mail draft
        </a>
        <button type="button" className="btn2 !py-2" onClick={() => setPresenting(true)}>
          <Presentation size={13} /> Present
        </button>
      </div>
      <p className="mt-2 text-[10px] text-slate-500">
        PDF opens the browser print dialog; choose Save as PDF. Generate may send this content to the configured AI provider.
      </p>
      {summary && <div className="mt-3 rounded-xl border border-cyan-300/10 bg-cyan-300/[.04] p-3"><p className="mb-1 text-[10px] uppercase tracking-wider text-cyan-300">{engine === "ai" ? "AI summary" : "Local extractive summary (AI not configured)"}</p><p className="whitespace-pre-wrap text-xs leading-5 text-slate-300">{summary}</p></div>}
      {error && <p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}
      {presenting && (
        <div className="fixed inset-0 z-[70] flex min-w-0 flex-col overflow-x-hidden bg-[#08111e] p-4 sm:p-12" role="dialog" aria-modal="true" aria-label={`${title} presentation`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <p className="eyebrow">TRAINPULSE OS · PRESENTATION MODE</p>
            <button type="button" onClick={() => setPresenting(false)} aria-label="Close presentation" className="btn2"><X size={15} /> Close</button>
          </div>
          <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-1 flex-col justify-center">
            <h2 className="break-words text-2xl font-semibold text-white sm:text-5xl">{title}</h2>
            <div className="mt-6 max-h-[60vh] overflow-y-auto whitespace-pre-wrap break-words text-sm leading-7 text-slate-300 sm:mt-8 sm:text-xl sm:leading-8">{displayContent}</div>
          </div>
          <p className="text-right text-xs text-slate-600">TrainPulse OS · Internal workspace</p>
        </div>
      )}
    </div>
  );
}
