import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import ComplianceReportingWorkspace from '../components/ComplianceReportingWorkspace';
import './ComplianceWorkspace.css';

function ComplianceWorkspace({ project, projects = [], projectsLoading }) {
  return (
    <main className="workspace-page compliance-page">
      <header className="compliance-page-heading workspace-photo-hero">
        <div>
          <span className="intelligence-eyebrow"><ShieldCheck size={13} aria-hidden="true" /> TECHNICAL &amp; COMPLIANCE</span>
          <h1>Compliance Workspace</h1>
          <p>Manage obligations, environmental records, inspections, evidence and corrective actions. Formal reports have their own page.</p>
        </div>
        <Link to="/reports/compliance">Open Compliance Reports <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </header>
      <ComplianceReportingWorkspace project={project} projects={projects} projectsLoading={projectsLoading} />
    </main>
  );
}

export default ComplianceWorkspace;
