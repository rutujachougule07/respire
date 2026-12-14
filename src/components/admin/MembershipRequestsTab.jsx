import React, { useState, useEffect, useRef } from 'react';
import {
  Eye,
  CheckCircle2,
  X,
  Phone,
  Calendar,
  MapPin,
  CreditCard,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  approveMembershipRequestInFirestore,
  activateMembershipRequestInFirestore,
} from '../../services/firestoreService';

export default function MembershipRequestsTab({ requests = [], showToast }) {
  const [viewingRequest, setViewingRequest] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const autoAssignedRef = useRef(new Set());

  // Auto-assign Member ID for any Approved or Active request missing memberId
  useEffect(() => {
    const missing = requests.filter(
      (r) =>
        (r.status === 'Approved' || r.status === 'Active') &&
        (!r.memberId || String(r.memberId).trim() === '') &&
        !autoAssignedRef.current.has(r.id)
    );
    if (missing.length === 0) return;

    missing.forEach(async (req) => {
      autoAssignedRef.current.add(req.id);
      try {
        await approveMembershipRequestInFirestore(req.id, {
          activateNow: req.status === 'Active',
        });
      } catch (err) {
        console.warn('Auto-assign Member ID failed for', req.id, err);
      }
    });
  }, [requests]);

  const handleGenerateMemberId = async (req) => {
    setProcessingId(req.id);
    try {
      const res = await approveMembershipRequestInFirestore(req.id, {
        activateNow: req.status === 'Active',
      });
      showToast?.(`Generated Member ID: ${res.memberId}`);
    } catch (err) {
      showToast?.(`Error: ${err.message}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleActivate = async (req) => {
    setProcessingId(req.id);
    try {
      const res = await activateMembershipRequestInFirestore(req.id);
      showToast?.(`Activated! Member ID: ${res.memberId}`);
    } catch (err) {
      showToast?.(`Error: ${err.message}`);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div>
        <h2 style={{ fontSize: '1.55rem', fontWeight: 900, color: '#0F172A', margin: 0 }}>
          Membership Requests
        </h2>
        <p style={{ fontSize: '0.88rem', color: '#64748B', margin: '4px 0 0 0' }}>
          Review incoming requests, generate Member IDs automatically, and view full member profiles.
        </p>
      </div>

      {requests.length === 0 ? (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E2E8F0',
            padding: '40px 20px',
            textAlign: 'center',
            color: '#64748B',
          }}
        >
          No membership requests found.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {requests.map((req) => {
            const isApprovedOrActive = req.status === 'Approved' || req.status === 'Active';
            const hasMemberId = Boolean(req.memberId && String(req.memberId).trim() !== '');

            return (
              <div
                key={req.id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px solid #E2E8F0',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '1.02rem', fontWeight: 900, color: '#0F172A' }}>
                      {req.fullName || req.name || 'Member'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Phone size={12} />
                      <span>{req.mobileNumber || req.phone || '—'}</span>
                    </div>
                  </div>

                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      backgroundColor:
                        req.status === 'Active'
                          ? '#DCFCE7'
                          : req.status === 'Approved'
                          ? '#EEF2FF'
                          : '#FEF3C7',
                      color:
                        req.status === 'Active'
                          ? '#15803D'
                          : req.status === 'Approved'
                          ? '#172C83'
                          : '#B45309',
                    }}
                  >
                    {req.status || 'Pending'}
                  </span>
                </div>

                {/* Member ID Badge on Approved/Active Cards */}
                {isApprovedOrActive && hasMemberId && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      backgroundColor: '#ECFDF3',
                      border: '1px solid #A7F3D0',
                      color: '#008A38',
                      fontSize: '0.8rem',
                      fontWeight: 900,
                      alignSelf: 'flex-start',
                    }}
                  >
                    <UserCheck size={14} />
                    <span>Member ID: {req.memberId}</span>
                  </div>
                )}

                <div style={{ fontSize: '0.82rem', color: '#334155', fontWeight: 700 }}>
                  Plan: {req.planName || 'Pending Approval'}
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setViewingRequest(req)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '9px',
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#F8FAFC',
                      color: '#0F172A',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Eye size={14} />
                    <span>View</span>
                  </button>

                  {isApprovedOrActive && !hasMemberId && (
                    <button
                      type="button"
                      disabled={processingId === req.id}
                      onClick={() => handleGenerateMemberId(req)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '9px',
                        border: 'none',
                        backgroundColor: '#172C83',
                        color: '#FFFFFF',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <Sparkles size={14} />
                      <span>{processingId === req.id ? 'Generating...' : 'Generate Member ID'}</span>
                    </button>
                  )}

                  {req.status !== 'Active' && (
                    <button
                      type="button"
                      disabled={processingId === req.id}
                      onClick={() => handleActivate(req)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '9px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #00D256 0%, #008A38 100%)',
                        color: '#FFFFFF',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <CheckCircle2 size={14} />
                      <span>Activate</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View Request Modal */}
      {viewingRequest && (
        <div
          onClick={() => setViewingRequest(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2500,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
            }}
          >
            <div
              style={{
                padding: '18px 22px',
                background: 'linear-gradient(135deg, #00B84A 0%, #008A38 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900 }}>
                  {viewingRequest.fullName || viewingRequest.name || 'Member Details'}
                </h3>
                <div style={{ fontSize: '0.78rem', opacity: 0.9, marginTop: '2px' }}>
                  Member ID: {viewingRequest.memberId || 'Not Generated Yet'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingRequest(null)}
                style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px 22px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Member ID</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#008A38', marginTop: '2px' }}>
                  {viewingRequest.memberId || 'Pending'}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Status</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                  {viewingRequest.status || 'Pending'}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Mobile</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>
                  {viewingRequest.mobileNumber || viewingRequest.phone || '—'}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>DOB</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>
                  {viewingRequest.dateOfBirth || '—'}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Gender</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>
                  {viewingRequest.gender || '—'}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Plan</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>
                  {viewingRequest.planName || '—'}
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1', padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Address</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>
                  {viewingRequest.address || '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
