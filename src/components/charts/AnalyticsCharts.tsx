import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Issue, PublicIssue, PublicProject } from '../../types';
import { formatPkr, ISSUE_STATUS_LABELS } from '../../utils/format';
import { Card } from '../ui';

const PIE_COLORS = ['#123D32', '#247A60', '#D6B36A', '#2563EB', '#63736B', '#B45309'];

export function IssuesByCategoryChart({ issues }: { issues: Array<Issue | PublicIssue> }) {
  const counts = new Map<string, number>();
  for (const i of issues) {
    counts.set(i.category, (counts.get(i.category) ?? 0) + 1);
  }
  const data = Array.from(counts.entries()).map(([name, count]) => ({ name, count }));

  return (
    <Card className="p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-civic-text">Issues by Category</h3>
      <p className="text-xs text-civic-muted mt-0.5 mb-3">Derived from live register records</p>
      {data.length ? (
        <div className="h-56 w-full" role="img" aria-label="Bar chart showing issues grouped by category">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E0E7E1" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#63736B' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#63736B' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #E0E7E1',
                  fontSize: 12,
                }}
              />
              <Bar dataKey="count" name="Issues" fill="#247A60" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-xs text-civic-muted py-12 text-center">No issues recorded yet.</p>
      )}
    </Card>
  );
}

export function IssuesByBlockChart({ issues }: { issues: Array<Issue | PublicIssue> }) {
  const blocks = ['A', 'B', 'C', 'D'];
  const data = blocks.map((b) => ({
    block: `Block ${b}`,
    issues: issues.filter((i) => i.blockId === b).length,
  }));

  return (
    <Card className="p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-civic-text">Issues by Block</h3>
      <p className="text-xs text-civic-muted mt-0.5 mb-3">Distribution across Model Town</p>
      <div className="h-56 w-full" role="img" aria-label="Bar chart showing issues grouped by block">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E0E7E1" />
            <XAxis dataKey="block" tick={{ fontSize: 11, fill: '#63736B' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#63736B' }} />
            <Tooltip
              contentStyle={{
                borderRadius: 10,
                border: '1px solid #E0E7E1',
                fontSize: 12,
              }}
            />
            <Bar dataKey="issues" name="Issues" fill="#123D32" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function IssueStatusChart({ issues }: { issues: Array<Issue | PublicIssue> }) {
  const counts = new Map<string, number>();
  for (const i of issues) {
    const label = ISSUE_STATUS_LABELS[i.status] || i.status;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const data = Array.from(counts.entries()).map(([name, value]) => ({ name, value }));

  return (
    <Card className="p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-civic-text">Issue Status Distribution</h3>
      <p className="text-xs text-civic-muted mt-0.5 mb-3">Current workflow stage snapshot</p>
      {data.length ? (
        <div className="h-56 w-full" role="img" aria-label="Pie chart showing issue status distribution">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={48}
                outerRadius={76}
                paddingAngle={3}
              >
                {data.map((_, idx) => (
                  <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #E0E7E1',
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-xs text-civic-muted py-12 text-center">No status records available.</p>
      )}
    </Card>
  );
}

export function FundingSourcesChart({ projects }: { projects: PublicProject[] }) {
  const citizen = projects.reduce((sum, p) => sum + p.financials.sourceBreakdown.citizen, 0);
  const csr = projects.reduce((sum, p) => sum + p.financials.sourceBreakdown.csr, 0);
  const government = projects.reduce((sum, p) => sum + p.financials.sourceBreakdown.government, 0);
  const data = [
    { name: 'Citizen Receipts', value: citizen },
    { name: 'CSR Receipts', value: csr },
    { name: 'Government (Future)', value: government },
  ].filter((d) => d.value > 0);

  return (
    <Card className="p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-civic-text">Confirmed Funding Sources</h3>
      <p className="text-xs text-civic-muted mt-0.5 mb-3">
        Receipt-confirmed simulated totals only (excludes unconfirmed pledges)
      </p>
      {data.length ? (
        <div className="h-56 w-full" role="img" aria-label="Pie chart showing confirmed funding sources">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={48}
                outerRadius={76}
                paddingAngle={3}
              >
                {data.map((_, idx) => (
                  <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v) => formatPkr(Number(v ?? 0))}
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #E0E7E1',
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-xs text-civic-muted py-12 text-center">
          No verified receipts recorded yet.
        </p>
      )}
    </Card>
  );
}
