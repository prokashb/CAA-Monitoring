import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Database,
  FileDown,
  Lock,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import {
  DESK_ID,
  DISTRICT_NAME,
  IAS_BASELINES,
  OFFICE_NAME,
  PORTAL_TITLE,
  type AccessLevel,
} from '../types/caa';

interface UserManualViewProps {
  accessLevel: AccessLevel;
  displayName: string;
  onNavigate: (tab: string) => void;
}

interface ManualStep {
  code: string;
  title: string;
  summary: string;
  details: string[];
  actionTab?: string;
  actionLabel?: string;
  allowedFor: AccessLevel[];
}

interface LevelGuide {
  id: AccessLevel;
  shortLabel: string;
  heading: string;
  audience: string;
  accessPolicy: string;
  steps: ManualStep[];
}

const LEVEL_GUIDES: LevelGuide[] = [
  {
    id: 'admin',
    shortLabel: 'Super Admin (Prokash Barman)',
    heading: 'Super Admin Operational Manual — 4. Prokash Barman, Admin (All Accessibility)',
    audience: '4. Prokash Barman, Admin (Exclusive Password-Protected Super Admin)',
    accessPolicy:
      'Sole Super Admin account with unrestricted accessibility across every module, complete modification rights over all operational data (baselines, 6-stage counts, DEO shift schedules, dispatch lots including acknowledged receipts, 24×7 shift logs, handovers, and archived Excel case records), and exclusive control over User Management and user access levels.',
    steps: [
      {
        code: '01',
        title: 'Manage All User Accounts, Access Levels & Profile Information',
        summary:
          'Exclusively create new users and modify every user detail (name, designation, access level, unit, phone, email, notes, active status, and optional password) for both built-in and created profiles.',
        details: [
          'Open User Management (visible only in Prokash Barman Admin login) and click "Modify Access & Info" on any account.',
          'Upgrade or restrict any user between View Only, Operational Editor, and DEO Entry; changes take effect immediately across live sessions.',
          'Users are never permanently deleted so historical audit trails stay intact.',
        ],
        actionTab: 'users',
        actionLabel: 'Open User Management',
        allowedFor: ['admin'],
      },
      {
        code: '02',
        title: 'Modify 6-Stage Pipeline Counts & IAS Hearing Baselines',
        summary:
          'Directly reconcile all 12 stage numbers across both IAS officers and adjust official hearing baseline totals whenever verified revisions occur.',
        details: [
          'Click "Modify Pipeline & Baselines" in the 6-Stage Pipeline view to update any number and save permanently.',
          'All numbers are persisted directly in durable server storage and never reset or reinitialised.',
        ],
        actionTab: 'pipeline',
        actionLabel: 'Open 6-Stage Pipeline',
        allowedFor: ['admin'],
      },
      {
        code: '03',
        title: 'Modify DEO Shift Schedules, Dispatch Lots, Shift Logs & Handovers',
        summary:
          'Edit any operational record across the portal while automatically preserving its original locked report date.',
        details: [
          'In DEO Shift Schedule, modify separate Scanned, Uploaded, and Forwarded targets or achieved totals at any time.',
          'In Dispatch Lots, click "Modify" on any lot (including acknowledged lots) to correct memo numbers, file counts, routes, or status.',
          'In 24×7 Shifts & Handover, modify any shift movement log (pipeline totals auto-reconcile the exact delta) or handover briefing.',
        ],
        actionTab: 'shifts',
        actionLabel: 'Open 24×7 Shifts & Handover',
        allowedFor: ['admin'],
      },
      {
        code: '04',
        title: 'Modify Archived Excel Case Records & Non-Destructive Merging',
        summary:
          'Upload updated IAS Excel files without deleting previous rows, and edit individual archived applicant records directly in the Case Registry.',
        details: [
          'Use "Update Existing Records Only" or "Update Existing & Append New Records" so zero historical case records are ever removed.',
          'In Searchable Case Registry, click "Modify" on any applicant row to correct Name, GP/Ward, Attendance, Stage, Memo No, or Remarks (Hearing Date remains locked).',
        ],
        actionTab: 'excel',
        actionLabel: 'Open Excel Data Mapping',
        allowedFor: ['admin'],
      },
    ],
  },
  {
    id: 'view',
    shortLabel: 'View Only (IAS, BDO, BDMO)',
    heading: 'Executive View-Only Manual — IAS Officers, BDO & Monitoring Supervisors',
    audience:
      '1. Mohd Suboor Khan, IAS · 2. Saksham Bhatia, IAS · 3. Amit Ghosh, BDO · 5. Subrata, BDMO (unless granted Editor access by Admin) · View-Only Users',
    accessPolicy:
      'Direct sign-in from the portal dropdown. Full real-time visibility across all multicolor analytics charts, 6-stage pipeline progress, DEO shift targets, memo-numbered dispatch lots, archived case registry, and one-click multicolor Situation Report (SITREP) PDF/Excel exports with locked report dates.',
    steps: [
      {
        code: '01',
        title: 'Monitor Multicolor Executive Analytics',
        summary:
          'Track completed IAS hearing baselines alongside live 6-stage processing progress and visual charts.',
        details: [
          `Default Mohd Suboor Khan, IAS baseline: ${IAS_BASELINES.suboor.attended.toLocaleString('en-IN')} Attended out of ${IAS_BASELINES.suboor.totalHeardScheduled.toLocaleString('en-IN')} Total Hearings.`,
          `Default Saksham Bhatia, IAS baseline: ${IAS_BASELINES.saksham.attended.toLocaleString('en-IN')} Attended out of ${IAS_BASELINES.saksham.totalHeardScheduled.toLocaleString('en-IN')} Total Hearings.`,
          'All charts reflect saved server numbers in real time whenever DEOs or Admin log updates.',
        ],
        actionTab: 'overview',
        actionLabel: 'Open Analytics Overview',
        allowedFor: ['admin', 'view', 'full', 'deo'],
      },
      {
        code: '02',
        title: 'Inspect the 6-Stage File Pipeline & Dispatch Lots',
        summary:
          'Review exact stage-wise counts from Scanning through Forwarded to DM, Nadia and track every memo-numbered lot.',
        details: [
          'Compare pending balances between consecutive stages to identify bottlenecks across SIB verification or Screening Cell desks.',
          'Inspect memo numbers, messenger names, file counts, and acknowledgement status across all stakeholder units.',
        ],
        actionTab: 'pipeline',
        actionLabel: 'View 6-Stage Pipeline',
        allowedFor: ['admin', 'view', 'full'],
      },
      {
        code: '03',
        title: 'Review DEO Shift Targets & Search Archived Case Registry',
        summary:
          'Inspect separate Scanned, Uploaded, and Forwarded progress for every scheduled DEO and search archived IAS cases.',
        details: [
          'Open DEO Shift Schedule to compare Scanned, Uploaded, and Forwarded achieved figures against assigned shift targets.',
          'Open Excel Data Mapping → Searchable Case Registry to search by Application ID, Applicant Name, GP/Ward, or Memo Number.',
        ],
        actionTab: 'deo-schedule',
        actionLabel: 'Open DEO Shift Schedule',
        allowedFor: ['admin', 'view', 'full', 'deo'],
      },
      {
        code: '04',
        title: 'Export One-Click Multicolor SITREP PDF & Excel',
        summary:
          'Download executive multi-page PDF or 7-sheet Excel Situation Reports with permanently locked report dates.',
        details: [
          'Click "Export SITREP PDF" in the top bar from any screen, or open Situation Report (SITREP) to review charts before downloading.',
          'Every report preserves its locked report date and last saved timestamp without changing dates on subsequent days.',
        ],
        actionTab: 'sitrep',
        actionLabel: 'Open Situation Report',
        allowedFor: ['admin', 'view', 'full', 'deo'],
      },
    ],
  },
  {
    id: 'full',
    shortLabel: 'Operational Editor (If Granted)',
    heading: 'Operational Editor Manual — Authorized Data Entry Officers',
    audience:
      'Any user explicitly granted "Operational Editor" access by 4. Prokash Barman, Admin',
    accessPolicy:
      'Operational data entry access for scheduling DEO shift targets, logging dispatch lots and shift handovers, reconciling stage counts, and running non-destructive Excel merges. User management, baseline overrides, and historical record modification remain exclusive to Prokash Barman, Admin.',
    steps: [
      {
        code: '01',
        title: 'Schedule DEO Shifts & Separate Stage Targets',
        summary:
          'Assign named DEOs to Morning, Evening, or Night shifts with separate Scanned, Uploaded, and Forwarded targets.',
        details: [
          'Open DEO Shift Schedule to assign new duties or adjust active targets without altering the locked schedule date.',
          'DEO entries automatically increment the matching Scanned, Uploaded, and Forwarded columns in real time.',
        ],
        actionTab: 'deo-schedule',
        actionLabel: 'Open DEO Shift Schedule',
        allowedFor: ['admin', 'full'],
      },
      {
        code: '02',
        title: 'Log Dispatch Lots, Shift Movements & Handovers',
        summary:
          'Issue memo-numbered dispatch lots, acknowledge receipt, record 24×7 shift movements, and publish shift handovers.',
        details: [
          'Select your Active Reporting Unit in the bottom-left sidebar before recording movements or dispatch lots.',
          'Uploading entries automatically add the identical file count to Stage 3 (Forwarded to SIB).',
        ],
        actionTab: 'dispatch',
        actionLabel: 'Open Dispatch Lots',
        allowedFor: ['admin', 'full'],
      },
    ],
  },
  {
    id: 'deo',
    shortLabel: 'DEO Entry (Scan & Upload)',
    heading: 'DEO Operational Manual — Data Entry Operators (Scanning & Uploading)',
    audience: '6. DEO · Any newly created DEO operator profile',
    accessPolicy:
      'Enter your DEO Full Name and choose your current Duty Shift (Morning / Evening / Night). DEOs can only enter Scanning and Uploading figures; Uploading automatically updates Forwarded to SIB with the exact same value.',
    steps: [
      {
        code: '01',
        title: 'Sign In With DEO Name & Duty Shift',
        summary:
          'Select 6. DEO (or your named DEO profile) from the dropdown, confirm your full name, and pick Morning, Evening, or Night shift.',
        details: [
          'Morning Shift: 06:00 – 14:00 · Evening Shift: 14:00 – 22:00 · Night Shift: 22:00 – 06:00.',
          'Your name and shift are automatically attached to every entry and synced directly into your assigned DEO Shift Schedule row.',
        ],
        actionTab: 'deo-entry',
        actionLabel: 'Open DEO Entry Desk',
        allowedFor: ['admin', 'deo', 'full'],
      },
      {
        code: '02',
        title: 'Enter Scanning Figures',
        summary:
          'Record physical hearing files scanned during your shift for either Mohd Suboor Khan, IAS or Saksham Bhatia, IAS.',
        details: [
          'Choose the correct IAS Officer lot, select "1. Scanning", enter the file count, and submit.',
          'Each submission adds cumulatively to saved totals and immediately reflects across the DEO Schedule, Pipeline, and SITREP reports.',
        ],
        actionTab: 'deo-entry',
        actionLabel: 'Go to Scanning Entry',
        allowedFor: ['admin', 'deo', 'full'],
      },
      {
        code: '03',
        title: 'Enter Uploading Figures (Automatic Forwarded to SIB Sync)',
        summary:
          'Whenever you submit an "Uploading" count, the portal automatically adds the identical value to "3. Forwarded to SIB".',
        details: [
          'Select "2. Uploading (+ Auto Forwarded to SIB)", choose the IAS Officer lot, and submit the uploaded count.',
          'Both Stage 2 (Uploading) and Stage 3 (Forwarded to SIB) — plus your DEO Schedule Uploaded & Forwarded columns — increment together automatically.',
        ],
        actionTab: 'deo-entry',
        actionLabel: 'Go to Uploading Entry',
        allowedFor: ['admin', 'deo', 'full'],
      },
      {
        code: '04',
        title: 'Track Assigned Shift Targets & Export SITREP PDF',
        summary:
          'Monitor your separate Scanned, Uploaded, and Forwarded shift targets and view multicolor progress charts.',
        details: [
          'Open "DEO Shift Schedule" to review your assigned targets or log entries directly from your shift row.',
          'Open "Situation Report (SITREP)" anytime to review overall Ranaghat-I progress.',
        ],
        actionTab: 'deo-schedule',
        actionLabel: 'View My Shift Schedule',
        allowedFor: ['admin', 'deo', 'full', 'view'],
      },
    ],
  },
];

export function UserManualView({ accessLevel, displayName, onNavigate }: UserManualViewProps) {
  const [selectedLevel, setSelectedLevel] = useState<AccessLevel>(accessLevel);

  const activeGuide =
    LEVEL_GUIDES.find((g) => g.id === selectedLevel) ?? LEVEL_GUIDES[0];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-medium text-[#1E3A8A]">
              <BookOpen className="w-4 h-4" />
              <span>
                Official Operational User Manual · {OFFICE_NAME}, {DISTRICT_NAME}
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              {PORTAL_TITLE} — Role-Based Standard Operating Procedure
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Signed in as <strong className="text-slate-900">{displayName}</strong>. Your
              assigned access level manual is highlighted below. You can also inspect the other
              access levels to understand how data flows from DEO desks to Admin governance and
              District Nadia reporting.
            </p>
          </div>

          <div className="text-xs text-slate-500 font-mono">
            Desk ID: <span className="text-slate-800 font-semibold">{DESK_ID}</span>
          </div>
        </div>

        {/* Segmented Level Selector */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
          {LEVEL_GUIDES.map((guide) => {
            const active = selectedLevel === guide.id;
            const isMine = accessLevel === guide.id;
            return (
              <button
                key={guide.id}
                type="button"
                onClick={() => setSelectedLevel(guide.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {guide.shortLabel}
                {isMine ? ' (Your Level)' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Level Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">{activeGuide.heading}</h3>
            <p className="text-xs text-slate-600">
              <strong className="text-slate-800">Applicable Accounts:</strong>{' '}
              {activeGuide.audience}
            </p>
          </div>
          {selectedLevel === accessLevel && (
            <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
              Active Session Level
            </span>
          )}
        </div>
        <p className="text-xs text-slate-600 leading-relaxed border-t border-slate-200 pt-3">
          <strong className="text-slate-800">Access & Security Scope:</strong>{' '}
          {activeGuide.accessPolicy}
        </p>
      </div>

      {/* Step-by-Step Guide Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {activeGuide.steps.map((step) => {
          const canJump =
            Boolean(step.actionTab) && step.allowedFor.includes(accessLevel);
          return (
            <div
              key={`${activeGuide.id}_${step.code}`}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm font-bold text-[#1E3A8A] tabular-nums">
                    {step.code}.
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">{step.title}</h4>
                </div>
                <p className="text-xs text-slate-700 font-medium leading-relaxed">
                  {step.summary}
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                  {step.details.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>

              {canJump && step.actionTab && step.actionLabel && (
                <div className="pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onNavigate(step.actionTab!)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline"
                  >
                    {step.actionLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Portal-Wide Rules & Data Integrity Reference */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">
          Portal-Wide Data Persistence, Locked Dates & Governance Rules
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 text-xs text-slate-600">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Database className="w-4 h-4 text-[#1E3A8A]" />
              <span>All Numbers Permanently Saved</span>
            </div>
            <p className="leading-relaxed">
              Every pipeline count, DEO entry, schedule, dispatch lot, handover, and Excel record is
              saved permanently. There is no reinitialise or data reset option anywhere in the
              system.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <CalendarCheck2 className="w-4 h-4 text-amber-700" />
              <span>Locked Report & Record Dates</span>
            </div>
            <p className="leading-relaxed">
              Official SITREP report dates and all historical entry dates stay permanently locked
              and never auto-change across days or during administrative modifications.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Lock className="w-4 h-4 text-indigo-700" />
              <span>Exclusive Admin Governance</span>
            </div>
            <p className="leading-relaxed">
              Only <strong>4. Prokash Barman, Admin</strong> holds all accessibility, can modify all
              operational data, and can manage user access levels and account profiles.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <ScanLine className="w-4 h-4 text-teal-700" />
              <span>Auto Forwarded to SIB</span>
            </div>
            <p className="leading-relaxed">
              Whenever a DEO records an Uploading count, the server automatically increments Stage 3
              (Forwarded to SIB) and the matching DEO schedule row by the exact same value.
            </p>
          </div>
        </div>
        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <FileDown className="w-3.5 h-3.5 text-slate-400" />
            Tip: Click &ldquo;Export SITREP PDF&rdquo; in the top header at any time to generate a
            multicolor PDF Situation Report with your locked report date.
          </span>
          <span className="inline-flex items-center gap-1 font-mono">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            {OFFICE_NAME} · {DISTRICT_NAME}
          </span>
        </div>
      </div>
    </div>
  );
}
