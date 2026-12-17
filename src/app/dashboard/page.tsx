import { WorkspaceAccess } from "@/components/WorkspaceAccess";
import "../dashboards.css";

export const metadata = { title: "Applicant dashboard | Evidence Mapper", robots: { index: false } };

export default function ApplicantPage() {
  return <WorkspaceAccess dashboard="client" />;
}
