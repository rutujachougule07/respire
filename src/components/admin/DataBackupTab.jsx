import React, { useState } from 'react';
import { Database, Download, FileSpreadsheet, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { PERSONAL_TRAINING_RATES } from './initialData';

const BACKUP_COLLECTIONS = [
  'members',
  'membership_requests',
  'trainers',
  'plans',
  'exercises',
  'guest_categories',
  'inquiries',
  'addons',
  'system',
];

export default function DataBackupTab({
  members = [],
  trainers = [],
  plans = [],
  exercises = [],
  feedbacks = [],
  addonRevenue = [],
  helplines = {},
  inquiries = [],
  activeBranchId = 'vishrambag',
  showToast,
}) {
  const [backupFormat, setBackupFormat] = useState('pdf'); // 'pdf' | 'excel'
  const [lastBackupTime, setLastBackupTime] = useState('');

  const todayStr = new Date().toISOString().split('T')[0];
  const branchLabel = activeBranchId === 'branch2' || activeBranchId === 'vijaynagar' ? 'vijaynagar' : 'vishrambag';

  const triggerDownload = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePdfBackup = () => {
    const membersRows = members
      .map(
        (m, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${m.memberId || m.id}</strong></td>
          <td>${m.name || m.fullName || '—'}</td>
          <td>${m.phone || m.mobileNumber || '—'}</td>
          <td>${m.planName || '—'}</td>
          <td>${m.status || '—'}</td>
          <td>${m.expiryDate || '—'}</td>
        </tr>`
      )
      .join('');

    const plansRows = plans
      .map(
        (p, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${p.name || '—'}</strong></td>
          <td>${p.durationLabel || `${p.durationMonths || ''} mo`}</td>
          <td>₹${Number(p.price || 0).toLocaleString('en-IN')}</td>
          <td>${p.branchId || 'vishrambag'}</td>
          <td>${p.status || 'Active'}</td>
        </tr>`
      )
      .join('');

    const trainersRows = trainers
      .map(
        (t, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${t.name || '—'}</strong></td>
          <td>${t.phone || '—'}</td>
          <td>${t.specialization || t.specialty || '—'}</td>
          <td>${t.status || 'Active'}</td>
        </tr>`
      )
      .join('');

    const exercisesRows = exercises
      .map(
        (ex, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${ex.name || '—'}</strong></td>
          <td>${ex.muscleGroup || '—'}</td>
          <td>${ex.equipment || ex.equipmentType || '—'}</td>
          <td>${ex.isActive !== false && ex.status !== 'Inactive' ? 'Active' : 'Inactive'}</td>
        </tr>`
      )
      .join('');

    const inquiriesRows = inquiries
      .map(
        (inq, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${inq.name || '—'}</strong></td>
          <td>${inq.phone || '—'}</td>
          <td>${inq.branch || inq.branchId || '—'}</td>
          <td>${inq.status || 'New'}</td>
        </tr>`
      )
      .join('');

    const htmlContent = `
      <html>
        <head>
          <meta charset="UTF-8" />
          <title>Respire Fitness Backup - ${branchLabel.toUpperCase()} (${todayStr})</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0F172A; }
            h1 { margin: 0 0 4px 0; color: #008A38; font-size: 22px; }
            h2 { margin: 22px 0 8px 0; font-size: 15px; color: #0F172A; border-bottom: 2px solid #E2E8F0; padding-bottom: 4px; }
            p { margin: 0 0 16px 0; color: #64748B; font-size: 13px; }
            .stats { display: flex; gap: 14px; flex-wrap: wrap; margin-bottom: 18px; font-size: 12px; }
            .stat { padding: 8px 12px; border: 1px solid #E2E8F0; border-radius: 8px; background: #F8FAFC; }
            table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 12px; }
            th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
            th { background: #F4FBF7; font-weight: 700; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="no-print" style="margin-bottom: 16px;">
            <button onclick="window.print()" style="padding: 8px 16px; background: #008A38; color: #fff; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">Print / Save as PDF</button>
          </div>
          <h1>Respire Fitness — Complete Data Backup Report</h1>
          <p>Branch: ${branchLabel.toUpperCase()} | Generated on: ${todayStr}</p>
          <div class="stats">
            <div class="stat"><strong>Members:</strong> ${members.length}</div>
            <div class="stat"><strong>Trainers:</strong> ${trainers.length}</div>
            <div class="stat"><strong>Plans:</strong> ${plans.length}</div>
            <div class="stat"><strong>Exercises:</strong> ${exercises.length}</div>
            <div class="stat"><strong>Inquiries:</strong> ${inquiries.length}</div>
          </div>

          <h2>1. Members (${members.length})</h2>
          <table>
            <thead><tr><th>#</th><th>Member ID</th><th>Name</th><th>Phone</th><th>Plan</th><th>Status</th><th>Expiry Date</th></tr></thead>
            <tbody>${membersRows || '<tr><td colspan="7">No members</td></tr>'}</tbody>
          </table>

          <h2>2. Membership Plans (${plans.length})</h2>
          <table>
            <thead><tr><th>#</th><th>Plan Name</th><th>Duration</th><th>Price</th><th>Branch</th><th>Status</th></tr></thead>
            <tbody>${plansRows || '<tr><td colspan="6">No plans</td></tr>'}</tbody>
          </table>

          <h2>3. Personal Training (PT) Fee Structure (${branchLabel.toUpperCase()})</h2>
          <table>
            <thead><tr><th>Category</th><th>Badge</th><th>Pricing</th></tr></thead>
            <tbody>
              ${(PERSONAL_TRAINING_RATES[branchLabel === 'vijaynagar' ? 'branch2' : 'vishrambag']?.categories || [])
                .map(
                  (cat) => `
                  <tr>
                    <td><strong>${cat.title}</strong></td>
                    <td>${cat.badge || '—'}</td>
                    <td>${(cat.pricing || [])
                      .map((p) => `${p.planName || p.frequency}: <strong>${p.priceDisplay || `₹${p.price}/-`}</strong>`)
                      .join(' &nbsp;|&nbsp; ')}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>

          <h2>4. Trainers (${trainers.length})</h2>
          <table>
            <thead><tr><th>#</th><th>Name</th><th>Phone</th><th>Specialization</th><th>Status</th></tr></thead>
            <tbody>${trainersRows || '<tr><td colspan="5">No trainers</td></tr>'}</tbody>
          </table>

          <h2>5. Website Inquiries (${inquiries.length})</h2>
          <table>
            <thead><tr><th>#</th><th>Name</th><th>Phone</th><th>Branch</th><th>Status</th></tr></thead>
            <tbody>${inquiriesRows || '<tr><td colspan="5">No inquiries</td></tr>'}</tbody>
          </table>

          <h2>6. Exercises (${exercises.length})</h2>
          <table>
            <thead><tr><th>#</th><th>Exercise</th><th>Muscle Group</th><th>Equipment</th><th>Status</th></tr></thead>
            <tbody>${exercisesRows || '<tr><td colspan="5">No exercises</td></tr>'}</tbody>
          </table>

          <h2>7. Reception Helpline (${branchLabel.toUpperCase()})</h2>
          <table>
            <thead><tr><th>Branch</th><th>Helpline Number</th></tr></thead>
            <tbody><tr><td><strong>${branchLabel.toUpperCase()}</strong></td><td>${helplines[branchLabel] || '—'}</td></tr></tbody>
          </table>

          <h2>8. Feedbacks (${feedbacks.length})</h2>
          <table>
            <thead><tr><th>#</th><th>Feedback For</th><th>Name / Phone</th><th>Rating</th><th>Comments</th><th>Status</th></tr></thead>
            <tbody>${
              feedbacks.length > 0
                ? feedbacks
                    .map(
                      (f, idx) =>
                        `<tr><td>${idx + 1}</td><td><strong>${f.service || f.type || 'Feedback'}</strong></td><td>${f.name || f.memberName || '—'} ${f.phone ? `(${f.phone})` : ''}</td><td>${f.rating ? `${f.rating}/5 ★` : '—'}</td><td>${f.notes || f.comment || '—'}</td><td>${f.status || 'New'}</td></tr>`
                    )
                    .join('')
                : '<tr><td colspan="6">No feedback records</td></tr>'
            }</tbody>
          </table>
        </body>
      </html>
    `;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setLastBackupTime(new Date().toLocaleTimeString());
    showToast?.('Backup Report opened in new tab — click Print / Save as PDF!');
  };

  const handleMembersCsvBackup = () => {
    const headers = [
      'Member ID',
      'Name',
      'Phone',
      'Plan',
      'Status',
      'Join Date',
      'Expiry Date',
      'Gender',
      'Age',
      'DOB',
      'Address',
    ];

    const escapeCsv = (val) => {
      const s = String(val ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const rows = members.map((m) =>
      [
        m.memberId || m.id,
        m.name || m.fullName || '',
        m.phone || m.mobileNumber || '',
        m.planName || '',
        m.status || '',
        m.joinDate || '',
        m.expiryDate || '',
        m.gender || '',
        m.age || '',
        m.dateOfBirth || '',
        m.address || '',
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    triggerDownload(csvContent, `respire-members-${branchLabel}-${todayStr}.csv`, 'text/csv;charset=utf-8;');
    setLastBackupTime(new Date().toLocaleTimeString());
    showToast?.(`Exported ${members.length} members to CSV!`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h2 style={{ fontSize: '1.55rem', fontWeight: 900, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Database size={24} color="#008A38" />
          <span>Data Backup</span>
        </h2>
        <p style={{ fontSize: '0.88rem', color: '#64748B', margin: '4px 0 0 0' }}>
          Download a secure backup of your Firebase database and member records anytime.
        </p>
      </div>

      {/* Summary Counts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Members</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{members.length}</div>
        </div>
        <div style={{ backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Trainers</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{trainers.length}</div>
        </div>
        <div style={{ backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Plans</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{plans.length}</div>
        </div>
        <div style={{ backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Exercises</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{exercises.length}</div>
        </div>
        <div style={{ backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Inquiries</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{inquiries.length}</div>
        </div>
      </div>

      {/* Single Unified Backup Card with PDF / Excel Selector */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '18px',
          border: '1px solid #E2E8F0',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
          maxWidth: '560px',
          boxShadow: '0 6px 20px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <ShieldCheck size={22} color="#008A38" />
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0F172A' }}>
              Download Data Backup ({branchLabel.toUpperCase()})
            </h3>
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: '#64748B', lineHeight: 1.5 }}>
            Select your preferred format below to download the complete branch backup.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePdfBackup}
          style={{
            padding: '13px 20px',
            borderRadius: '11px',
            border: 'none',
            background: 'linear-gradient(135deg, #00D256 0%, #008A38 100%)',
            color: '#FFFFFF',
            fontWeight: 800,
            fontSize: '0.9rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            boxShadow: '0 4px 14px rgba(0, 184, 74, 0.28)',
          }}
        >
          <Download size={17} />
          <span>Download Backup (PDF)</span>
        </button>
      </div>

      {lastBackupTime && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            borderRadius: '10px',
            backgroundColor: '#ECFDF3',
            border: '1px solid #A7F3D0',
            color: '#008A38',
            fontSize: '0.82rem',
            fontWeight: 700,
            alignSelf: 'flex-start',
          }}
        >
          <CheckCircle2 size={16} />
          <span>Last backup downloaded at {lastBackupTime}</span>
        </div>
      )}
    </div>
  );
}
