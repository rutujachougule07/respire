import React, { useState, useMemo } from 'react';
import { Star, Dumbbell, CreditCard, UserCheck, Trash2, MessageSquare } from 'lucide-react';
import { doc, deleteDoc } from 'firebase/firestore';
import { db } from '../../firebase';

export default function FeedbacksTab({ feedbacks = [], showToast }) {
  const [activeType, setActiveType] = useState('trainer'); // 'trainer' | 'plan' | 'guest'

  const filtered = useMemo(() => {
    return feedbacks.filter((f) => (f.type || 'trainer') === activeType);
  }, [feedbacks, activeType]);

  const avgRating = useMemo(() => {
    if (filtered.length === 0) return '0.0';
    const sum = filtered.reduce((acc, f) => acc + (Number(f.rating) || 0), 0);
    return (sum / filtered.length).toFixed(1);
  }, [filtered]);

  const handleDelete = async (fb) => {
    if (!window.confirm('Delete this feedback?')) return;
    try {
      await deleteDoc(doc(db, 'feedbacks', fb.id));
      showToast?.('Feedback deleted');
    } catch (err) {
      showToast?.(`Error: ${err.message}`);
    }
  };

  const tabs = [
    {
      id: 'trainer',
      label: 'Trainer Feedback',
      icon: Dumbbell,
      count: feedbacks.filter((f) => (f.type || 'trainer') === 'trainer').length,
    },
    {
      id: 'plan',
      label: 'Plan Completion',
      icon: CreditCard,
      count: feedbacks.filter((f) => f.type === 'plan').length,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
        <div>
          <h2 style={{ fontSize: '1.55rem', fontWeight: 900, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Star size={24} color="#008A38" />
            <span>Member & Guest Feedback</span>
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#64748B', margin: '4px 0 0 0' }}>
            Live ratings and reviews from trainers, plan completions, reception calls, and enquiries.
          </p>
        </div>

      </div>

      {/* 3 Category Tabs */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveType(t.id)}
              style={{
                padding: '10px 16px',
                borderRadius: '10px',
                border: active ? 'none' : '1px solid #E2E8F0',
                background: active ? 'linear-gradient(135deg, #00D256 0%, #008A38 100%)' : '#FFFFFF',
                color: active ? '#FFFFFF' : '#475569',
                fontWeight: 800,
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: active ? '0 4px 14px rgba(0, 184, 74, 0.25)' : 'none',
              }}
            >
              <Icon size={16} />
              <span>{t.label} ({t.count})</span>
            </button>
          );
        })}
      </div>

      {/* Feedback List */}
      {filtered.length === 0 ? (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E2E8F0',
            padding: '44px 20px',
            textAlign: 'center',
            color: '#64748B',
            fontSize: '0.92rem',
          }}
        >
          <MessageSquare size={32} color="#94A3B8" style={{ margin: '0 auto 10px auto', display: 'block' }} />
          No feedback received in this category yet.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {filtered.map((fb) => {
            const stars = Math.min(5, Math.max(1, Number(fb.rating) || 5));
            const senderName = fb.memberName || fb.guestName || fb.userName || 'User';
            const subInfo =
              activeType === 'trainer'
                ? `Trainer: ${fb.trainerName || '—'}${fb.taskTitle ? ` • ${fb.taskTitle}` : ''}`
                : activeType === 'plan'
                ? `Plan: ${fb.planName || '—'}`
                : `Trigger: ${fb.trigger === 'reception_call' ? 'Reception Contact' : 'Enquiry Completed'}`;

            return (
              <div
                key={fb.id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px solid #E2E8F0',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontWeight: 900, fontSize: '0.96rem', color: '#0F172A' }}>{senderName}</div>
                    <div style={{ fontSize: '0.76rem', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>{subInfo}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(fb)}
                    title="Delete Feedback"
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '8px',
                      border: '1px solid #FECACA',
                      backgroundColor: '#FEF2F2',
                      color: '#DC2626',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={15}
                      color={n <= stars ? '#F59E0B' : '#CBD5E1'}
                      fill={n <= stars ? '#F59E0B' : 'none'}
                    />
                  ))}
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0F172A', marginLeft: '6px' }}>
                    {stars}.0
                  </span>
                </div>

                <p style={{ margin: 0, fontSize: '0.84rem', color: '#334155', lineHeight: 1.5 }}>
                  {fb.comment || 'No comment provided.'}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
