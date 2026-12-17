import { WorkspaceAccess } from "@/components/WorkspaceAccess";
import "../dashboards.css";

export const metadata = { title: "Case manager dashboard | Evidence Mapper", robots: { index: false } };

export default function ManagerPage() {
  return <WorkspaceAccess dashboard="manager" />;
}
