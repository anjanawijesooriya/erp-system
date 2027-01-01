"use client";

import JsBarcode from "jsbarcode";

export interface LabelItem {
  name: string;
  price: number;
  barcodeValue: string;
  quantity: number;
}

export type LabelFormat = "a4" | "thermal";

function escHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Renders a barcode to a standalone SVG markup string via a detached DOM node. */
function renderBarcodeSvg(value: string): string {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  try {
    JsBarcode(svg, value, { format: "CODE128", displayValue: false, margin: 0, height: 36, width: 1.6 });
  } catch {
    // Non-encodable value (e.g. empty SKU) — leave the SVG blank rather than failing the whole print.
    return "";
  }
  return svg.outerHTML;
}

function labelCell(item: LabelItem, format: LabelFormat): string {
  const barcodeSvg = renderBarcodeSvg(item.barcodeValue);
  return `
    <div class="label">
      <p class="label-name">${escHtml(item.name)}</p>
      <div class="label-barcode">${barcodeSvg}</div>
      <p class="label-code">${escHtml(item.barcodeValue)}</p>
      <p class="label-price">${item.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
    </div>`;
}

/** Builds a printable sheet of barcode labels — either a grid for A4 sticker sheets, or one-up for a thermal label roll. */
export function buildLabelSheetHtml(items: LabelItem[], format: LabelFormat): string {
  const cells = items.flatMap((item) => Array.from({ length: Math.max(1, item.quantity) }, () => labelCell(item, format))).join("");

  const pageStyle =
    format === "a4"
      ? `
    @page { size: A4; margin: 10mm; }
    .sheet { display: flex; flex-wrap: wrap; gap: 3mm; }
    .label { width: 63mm; height: 33mm; }`
      : `
    @page { size: 50mm 25mm; margin: 0; }
    .sheet { display: block; }
    .label { width: 50mm; height: 25mm; page-break-after: always; }`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Barcode labels</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; background: #fff; color: #111; }
    .label {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1mm;
      border: 1px dashed #ddd;
      padding: 1.5mm;
      overflow: hidden;
    }
    .label-name { font-size: 9px; font-weight: 700; text-align: center; line-height: 1.1; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .label-barcode { width: 90%; }
    .label-barcode svg { width: 100%; height: auto; display: block; }
    .label-code { font-size: 7px; letter-spacing: 0.05em; color: #333; }
    .label-price { font-size: 11px; font-weight: 700; }
    @media print {
      .label { border: none; }
    }
    ${pageStyle}
  </style>
</head>
<body>
  <div class="sheet">${cells}</div>
</body>
</html>`;
}

/**
 * Opens a popup window, writes the label-sheet HTML, and triggers print once the
 * window has actually finished loading.
 */
export function printLabelSheetHtml(html: string): boolean {
  const w = window.open("", "_blank", "width=500,height=700");
  if (!w) return false;

  w.document.write(html);
  w.document.close();

  const triggerPrint = () => {
    w.focus();
    w.print();
  };

  if (w.document.readyState === "complete") {
    setTimeout(triggerPrint, 150);
  } else {
    w.addEventListener("load", () => setTimeout(triggerPrint, 150));
  }

  return true;
}
