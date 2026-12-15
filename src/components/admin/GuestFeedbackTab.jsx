import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  PhoneCall,
  Star,
  Search,
  Building2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  X,
  Loader2,
  Inbox,
  Sparkles,
} from 'lucide-react';
import { db } from '../../firebase';

function getTimestampMs(item) {
  if (item?.createdAt?.toMillis) return item.createdAt.toMillis();
  if (item?.createdAt?.seconds) return item.createdAt.seconds * 1000;
  if (item?.submittedAt) {
    const parsed = Date.parse(item.submittedAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function formatDateTime(item) {
  const ms = getTimestampMs(item);
  if (!ms) return 'Pending timestamp';
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StarRow({ rating = 0, size = 15 }) {
  const val = Math.max(0, Math.min(5, Number(rating) || 0));
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          fill={n <= val ? '#F59E0B' : 'none'}
          color={n <= val ? '#F59E0B' : '#CBD5E1'}
        />
      ))}
    </div>
  );
}

const STATUS_STYLES = {
  New: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  Reviewed: { bg: '#FEF3C7', color: '#B45309', border: '#FDE68A' },
  Resolved: { bg: '#DCFCE7', color: '#15803D', border: '#BBF7D0' },
};

export default function GuestFeedbackTab({ activeBranchId = 'all', showToast }) {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [branchFilter, setBranchFilter] = useState('All');
  const [ratingFilter, setRatingFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedItem, setSelectedItem] = useState(null);
  const [modalStatus, setModalStatus] = useState('New');
  const [modalAdminNotes, setModalAdminNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');

    const q = query(
      collection(db, 'inquiries'),
      where('type', '==', 'call_feedback')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          ...d.data(),
          id: d.id,
        }));
        rows.sort((a, b) => getTimestampMs(b) - getTimestampMs(a));
        setFeedbacks(rows);
        setLoading(false);
      },
      (err) => {
        console.error('Guest call feedback listener error:', err);
        setError(err?.message || 'Failed to load guest call feedback.');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const isScopedBranch = activeBranchId && activeBranchId !== 'all';

  const scopedFeedbacks = useMemo(() => {
    if (!isScopedBranch) return feedbacks;
    const isVijaynagar = activeBranchId === 'branch2' || activeBranchId === 'vijaynagar';
    return feedbacks.filter((f) => {
      const b = String(f.branch || '').toLowerCase();
      if (isVijaynagar) return b.includes('vijaynagar') || b.includes('branch2');
      return b.includes('vishrambag');
    });
  }, [feedbacks, activeBranchId, isScopedBranch]);

  const branchOptions = useMemo(() => {
    const set = new Set(['Vishrambag (HQ)', 'Vijaynagar']);
    scopedFeedbacks.forEach((f) => {
      if (f.branch) set.add(f.branch);
    });
    return ['All', ...Array.from(set)];
  }, [scopedFeedbacks]);

  const kpis = useMemo(() => {
    const total = scopedFeedbacks.length;
    const newCount = scopedFeedbacks.filter((f) => (f.status || 'New') === 'New').length;
    const sumRating = scopedFeedbacks.reduce((acc, f) => acc + (Number(f.rating) || 0), 0);
    const avgRating = total > 0 ? (sumRating / total).toFixed(1) : '0.0';

    const byBranch = {};
    scopedFeedbacks.forEach((f) => {
      const b = f.branch || 'Unknown';
      if (!byBranch[b]) byBranch[b] = { count: 0, sum: 0 };
      byBranch[b].count += 1;
      byBranch[b].sum += Number(f.rating) || 0;
    });

    const branchStats = Object.entries(byBranch).map(([branch, data]) => ({
      branch,
      count: data.count,
      avg: (data.sum / data.count).toFixed(1),
    }));

    return { total, newCount, avgRating, branchStats };
  }, [scopedFeedbacks]);

  const filteredFeedbacks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedFeedbacks.filter((f) => {
      if (!isScopedBranch && branchFilter !== 'All' && f.branch !== branchFilter) return false;
      if (ratingFilter !== 'All' && Number(f.rating) !== Number(ratingFilter)) return false;
      const st = f.status || 'New';
      if (statusFilter !== 'All' && st !== statusFilter) return false;
      if (q) {
        const hay = `${f.notes || ''} ${f.phone || ''} ${f.branch || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedFeedbacks, isScopedBranch, branchFilter, ratingFilter, statusFilter, searchQuery]);

  const openDetailModal = (item) => {
    setSelectedItem(item);
    setModalStatus(item.status || 'New');
    setModalAdminNotes(item.adminNotes || '');
  };

  const handleSaveUpdate = async () => {
    if (!selectedItem) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'inquiries', selectedItem.id), {
        status: modalStatus,
        adminNotes: modalAdminNotes.trim(),
        updatedAt: serverTimestamp(),
      });
      if (showToast) showToast(`✓ Feedback ${selectedItem.id} updated to ${modalStatus}`);
      setSelectedItem(null);
    } catch (err) {
      console.error('Error updating feedback:', err);
      if (showToast) showToast(err?.message || 'Failed to update feedback.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <PhoneCall size={22} color="#008A38" />
            Guest Call & Reception Feedback
          </h2>
          <p style={{ fontSize: '0.84rem', color: '#64748B', margin: '4px 0 0' }}>
            Real-time call & reception ratings submitted from the mobile Guest Dashboard.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '16px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Total Guest Feedbacks</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0F172A', marginTop: '6px' }}>{kpis.total}</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '16px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Average Rating</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 900, color: '#D97706', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            {kpis.avgRating} / 5 <Star size={20} fill="#F59E0B" color="#F59E0B" />
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '16px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Unread / New</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 900, color: '#1D4ED8', marginTop: '6px' }}>{kpis.newCount}</div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '16px', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', marginBottom: '6px' }}>Branch Breakdown</div>
          {kpis.branchStats.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: '#94A3B8' }}>No branch data yet</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {kpis.branchStats.map((b) => (
                <div key={b.branch} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
                  <span>{b.branch}</span>
                  <span>{b.count} ({b.avg}★)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filters & Search */}
      <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '14px', border: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={15} color="#64748B" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, phone, or branch..."
            style={{ width: '100%', padding: '8px 10px 8px 32px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem', boxSizing: 'border-box' }}
          />
        </div>

        {!isScopedBranch && (
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem', fontWeight: 600 }}
          >
            {branchOptions.map((b) => (
              <option key={b} value={b}>{b === 'All' ? 'All Branches' : b}</option>
            ))}
          </select>
        )}

        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem', fontWeight: 600 }}
        >
          <option value="All">All Ratings</option>
          <option value="5">5★</option>
          <option value="4">4★</option>
          <option value="3">3★</option>
          <option value="2">2★</option>
          <option value="1">1★</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem', fontWeight: 600 }}
        >
          <option value="All">All Statuses</option>
          <option value="New">New</option>
          <option value="Reviewed">Reviewed</option>
          <option value="Resolved">Resolved</option>
        </select>
      </div>

      {/* Content States */}
      {loading ? (
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '48px 20px', textAlign: 'center', border: '1px solid #E2E8F0', color: '#64748B' }}>
          <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', margin: '0 auto 10px' }} />
          <div style={{ fontWeight: 700 }}>Loading guest call feedback...</div>
        </div>
      ) : error ? (
        <div style={{ backgroundColor: '#FEF2F2', borderRadius: '14px', padding: '20px', border: '1px solid #FECACA', color: '#B91C1C', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <AlertTriangle size={20} />
          <span style={{ fontWeight: 700 }}>{error}</span>
        </div>
      ) : filteredFeedbacks.length === 0 ? (
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '48px 20px', textAlign: 'center', border: '1px solid #E2E8F0', color: '#64748B' }}>
          <Inbox size={32} color="#94A3B8" style={{ margin: '0 auto 10px' }} />
          <div style={{ fontWeight: 800, color: '#0F172A', fontSize: '1rem' }}>No guest feedback yet</div>
          <div style={{ fontSize: '0.84rem', marginTop: '4px' }}>Feedback submitted from the Guest Dashboard will appear here in real time.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredFeedbacks.map((item) => {
            const st = item.status || 'New';
            const stStyle = STATUS_STYLES[st] || STATUS_STYLES.New;
            const isLowRating = Number(item.rating) <= 2;
            const isNew = st === 'New';

            return (
              <div
                key={item.id}
                onClick={() => openDetailModal(item)}
                style={{
                  backgroundColor: isLowRating ? '#FFFBFB' : isNew ? '#F8FAFF' : '#FFFFFF',
                  borderRadius: '14px',
                  padding: '16px',
                  border: isLowRating
                    ? '1.5px solid #FCA5A5'
                    : isNew
                    ? '1.5px solid #93C5FD'
                    : '1px solid #E2E8F0',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '16px',
                  flexWrap: 'wrap',
                  transition: 'box-shadow 0.15s ease',
                }}
              >
                <div style={{ flex: '1 1 320px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <StarRow rating={item.rating} />
                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: isLowRating ? '#B91C1C' : '#0F172A', backgroundColor: isLowRating ? '#FEE2E2' : '#FEF3C7', padding: '2px 8px', borderRadius: '999px' }}>
                      {item.rating || 0} / 5 ★
                    </span>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Building2 size={13} color="#64748B" />
                      {item.branch || 'Unknown Branch'}
                    </span>
                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <PhoneCall size={13} color="#64748B" />
                      {item.phone || 'N/A'}
                    </span>
                  </div>

                  <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#1E293B', lineHeight: 1.45 }}>
                    {item.notes || 'No comments provided.'}
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      padding: '3px 10px',
                      borderRadius: '999px',
                      backgroundColor: stStyle.bg,
                      color: stStyle.color,
                      border: `1px solid ${stStyle.border}`,
                    }}
                  >
                    {st}
                  </span>
                  <span style={{ fontSize: '0.74rem', color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} />
                    {formatDateTime(item)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail & Status Modal */}
      {selectedItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
          onClick={() => setSelectedItem(null)}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '520px',
              padding: '22px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.18)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, color: '#0F172A' }}>
                Feedback Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px', fontSize: '0.82rem' }}>
              <div style={{ backgroundColor: '#F8FAFC', padding: '10px', borderRadius: '10px' }}>
                <div style={{ color: '#64748B', fontWeight: 700, fontSize: '0.72rem' }}>FEEDBACK ID</div>
                <div style={{ color: '#0F172A', fontWeight: 800, marginTop: '2px' }}>{selectedItem.id}</div>
              </div>
              <div style={{ backgroundColor: '#F8FAFC', padding: '10px', borderRadius: '10px' }}>
                <div style={{ color: '#64748B', fontWeight: 700, fontSize: '0.72rem' }}>BRANCH</div>
                <div style={{ color: '#0F172A', fontWeight: 800, marginTop: '2px' }}>{selectedItem.branch || 'N/A'}</div>
              </div>
              <div style={{ backgroundColor: '#F8FAFC', padding: '10px', borderRadius: '10px' }}>
                <div style={{ color: '#64748B', fontWeight: 700, fontSize: '0.72rem' }}>PHONE</div>
                <div style={{ color: '#0F172A', fontWeight: 800, marginTop: '2px' }}>{selectedItem.phone || 'N/A'}</div>
              </div>
              <div style={{ backgroundColor: '#F8FAFC', padding: '10px', borderRadius: '10px' }}>
                <div style={{ color: '#64748B', fontWeight: 700, fontSize: '0.72rem' }}>RATING</div>
                <div style={{ marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <StarRow rating={selectedItem.rating} size={14} />
                  <span style={{ fontWeight: 800 }}>{selectedItem.rating}/5</span>
                </div>
              </div>
            </div>

            <div style={{ backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '10px', marginBottom: '14px' }}>
              <div style={{ color: '#64748B', fontWeight: 700, fontSize: '0.72rem', marginBottom: '4px' }}>GUEST COMMENTS</div>
              <div style={{ color: '#0F172A', fontSize: '0.88rem', lineHeight: 1.5 }}>{selectedItem.notes || 'No comments'}</div>
              <div style={{ color: '#64748B', fontSize: '0.74rem', marginTop: '6px' }}>
                Submitted: {formatDateTime(selectedItem)}
              </div>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>
                STATUS
              </label>
              <select
                value={modalStatus}
                onChange={(e) => setModalStatus(e.target.value)}
                style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.86rem', fontWeight: 700 }}
              >
                <option value="New">New</option>
                <option value="Reviewed">Reviewed</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>
                ADMIN NOTES (OPTIONAL)
              </label>
              <textarea
                rows={3}
                value={modalAdminNotes}
                onChange={(e) => setModalAdminNotes(e.target.value)}
                placeholder="Add internal follow-up notes..."
                style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.84rem', boxSizing: 'border-box', resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveUpdate}
                style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', backgroundColor: '#008A38', color: '#FFFFFF', fontWeight: 800, cursor: isSaving ? 'not-allowed' : 'pointer' }}
              >
                {isSaving ? 'Saving...' : 'Save Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
