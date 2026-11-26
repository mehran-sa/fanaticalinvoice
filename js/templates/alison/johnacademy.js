/**
 * John Academy Alison. Matched to Word's own PDF of "Q3 - Q4 2024 and Q 2025
 * Payment Invoice for Alison from John Academy" (# 2025051203, one line) and
 * to "Q2 2026 Invoice for Alison from John Academy.docx" (# 2026081102, two
 * lines and a total). US Letter, Times New Roman.
 *
 * The company top left with its e-mail as a link; "INVOICE" and the number
 * top right; the dates; Bill To, with the country set apart as Word has it;
 * a grey Balance Due bar; a black-headed Description / Amount table, ending
 * in "Total remaining payable amount" only when there is more than one line
 * (with one line the total would repeat it) and the Net payable total section
 * is shown; Notes with the bank details, 36.9pt below the table and never
 * above 393.4pt.
 *
 * Amounts are written without thousands separators ("€ 23114.30"), as in the
 * Word PDF. Sizes and positions are checked against that PDF word by word.
 */

import { alisonTemplate, renderPage, el, esc, or, money, formatDate, adjustmentRows, FONTS, LETTER } from "./kit.js";

const MUTED = "#767676";
const TEXT = "#333333";
const LINK = "color:#0460C1;text-decoration:underline";
const amount = value => money(value, { space: true, group: false });

function layout(ctx) {
  const { company, client, invoice, totals } = ctx;
  const date = d => formatDate(d, "DD MMM YYYY");

  const companyBlock = `<div style="font-size:10pt;line-height:11.55pt;color:${TEXT}">` +
    `<div style="font-weight:700;line-height:11.7pt">${or(company.name, "Your company")}</div>` +
    [...company.address, ...(company.phone ? [company.phone] : [])].map(l => `<div>${esc(l)}</div>`).join("") +
    (company.email ? `<div style="${LINK}">${esc(company.email)}</div>` : "") + `</div>`;

  // Word sets the country (the address's last line) apart: 4.1pt lower and
  // in line with "Bill To", not with the street lines.
  const street = client.address.length > 1 ? client.address.slice(0, -1) : client.address;
  const country = client.address.length > 1 ? client.address[client.address.length - 1] : "";
  const clientBlock = `<div style="font-size:10pt;line-height:16pt;letter-spacing:-0.34pt;color:${MUTED}">Bill To:</div>` +
    `<div style="font-size:10pt;line-height:16pt;font-weight:700;color:${TEXT}">${or(client.name, "Client")}</div>` +
    `<div style="margin-top:2.4pt;font-size:10pt;line-height:11.55pt;margin-left:-2pt">${street.map(esc).join("<br>")}</div>` +
    (country ? `<div style="margin-top:4.1pt;font-size:10pt;line-height:11.55pt">${esc(country)}</div>` : "") +
    (client.email ? `<div style="margin-top:${country ? 0.3 : 4.4}pt;font-size:10pt;line-height:11.5pt;${LINK}">${esc(client.email)}</div>` : "");

  const B = "0.5pt solid #000";
  const PAD = 1.1; // Word sets the row text 1.1pt below the top of the cell
  const extra = adjustmentRows(ctx);
  const row = (label, value, bold) => `<tr style="height:22.3pt;${bold ? "font-weight:700;" : ""}"><td style="border:${B};padding:${PAD}pt 0 0 3.3pt">${esc(label)}</td>` +
    `<td class="c" style="border:${B};padding-top:${PAD}pt;color:${TEXT};white-space:nowrap">${esc(amount(value))}</td></tr>`;
  const table = `<table style="width:537.6pt;font-size:11pt;line-height:12.2pt"><colgroup><col style="width:445.6pt"><col style="width:92pt"></colgroup>` +
    `<tr style="height:27.1pt;background:#000;color:#fff;font-weight:700"><td class="c" style="padding-top:4.1pt;font-size:12pt;line-height:13.8pt;border-right:0.5pt solid #fff">Description</td><td class="c" style="padding-top:4.5pt;font-size:12pt;line-height:13.3pt">Amount</td></tr>` +
    ctx.items.map(item => row(item.description, item.amount, false)).join("") +
    (extra.length ? row("Subtotal", totals.subtotal) + extra.map(([l, v]) => row(l, v)).join("") : "") +
    ((ctx.items.length > 1 || extra.length) && ctx.sections.totalRow !== false ? row("Total remaining payable amount", totals.total, true) : "") + `</table>`;

  const notes = `<div style="font-size:10pt;line-height:17pt;margin-bottom:2.7pt;color:${MUTED}">Notes:</div>` +
    `<div style="font-size:10pt">` + [...ctx.notes, ...(ctx.notes.length && ctx.payment.length ? [""] : []), ...ctx.payment]
      .map(l => (l ? `<div style="line-height:11.5pt">${esc(l)}</div>` : `<div style="height:11.5pt"></div>`)).join("") + `</div>`;

  return renderPage([
    { y: 23.1, items: [
      el(427.1, 23.1, "INVOICE", { w: 180.9, css: "font-size:28.5pt;line-height:31.6pt;color:#393939;text-align:center" }),
      el(48.7, 24.9, companyBlock, { w: 360 }),
      el(493.3, 58.1, "# " + esc(invoice.number), { css: `font-size:12pt;line-height:13.8pt;color:${MUTED};white-space:nowrap` })
    ] },
    { y: 108, items: [
      el(414.5, 108.8, "Date:", { css: `font-size:10pt;line-height:11.1pt;color:${MUTED}` }),
      el(488.7, 108.9, esc(date(invoice.date)), { css: "font-size:11.5pt;line-height:12.7pt;white-space:nowrap" }),
      el(414.5, 132.1, "Due Date:", { css: `font-size:10pt;line-height:11.1pt;color:${MUTED};word-spacing:1.6pt;white-space:nowrap` }),
      el(488.7, 134.4, esc(date(invoice.due)), { css: "font-size:11.5pt;line-height:12.7pt;white-space:nowrap" }),
      el(46, 119.5, clientBlock, { w: 330 }),
      el(332.2, 150, "", { w: 268.8, css: "height:24.6pt;background:#F4F4F4;border-radius:2pt" }),
      el(387.3, 155.2, "Balance Due:", { css: `font-size:11.5pt;line-height:12.7pt;font-weight:700;color:${TEXT};letter-spacing:0.2pt;word-spacing:4pt;white-space:nowrap` }),
      el(511.8, 157.7, esc(amount(totals.total)), { css: `font-size:11.5pt;line-height:12.7pt;font-weight:700;color:${TEXT};white-space:nowrap` })
    ] },
    { y: 285.1, items: [el(36.3, 285.1, table, { css: "padding-bottom:36.9pt" })] },
    { y: 393.4, items: [el(48.7, 393.4, notes, { w: 540 })] }
  ], { ...LETTER, font: FONTS.times });
}

export default alisonTemplate({
  id: "alison-johnacademy",
  name: "John Academy",
  description: "John Academy invoice to Alison: grey Balance Due bar, black-headed table ending in \"Total remaining payable amount\" (optional), Notes with bank details.",
  paper: LETTER.paper,
  fontStack: "Times New Roman",
  layout,
  // "Total remaining payable amount" can be hidden: Net payable total, under
  // Show or hide sections.
  capabilities: { netPayableRow: true },
  // The academy's company, bank and PayPal details are kept encrypted in
  // js/secure/vault.js and filled in after the master password is entered.
  brand: {}
});
