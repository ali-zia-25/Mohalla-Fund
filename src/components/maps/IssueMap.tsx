import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CircleMarker,
  MapContainer,
  Polygon,
  Popup,
  TileLayer,
  useMapEvents,
} from 'react-leaflet';
import { RefreshCw } from 'lucide-react';
import { SEED_BLOCKS } from '../../services/mock/seed';
import type { Issue, PublicIssue } from '../../types';
import {
  getIssueMarkerColor,
  ISSUE_STATUS_LABELS,
} from '../../utils/format';
import { Button } from '../ui';

const DEFAULT_CENTER: [number, number] = [31.4825, 74.321];

const BLOCK_COLORS: Record<string, string> = {
  A: '#247A60',
  B: '#D6B36A',
  C: '#2563EB',
  D: '#63736B',
};

function MapClickPicker({ onPick }: { onPick?: (pos: [number, number]) => void }) {
  useMapEvents({
    click(e) {
      if (onPick && Number.isFinite(e.latlng.lat) && Number.isFinite(e.latlng.lng)) {
        onPick([Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5))]);
      }
    },
  });
  return null;
}

export interface IssueMapProps {
  issues?: Array<Issue | PublicIssue>;
  selectedPosition?: [number, number] | null;
  onPickPosition?: (pos: [number, number]) => void;
  heightClass?: string;
  showBlocks?: boolean;
  publicView?: boolean;
}

export default function IssueMap({
  issues = [],
  selectedPosition = null,
  onPickPosition,
  heightClass = 'h-[360px]',
  showBlocks = true,
  publicView = false,
}: IssueMapProps) {
  const [tileStatus, setTileStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  return (
    <div className="space-y-2.5">
      {tileStatus === 'error' && (
        <div
          className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900"
          role="alert"
        >
          <span>
            Map tiles could not be loaded (network unavailable or blocked). The accessible issue list
            and manual coordinate controls remain fully usable.
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setTileStatus('loading');
              setAttempt((n) => n + 1);
            }}
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry map
          </Button>
        </div>
      )}

      <div
        className={`relative w-full ${heightClass} rounded-card overflow-hidden border border-civic-border bg-civic-bg`}
        role="region"
        aria-label="Interactive Model Town neighbourhood map"
      >
        <MapContainer
          key={attempt}
          center={selectedPosition || DEFAULT_CENTER}
          zoom={14}
          scrollWheelZoom={false}
          className="w-full h-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              loading: () => setTileStatus('loading'),
              load: () => setTileStatus((s) => (s === 'error' ? s : 'ready')),
              tileerror: () => setTileStatus('error'),
            }}
          />

          {showBlocks &&
            SEED_BLOCKS.map((block) => (
              <Polygon
                key={block.id}
                positions={block.bounds}
                pathOptions={{
                  color: BLOCK_COLORS[block.id] || '#247A60',
                  weight: 1.5,
                  fillOpacity: 0.08,
                  dashArray: '5 5',
                }}
              >
                <Popup>
                  <div className="text-xs">
                    <strong className="font-semibold text-civic-forest">{block.name}</strong>
                    <p className="text-civic-muted mt-1">{block.description}</p>
                  </div>
                </Popup>
              </Polygon>
            ))}

          {onPickPosition && <MapClickPicker onPick={onPickPosition} />}

          {issues
            .filter((i) => Number.isFinite(i.lat) && Number.isFinite(i.lng))
            .map((issue) => {
              const color = getIssueMarkerColor(issue.status);
              return (
                <CircleMarker
                  key={issue.id}
                  center={[issue.lat, issue.lng]}
                  radius={9}
                  pathOptions={{
                    color: '#FFFFFF',
                    weight: 2,
                    fillColor: color,
                    fillOpacity: 0.92,
                  }}
                >
                  <Popup>
                    <div className="text-xs space-y-1 min-w-[180px]">
                      <div className="font-mono text-[10px] text-civic-emerald font-semibold">
                        {issue.reference} · Block {issue.blockId}
                      </div>
                      <div className="font-semibold text-civic-text leading-snug">
                        {issue.title}
                      </div>
                      <div className="text-civic-muted">
                        {issue.category} · {ISSUE_STATUS_LABELS[issue.status]}
                      </div>
                      <div className="text-civic-muted">
                        Severity: {issue.officialSeverity || issue.reportedSeverity}
                      </div>
                      <Link
                        to={`/issues/${issue.id}`}
                        className="inline-block text-civic-emerald font-semibold underline pt-1"
                      >
                        View details →
                      </Link>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}

          {selectedPosition && (
            <CircleMarker
              center={selectedPosition}
              radius={10}
              pathOptions={{
                color: '#123D32',
                weight: 3,
                fillColor: '#D6B36A',
                fillOpacity: 0.9,
              }}
            >
              <Popup>
                <span className="text-xs font-medium">
                  Selected pin: {selectedPosition[0].toFixed(4)}, {selectedPosition[1].toFixed(4)}
                </span>
              </Popup>
            </CircleMarker>
          )}
        </MapContainer>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-civic-muted">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C]" aria-hidden="true" />
            Unconfirmed / Reported
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" aria-hidden="true" />
            Confirmed / Under Review
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#247A60]" aria-hidden="true" />
            Approved / In Progress
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" aria-hidden="true" />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6B7280]" aria-hidden="true" />
            Rejected / Archived
          </span>
        </div>
        <span>
          {publicView
            ? 'Generalized public coordinates · Fictional Model Town boundaries'
            : 'Fictional Model Town demo boundaries'}
        </span>
      </div>
    </div>
  );
}
