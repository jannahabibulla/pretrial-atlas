import { pdf } from "@react-pdf/renderer";
import { ReportDocument, type ReportInput } from "./ReportDocument";

export async function renderReportPdf(input: ReportInput) {
  return pdf(<ReportDocument {...input} />).toBlob();
}
