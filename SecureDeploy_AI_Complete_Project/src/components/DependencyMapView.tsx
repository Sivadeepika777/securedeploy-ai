import { AlertOctagon, AlertTriangle, CheckCircle2, FileCode, GitBranch, Package } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { DependencyNode, ScanRecord } from '../types';
import { SeverityText } from './SeverityBadge';

interface DependencyMapViewProps {
  scan: ScanRecord | null;
  onGoToScan: () => void;
  onOpenSbom: () => void;
}

export function DependencyMapView({ scan, onGoToScan, onOpenSbom }: DependencyMapViewProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Vulnerable' | 'Outdated' | 'Secure'>(
    'All'
  );

  const nodes = useMemo(() => scan?.dependencies || [], [scan]);

  const directNodes = useMemo(
    () =>
      nodes.filter(
        (n) => n.relationship === 'direct' && (statusFilter === 'All' || n.status === statusFilter)
      ),
    [nodes, statusFilter]
  );

  const selectedNode: DependencyNode | null = useMemo(() => {
    if (nodes.length === 0) return null;
    return nodes.find((n) => n.id === selectedNodeId) || directNodes[0] || nodes[0];
  }, [nodes, selectedNodeId, directNodes]);

  if (!scan) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0D1320]">
        <GitBranch className="mx-auto h-10 w-10 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
          No Dependency Map
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Scan a project containing package.json, requirements.txt, or pom.xml to inspect its
          dependency tree.
        </p>
        <button
          type="button"
          onClick={onGoToScan}
          className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
        >
          Scan Project
        </button>
      </div>
    );
  }

  const rootNode = nodes.find((n) => n.relationship === 'root');
  const layerNodes = nodes.filter((n) => n.relationship === 'layer');
  const transitiveByParent = (parentId: string) =>
    nodes.filter((n) => n.relationship === 'transitive' && n.parentId === parentId);

  const statusVisual = (status: DependencyNode['status']) => {
    if (status === 'Vulnerable') {
      return {
        border:
          'border-rose-500/50 bg-rose-500/10 text-rose-800 dark:text-rose-200',
        Icon: AlertOctagon,
        iconColor: 'text-rose-600 dark:text-rose-400',
      };
    }
    if (status === 'Outdated') {
      return {
        border:
          'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200',
        Icon: AlertTriangle,
        iconColor: 'text-amber-600 dark:text-amber-300',
      };
    }
    return {
      border:
        'border-emerald-500/40 bg-emerald-500/5 text-emerald-800 dark:text-emerald-200',
      Icon: CheckCircle2,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Dependency Map
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Visual supply-chain graph tracing packages from {scan.projectName} to transitive
            advisories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenSbom}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
          >
            <FileCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open SBOM Generator</span>
          </button>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#0D1320]">
            {(['All', 'Vulnerable', 'Outdated', 'Secure'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === filter
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Node Graph Canvas */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] lg:col-span-8">
          {rootNode && (
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => setSelectedNodeId(rootNode.id)}
                className={`rounded-lg border px-5 py-3 text-center transition-colors cursor-pointer ${
                  selectedNode?.id === rootNode.id
                    ? 'border-sky-500 bg-sky-500/15'
                    : 'border-slate-300 bg-slate-50 hover:border-slate-400 dark:border-slate-700 dark:bg-[#080B12] dark:hover:border-slate-500'
                }`}
              >
                <p className="text-[11px] text-sky-600 dark:text-sky-400">Application Root</p>
                <p className="mt-0.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {rootNode.name}
                </p>
              </button>
              <div className="h-6 w-px bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
            </div>
          )}

          {layerNodes.length > 0 ? (
            <div className="flex flex-col items-center">
              <div className="flex flex-wrap justify-center gap-4">
                {layerNodes.map((layer) => (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setSelectedNodeId(layer.id)}
                    className={`rounded-lg border px-4 py-2.5 text-center transition-colors cursor-pointer ${
                      selectedNode?.id === layer.id
                        ? 'border-sky-500 bg-sky-500/15'
                        : 'border-slate-300 bg-slate-50 hover:border-slate-400 dark:border-slate-700 dark:bg-[#080B12] dark:hover:border-slate-500'
                    }`}
                  >
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Dependency Layer
                    </p>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {layer.name}
                    </p>
                  </button>
                ))}
              </div>
              <div className="h-6 w-px bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
              <div className="h-px w-3/4 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
            </div>
          ) : (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-[#080B12] dark:text-slate-400">
              No package manifests (package.json, requirements.txt, or pom.xml) were present in this
              project.
            </div>
          )}

          {directNodes.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {directNodes.map((pkg) => {
                const vis = statusVisual(pkg.status);
                const Icon = vis.Icon;
                const children = transitiveByParent(pkg.id);
                const isSelected = selectedNode?.id === pkg.id;

                return (
                  <div
                    key={pkg.id}
                    className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#080B12]"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedNodeId(pkg.id)}
                      className={`flex w-full items-start justify-between gap-2 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                        isSelected ? 'ring-2 ring-sky-500 ' + vis.border : vis.border
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Package
                            className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-300"
                            aria-hidden="true"
                          />
                          <span className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-white">
                            {pkg.name}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          v{pkg.version} · {pkg.ecosystem}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <div className="flex items-center gap-1 text-[11px] font-semibold">
                          <Icon className={`h-3.5 w-3.5 ${vis.iconColor}`} aria-hidden="true" />
                          <span>{pkg.status}</span>
                        </div>
                        {pkg.severity && <SeverityText severity={pkg.severity} />}
                      </div>
                    </button>

                    {children.length > 0 && (
                      <div className="ml-4 space-y-2 border-l border-slate-300 pl-3 dark:border-slate-700">
                        {children.map((child) => {
                          const childVis = statusVisual(child.status);
                          const ChildIcon = childVis.Icon;
                          return (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => setSelectedNodeId(child.id)}
                              className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                selectedNode?.id === child.id
                                  ? 'ring-2 ring-sky-500 ' + childVis.border
                                  : childVis.border
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="font-mono font-medium text-slate-900 dark:text-white">
                                  {child.name}
                                </span>
                                <span className="ml-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  {child.version}
                                </span>
                              </div>
                              <ChildIcon
                                className={`h-3.5 w-3.5 shrink-0 ${childVis.iconColor}`}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Dependency Node Details */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0D1320] lg:col-span-4">
          {selectedNode ? (
            <div className="space-y-5">
              <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Selected Dependency</p>
                <h2 className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white">
                  {selectedNode.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono">Current: {selectedNode.version}</span>
                  {selectedNode.fixedVersion && (
                    <>
                      <span>·</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        Recommended: &gt;= {selectedNode.fixedVersion}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Relationship</span>
                  <p className="mt-1 font-medium capitalize text-slate-900 dark:text-white">
                    {selectedNode.relationship}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Security Status</span>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {selectedNode.status}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Severity</span>
                  <div className="mt-1">
                    {selectedNode.severity ? (
                      <SeverityText severity={selectedNode.severity} />
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">None</span>
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Known Vulnerabilities</span>
                  <p className="mt-1 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {selectedNode.vulnerabilityCount}
                  </p>
                </div>
              </div>

              {selectedNode.advisories.length > 0 && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-xs">
                  <p className="font-semibold text-rose-700 dark:text-rose-300">Known Advisories</p>
                  <ul className="mt-2 space-y-1 text-rose-800 dark:text-rose-100">
                    {selectedNode.advisories.map((adv) => (
                      <li key={adv}>· {adv}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(selectedNode.fixRecommendation || selectedNode.fixedVersion) && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Fix Recommendation
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-200">
                    {selectedNode.fixRecommendation ||
                      `Upgrade ${selectedNode.name} to >= ${selectedNode.fixedVersion}`}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select any package node to inspect details.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
