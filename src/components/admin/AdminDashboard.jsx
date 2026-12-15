import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  CreditCard,
  Dumbbell,
  BarChart3,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  ShieldCheck,
  Bell,
  ArrowLeft,
  Building2,
  MessageSquare,
  Settings,
  UserCheck,
  Phone,
  Edit3,
  Database,
  Star,
} from 'lucide-react';
import { doc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import {
  BRANCHES,
  INITIAL_PLANS,
  INITIAL_ADDON_REVENUE,
} from './initialData';
import {
  seedInitialDataIfEmpty,
  purgeAllDummyDataFromFirestore,
  subscribeToCollection,
  deduplicateById,
} from '../../services/firestoreService';
import { useAuth } from '../../context/AuthContext';
import BranchesTab from './BranchesTab';
import MembersTab from './MembersTab';
import PlansRenewalsTab from './PlansRenewalsTab';
import TrainersTab from './TrainersTab';
import AnalyticsTab from './AnalyticsTab';
import InquiriesTab from './InquiriesTab';
import SettingsTab from './SettingsTab';
import GuestsTab from './GuestsTab';
import ExercisesTab from './ExercisesTab';
import DataBackupTab from './DataBackupTab';
import FeedbacksTab from './FeedbacksTab';
import GuestFeedbackTab from './GuestFeedbackTab';

export default function AdminDashboard({ adminInfo: propAdminInfo, onLogout: propOnLogout, plans: propPlans, setPlans: propSetPlans }) {
  const { adminSession: contextAdminSession, logout } = useAuth();
  const navigate = useNavigate();

  const adminInfo = propAdminInfo || contextAdminSession;
  const isSuperAdmin = adminInfo?.role === 'Super Admin';

  const [selectedBranch, setSelectedBranch] = useState('vishrambag');
  const [activeTab, setActiveTab] = useState('members');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [settingsSubTab, setSettingsSubTab] = useState('home');
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(true);

  // Keep branch locked to manager's branch or allow super admin to switch
  useEffect(() => {
    if (adminInfo) {
      if (adminInfo.role === 'Super Admin') {
        setSelectedBranch((prev) => (prev ? prev : 'all'));
      } else if (adminInfo.branchId) {
        setSelectedBranch(adminInfo.branchId);
      }
    }
  }, [adminInfo]);

  // Prevent branch managers from accessing super-admin-only tabs
  useEffect(() => {
    if (!isSuperAdmin && activeTab === 'settings') {
      setActiveTab('members');
    }
  }, [isSuperAdmin, activeTab]);

  // Clean state - strictly direct from Firebase Firestore, ZERO localStorage
  const [members, setMembers] = useState([]);
  const [membershipRequests, setMembershipRequests] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [addonRevenue, setAddonRevenue] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [guests, setGuests] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [helplines, setHelplines] = useState({ vishrambag: '7798001777', vijaynagar: '9172848777' });
  const [isEditingHelpline, setIsEditingHelpline] = useState(false);
  const [helplineDraft, setHelplineDraft] = useState('');

  // Managed plans (synced live from Firestore)
  const [localPlans, setLocalPlans] = useState(INITIAL_PLANS);
  const plans = propPlans || localPlans;
  const setPlans = propSetPlans || setLocalPlans;

  // Real-time Firestore sync & database cleaning
  useEffect(() => {
    // 0. Purge all legacy dummy data keys from browser localStorage
    const keysToPurge = [
      'rf_admin_members_v3',
      'rf_admin_trainers_v3',
      'rf_admin_addons_v3',
      'rf_admin_members',
      'rf_admin_trainers',
      'rf_official_plans_v2',
      'rf_official_plans_v3',
    ];
    keysToPurge.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        // ignore
      }
    });

    // 1. Purge legacy dummy documents and seed official plans
    purgeAllDummyDataFromFirestore().catch(console.warn);
    seedInitialDataIfEmpty().catch(console.warn);

    // 2. Subscribe to Firestore members collection
    const unsubMembers = subscribeToCollection('members', (data) => {
      setMembers(deduplicateById(data || []));
    });

    // 3. Subscribe to Firestore trainers collection
    const unsubTrainers = subscribeToCollection('trainers', (data) => {
      setTrainers(deduplicateById(data || []));
    });

    // 4. Subscribe to Firestore plans collection
    const unsubPlans = subscribeToCollection('plans', (data) => {
      if (data && data.length > 0) {
        setPlans(deduplicateById(data));
      }
    });

    // 5. Subscribe to Firestore addons collection
    const unsubAddons = subscribeToCollection('addons', (data) => {
      setAddonRevenue(deduplicateById(data || []));
    });

    // 6. Subscribe to Firestore inquiries collection (real-time website leads)
    const unsubInquiries = subscribeToCollection('inquiries', (data) => {
      setInquiries(deduplicateById(data || []));
    });

    // 7. Subscribe to Firestore guests collection
    const unsubGuests = subscribeToCollection('guests', (data) => {
      setGuests(deduplicateById(data || []));
    });

    // 8. Subscribe to Firestore membership_requests collection (Android app requests)
    const unsubRequests = subscribeToCollection('membership_requests', (data) => {
      setMembershipRequests(deduplicateById(data || []));
    });

    // 9. Subscribe to Firestore exercises collection (synced with Android Workout Templates)
    const unsubExercises = subscribeToCollection('exercises', (data) => {
      setExercises(deduplicateById(data || []));
    });

    // 10. Subscribe to Firestore system/helplines for branch-wise Reception Helpline
    const unsubHelplines = onSnapshot(
      doc(db, 'system', 'helplines'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setHelplines({
            vishrambag: data.vishrambag || '7798001777',
            vijaynagar: data.vijaynagar || '9172848777',
          });
        }
      },
      () => {}
    );

    // 11. Subscribe to Firestore feedbacks collection (Trainer, Plan, Guest Feedback)
    const unsubFeedbacks = subscribeToCollection('feedbacks', (data) => {
      setFeedbacks(deduplicateById(data || []));
    });

    return () => {
      if (unsubMembers) unsubMembers();
      if (unsubTrainers) unsubTrainers();
      if (unsubPlans) unsubPlans();
      if (unsubAddons) unsubAddons();
      if (unsubInquiries) unsubInquiries();
      if (unsubGuests) unsubGuests();
      if (unsubRequests) unsubRequests();
      if (unsubExercises) unsubExercises();
      if (unsubHelplines) unsubHelplines();
      if (unsubFeedbacks) unsubFeedbacks();
    };
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const handleLogout = async () => {
    if (propOnLogout) {
      propOnLogout();
    }
    await logout();
    navigate('/login', { replace: true });
  };

  // Scope records to selectedBranch
  const effectiveBranchId = isSuperAdmin ? selectedBranch : adminInfo?.branchId || 'vishrambag';
  const currentBranchMeta = BRANCHES.find((b) => b.id === effectiveBranchId);

  const normalizedRequests = membershipRequests.map((req) => {
    const createdStr =
      req.createdAt?.toDate
        ? req.createdAt.toDate().toISOString().split('T')[0]
        : typeof req.createdAt === 'string'
        ? req.createdAt
        : new Date().toISOString().split('T')[0];

    return {
      id: String(req.id || ''),
      memberId: req.memberId ? String(req.memberId) : '',
      name: String(req.fullName || req.name || 'Android Request'),
      phone: String(req.mobileNumber || req.phone || ''),
      email: String(req.authEmail || req.email || ''),
      branchId:
        String(req.branchId || 'vishrambag').toLowerCase() === 'vijaynagar'
          ? 'branch2'
          : String(req.branchId || 'vishrambag').toLowerCase(),
      planName: String(req.planName || 'Pending Approval'),
      status: String(req.status || 'Active'),
      expiryDate: typeof req.expiryDate === 'string' ? req.expiryDate : '',
      joinDate: typeof req.joinDate === 'string' && req.joinDate ? req.joinDate : createdStr,
      createdAt: createdStr,
      trainerName: String(req.trainerName || 'Unassigned'),
      gender: String(req.gender || ''),
      age: req.age ? String(req.age) : '',
      address: String(req.address || ''),
      dateOfBirth: String(req.dateOfBirth || ''),
      notes: String(req.notes || ''),
      planPrice: req.planPrice ? Number(req.planPrice) : 0,
      isFromAndroidRequest: true,
    };
  });

  const requestById = new Map(normalizedRequests.map((r) => [r.id, r]));
  const mergedMembers = members
    .map((m) => {
      const req = requestById.get(m.id);
      if (!req) return m;
      return {
        ...req,
        ...m,
        name: m.name || req.name,
        phone: m.phone || req.phone,
        planName: m.planName || req.planName,
        branchId: m.branchId || req.branchId,
        expiryDate: m.expiryDate || req.expiryDate,
      };
    })
    .filter((m) => Boolean(m.name || m.fullName));

  const existingIds = new Set(
    members.flatMap((m) => [m.id, m.memberId].filter(Boolean))
  );
  const existingPhones = new Set(
    members
      .map((m) => String(m.phone || '').replace(/\D/g, '').slice(-10))
      .filter((p) => p.length === 10)
  );
  const combinedMembers = [
    ...normalizedRequests.filter((r) => {
      if (existingIds.has(r.id)) return false;
      if (r.memberId && existingIds.has(r.memberId)) return false;
      const rPhone = String(r.phone || '').replace(/\D/g, '').slice(-10);
      if (rPhone.length === 10 && existingPhones.has(rPhone)) return false;
      return true;
    }),
    ...mergedMembers,
  ];

  const scopedMembers =
    effectiveBranchId === 'all'
      ? combinedMembers
      : combinedMembers.filter((m) => {
          const b = (m.branchId || 'vishrambag').toLowerCase();
          if (effectiveBranchId === 'branch2') return b === 'branch2' || b === 'vijaynagar';
          return b === effectiveBranchId;
        });
  const scopedTrainers =
    effectiveBranchId === 'all'
      ? trainers
      : trainers.filter((t) => t.branchId === effectiveBranchId);
  const scopedAddons =
    effectiveBranchId === 'all'
      ? addonRevenue
      : addonRevenue.filter(
          (a) =>
            a.branchId === effectiveBranchId ||
            (effectiveBranchId === 'branch2' && a.branchId === 'vijaynagar') ||
            (effectiveBranchId === 'vijaynagar' && a.branchId === 'branch2')
        );

  const activeMembersCount = scopedMembers.filter((m) => m.status === 'Active').length;
  const expiringCount = scopedMembers.filter((m) => {
    if (m.status !== 'Active') return false;
    const diff = Math.ceil(
      (new Date(m.expiryDate) - new Date('2026-11-18')) / (1000 * 60 * 60 * 24)
    );
    return diff <= 15;
  }).length;

  const isFeedbackInquiry = (inq) => {
    const type = String(inq?.type || '').toLowerCase();
    const service = String(inq?.service || '').toLowerCase();
    return type.includes('feedback') || service.includes('feedback');
  };

  const websiteInquiries = inquiries.filter((inq) => !isFeedbackInquiry(inq));
  const newInquiriesCount = websiteInquiries.filter((inq) => inq.status === 'New').length;

  const navItems = [
    { id: 'members', label: 'Member Management', icon: Users, badge: activeMembersCount },
    { id: 'guests', label: 'Guest Management', icon: UserCheck, badge: guests.length > 0 ? guests.length : null },
    {
      id: 'plans',
      label: 'Plans & Renewals',
      icon: CreditCard,
      badge: expiringCount > 0 ? `${expiringCount} Due` : null,
    },
    { id: 'trainers', label: 'Trainer Management', icon: Dumbbell, badge: scopedTrainers.length },
    { id: 'exercises', label: 'Exercise Management', icon: Dumbbell, badge: exercises.length > 0 ? exercises.length : null },
    {
      id: 'inquiries',
      label: 'Website Inquiries',
      icon: MessageSquare,
      badge: newInquiriesCount > 0 ? `${newInquiriesCount} New` : null,
    },
    {
      id: 'guest_feedback',
      label: 'Guest Call Feedback',
      icon: Star,
      badge: null,
    },
    { id: 'analytics', label: 'Revenue & Analytics', icon: BarChart3, badge: null },
    {
      id: 'feedbacks',
      label: 'Member & Guest Feedback',
      icon: Star,
      badge: feedbacks.filter((f) => {
        const b = String(f.branchId || '').toLowerCase();
        if (!b) return true;
        if (effectiveBranchId === 'branch2' || effectiveBranchId === 'vijaynagar') {
          return b === 'branch2' || b === 'vijaynagar';
        }
        return b === 'vishrambag';
      }).length || null,
    },
    { id: 'backup', label: 'Data Backup', icon: Database, badge: null },
    ...(isSuperAdmin
      ? [{ id: 'settings', label: 'Website Settings', icon: Settings, badge: 'CMS' }]
      : []),
  ];

  const handleInspectBranch = (branchId) => {
    setSelectedBranch(branchId);
    setActiveTab('members');
    const b = BRANCHES.find((br) => br.id === branchId);
    showToast(`Switched view to ${b?.name || branchId}`);
  };

  const SidebarContent = () => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: '#FFFFFF',
        color: '#0F172A',
        userSelect: 'none',
      }}
    >
      {/* 1. FIXED BRAND HEADER — Never clipped, never scrolled away */}
      <div
        style={{
          flexShrink: 0,
          padding: '20px 18px 16px',
          borderBottom: '1px solid #F1F5F9',
          backgroundColor: '#FFFFFF',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <img
            src="/respire_logo_web.png"
            alt="Respire Fitness"
            style={{
              height: '42px',
              width: 'auto',
              maxWidth: '185px',
              objectFit: 'contain',
              display: 'block',
            }}
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = '/respire_logo_transparent.png';
            }}
          />
          {/* Mobile drawer close button */}
          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="admin-mobile-toggle"
            aria-label="Close sidebar"
            style={{
              background: '#F1F5F9',
              border: 'none',
              borderRadius: '8px',
              color: '#64748B',
              cursor: 'pointer',
              padding: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Active Branch Display - Only show when a specific branch is active; Never show 'All Branches' */}
        {selectedBranch !== 'all' && (currentBranchMeta || adminInfo?.branchName) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 12px',
              borderRadius: '10px',
              backgroundColor: 'rgba(0, 184, 74, 0.08)',
              border: '1px solid rgba(0, 184, 74, 0.25)',
              fontSize: '0.78rem',
              color: '#008A38',
              fontWeight: 800,
            }}
          >
            <Building2 size={14} color="#008A38" style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {currentBranchMeta?.name || adminInfo?.branchName}
            </span>
          </div>
        )}
      </div>

      {/* 2. SCROLLABLE NAVIGATION LINKS */}
      <div
        className="admin-sidebar-scroll"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px 12px',
          backgroundColor: '#FFFFFF',
        }}
      >
        <div
          style={{
            fontSize: '0.65rem',
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: '#94A3B8',
            textTransform: 'uppercase',
            padding: '0 8px 10px',
          }}
        >
          Navigation
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isDueBadge = item.id === 'plans' && String(item.badge || '').includes('Due');
            const isNewBadge = item.id === 'inquiries' && String(item.badge || '').includes('New');

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileSidebarOpen(false);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: active
                    ? 'linear-gradient(135deg, #00D256 0%, #008A38 100%)'
                    : 'transparent',
                  color: active ? '#FFFFFF' : '#475569',
                  fontWeight: active ? 800 : 600,
                  fontSize: '0.86rem',
                  textAlign: 'left',
                  border: 'none',
                  boxShadow: active ? '0 4px 14px rgba(0, 184, 74, 0.28)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    e.currentTarget.style.backgroundColor = '#F8FAFC';
                    e.currentTarget.style.color = '#0F172A';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.color = '#475569';
                  }
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <Icon
                    size={17}
                    color={active ? '#FFFFFF' : '#64748B'}
                    style={{ flexShrink: 0 }}
                  />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.label}
                  </span>
                </span>

                {item.badge !== null && (
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: '999px',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      flexShrink: 0,
                      letterSpacing: '0.02em',
                      ...(isDueBadge
                        ? {
                            backgroundColor: '#FEF3C7',
                            border: '1px solid #FDE68A',
                            color: '#B45309',
                          }
                        : isNewBadge
                        ? {
                            backgroundColor: '#EFF6FF',
                            border: '1px solid #BFDBFE',
                            color: '#1D4ED8',
                          }
                        : active
                        ? {
                            backgroundColor: 'rgba(255, 255, 255, 0.25)',
                            border: '1px solid rgba(255, 255, 255, 0.4)',
                            color: '#FFFFFF',
                          }
                        : {
                            backgroundColor: '#F1F5F9',
                            border: '1px solid #E2E8F0',
                            color: '#64748B',
                          }),
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 3. PINNED BOTTOM FOOTER */}
      <div
        style={{
          flexShrink: 0,
          padding: '14px 14px 18px',
          borderTop: '1px solid #F1F5F9',
          backgroundColor: '#FFFFFF',
        }}
      >
        {/* Logout Option Only */}
        <button
          onClick={handleLogout}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '11px 16px',
            borderRadius: '10px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#DC2626',
            fontSize: '0.86rem',
            fontWeight: 800,
            cursor: 'pointer',
            transition: 'all 0.18s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#DC2626';
            e.currentTarget.style.color = '#FFFFFF';
            e.currentTarget.style.borderColor = '#DC2626';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#FEF2F2';
            e.currentTarget.style.color = '#DC2626';
            e.currentTarget.style.borderColor = '#FECACA';
          }}
        >
          <LogOut size={16} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#F8FAFC' }}>
      {/* Desktop Persistent White Executive Sidebar */}
      <aside
        style={{
          width: '264px',
          backgroundColor: '#FFFFFF',
          color: '#0F172A',
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          height: '100vh',
          display: 'none',
          borderRight: '1px solid #E2E8F0',
          zIndex: 90,
        }}
        className="admin-desktop-sidebar"
      >
        <SidebarContent />
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
          }}
          onClick={() => setMobileSidebarOpen(false)}
        >
          <div
            style={{
              width: '280px',
              backgroundColor: '#FFFFFF',
              height: '100%',
              boxShadow: '4px 0 28px rgba(15, 23, 42, 0.15)',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Crisp White Top Header Bar */}
        <header
          className="admin-header"
          style={{
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
            padding: '14px 28px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            position: 'sticky',
            top: 0,
            zIndex: 100,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="admin-mobile-toggle"
              style={{
                padding: '8px',
                borderRadius: '8px',
                backgroundColor: '#F1F5F9',
                color: '#0F172A',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <Menu size={20} />
            </button>
            <div>
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: '#008A38',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                {currentBranchMeta
                  ? `${currentBranchMeta.name} • ${currentBranchMeta.phone}`
                  : 'Super Admin Master Control'}
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0F172A' }}>
                {`${currentBranchMeta?.shortName || 'Vishrambag Branch'} Manager Dashboard`}
              </div>
            </div>
          </div>

          <div className="admin-header-right" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {(() => {
              const branchKey = effectiveBranchId === 'branch2' || effectiveBranchId === 'vijaynagar' ? 'vijaynagar' : 'vishrambag';
              const currentHelpline = helplines[branchKey] || '';
              if (isEditingHelpline) {
                return (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const clean = helplineDraft.trim();
                      if (!clean) return;
                      setHelplines((prev) => ({ ...prev, [branchKey]: clean }));
                      setIsEditingHelpline(false);
                      showToast(`Reception Helpline updated for ${branchKey === 'vijaynagar' ? 'Vijaynagar' : 'Vishrambag'}!`);
                      await setDoc(
                        doc(db, 'system', 'helplines'),
                        { [branchKey]: clean, updatedAt: serverTimestamp() },
                        { merge: true }
                      ).catch(() => {});
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <input
                      type="tel"
                      autoFocus
                      required
                      value={helplineDraft}
                      onChange={(e) => setHelplineDraft(e.target.value)}
                      placeholder="Helpline number"
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '0.8rem',
                        width: '140px',
                        outline: 'none',
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: '#008A38',
                        color: '#FFFFFF',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingHelpline(false)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        backgroundColor: '#FFFFFF',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Cancel
                    </button>
                  </form>
                );
              }
              return (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 12px',
                    borderRadius: '10px',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    fontSize: '0.78rem',
                  }}
                >
                  <Phone size={13} color="#008A38" />
                  <span style={{ color: '#64748B', fontWeight: 700 }}>Reception Helpline:</span>
                  <span style={{ color: '#0F172A', fontWeight: 800 }}>{currentHelpline}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHelplineDraft(currentHelpline);
                      setIsEditingHelpline(true);
                    }}
                    title="Edit Reception Helpline"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#008A38',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      padding: '2px 4px',
                    }}
                  >
                    <Edit3 size={12} />
                    <span>Edit</span>
                  </button>
                </div>
              );
            })()}
          </div>
        </header>

        {/* Active Module Area */}
        <main
          className="admin-main-container"
          style={{
            padding: '26px 28px 60px',
            maxWidth: '1320px',
            width: '100%',
            margin: '0 auto',
          }}
        >
          {activeTab === 'branches' && isSuperAdmin && (
            <BranchesTab
              members={members}
              trainers={trainers}
              plans={plans}
              onSelectBranch={handleInspectBranch}
            />
          )}

          {activeTab === 'members' && (
            <MembersTab
              members={scopedMembers}
              setMembers={setMembers}
              plans={plans}
              trainers={scopedTrainers}
              activeBranchId={effectiveBranchId}
              isSuperAdmin={isSuperAdmin}
              showToast={showToast}
            />
          )}

          {activeTab === 'guests' && (
            <GuestsTab
              guests={guests}
              setGuests={setGuests}
              selectedBranch={effectiveBranchId}
              showToast={showToast}
            />
          )}

          {activeTab === 'plans' && (
            <PlansRenewalsTab
              plans={plans}
              setPlans={setPlans}
              members={scopedMembers}
              setMembers={setMembers}
              showToast={showToast}
              isSuperAdmin={true}
              activeBranchId={effectiveBranchId}
            />
          )}

          {activeTab === 'exercises' && (
            <ExercisesTab
              exercises={exercises}
              setExercises={setExercises}
              showToast={showToast}
            />
          )}

          {activeTab === 'trainers' && (
            <TrainersTab
              trainers={scopedTrainers}
              setTrainers={setTrainers}
              members={scopedMembers}
              setMembers={setMembers}
              activeBranchId={effectiveBranchId}
              isSuperAdmin={isSuperAdmin}
              showToast={showToast}
            />
          )}

          {activeTab === 'inquiries' && (
            <InquiriesTab
              inquiries={websiteInquiries}
              setInquiries={setInquiries}
              activeBranchId={effectiveBranchId}
              showToast={showToast}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsTab
              members={scopedMembers}
              plans={plans}
              addonRevenue={scopedAddons}
              setAddonRevenue={setAddonRevenue}
              activeBranchId={effectiveBranchId}
              showToast={showToast}
            />
          )}

          {activeTab === 'feedbacks' && (
            <FeedbacksTab
              feedbacks={[
                ...feedbacks,
                ...inquiries
                  .filter((inq) => {
                    const t = String(inq?.type || '').toLowerCase();
                    const s = String(inq?.service || '').toLowerCase();
                    return (t.includes('trainer') && t.includes('feedback')) || s.includes('trainer task feedback');
                  })
                  .map((inq) => ({
                    ...inq,
                    type: 'trainer',
                    memberName: inq.name || 'Member',
                    comment: inq.notes || '',
                    trainerName: inq.program || '',
                    rating: Number(inq.rating) || 5,
                    branchId: String(inq.branch || '').toLowerCase().includes('vijaynagar') ? 'vijaynagar' : 'vishrambag',
                    createdAt: inq.createdAt || inq.submittedAt,
                  })),
              ].filter((f) => {
                const b = String(f.branchId || '').toLowerCase();
                if (!b) return true;
                if (effectiveBranchId === 'branch2' || effectiveBranchId === 'vijaynagar') {
                  return b === 'branch2' || b === 'vijaynagar';
                }
                return b === 'vishrambag';
              })}
              showToast={showToast}
            />
          )}

          {activeTab === 'guest_feedback' && (
            <GuestFeedbackTab activeBranchId={effectiveBranchId} showToast={showToast} />
          )}

          {activeTab === 'backup' && (
            <DataBackupTab
              members={scopedMembers}
              trainers={scopedTrainers}
              plans={plans.filter((p) => {
                if (effectiveBranchId === 'branch2' || effectiveBranchId === 'vijaynagar') {
                  return p.branchId === 'branch2' || p.branchId === 'vijaynagar';
                }
                return p.branchId === 'vishrambag' || !p.branchId;
              })}
              exercises={exercises}
              addonRevenue={scopedAddons}
              helplines={helplines}
              inquiries={websiteInquiries.filter((inq) => {
                const b = String(inq.branch || inq.branchId || '').toLowerCase();
                if (!b) return true;
                if (effectiveBranchId === 'branch2' || effectiveBranchId === 'vijaynagar') {
                  return b.includes('vijaynagar') || b === 'branch2';
                }
                return b.includes('vishrambag');
              })}
              feedbacks={[
                ...feedbacks,
                ...inquiries.filter((inq) => isFeedbackInquiry(inq)),
              ].filter((f) => {
                const b = String(f.branchId || f.branch || '').toLowerCase();
                if (!b) return true;
                if (effectiveBranchId === 'branch2' || effectiveBranchId === 'vijaynagar') {
                  return b.includes('vijaynagar') || b === 'branch2';
                }
                return b.includes('vishrambag');
              })}
              activeBranchId={effectiveBranchId}
              showToast={showToast}
            />
          )}

          {activeTab === 'settings' && isSuperAdmin && (
            <SettingsTab
              activeSubTab={settingsSubTab}
              onSubTabChange={setSettingsSubTab}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Live Toast Feedback */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            padding: '12px 20px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
            zIndex: 2000,
            borderLeft: '4px solid #00C952',
            fontSize: '0.88rem',
            fontWeight: 700,
          }}
        >
          <CheckCircle2 size={18} color="#00C952" />
          <span>{toast}</span>
        </div>
      )}

      <style>{`
        @media (min-width: 992px) {
          .admin-desktop-sidebar {
            display: block !important;
          }
          .admin-mobile-toggle {
            display: none !important;
          }
        }
        .admin-sidebar-scroll::-webkit-scrollbar {
          width: 5px;
        }
        .admin-sidebar-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .admin-sidebar-scroll::-webkit-scrollbar-thumb {
          background: rgba(0, 0, 0, 0.08);
          border-radius: 4px;
        }
        .admin-sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(0, 0, 0, 0.16);
        }
      `}</style>
    </div>
  );
}
