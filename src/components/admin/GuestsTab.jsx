import React, { useState, useEffect, useMemo } from 'react';
import {
  UserCheck,
  Search,
  Plus,
  Phone,
  Trash2,
  MessageCircle,
  X,
  Video,
  Clock,
  IndianRupee,
  FileText,
  Layers,
  Edit3,
  Dumbbell,
  Users,
  ExternalLink,
  CheckCircle2,
  Filter,
  ChevronDown,
} from 'lucide-react';
import {
  doc,
  setDoc,
  deleteDoc,
  collection,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../firebase';

const getYouTubeEmbedUrl = (url) => {
  if (!url) return null;
  const match = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
};

const DEFAULT_CATEGORIES = [
  {
    id: 'cat_gym',
    name: 'Gym',
    description: 'Full access to strength bay, cardio floor, free weights, and locker/shower facilities.',
    fees: 200,
    timing: '05:30 AM - 10:00 PM',
    videoUrl: '',
    trainerName: 'Floor Coach',
    capacity: 'Open Floor',
    benefits: 'Biometric Check-in, Locker & Shower, Basic Guidance',
  },
  {
    id: 'cat_zumba',
    name: 'Zumba',
    description: 'High-energy dance fitness group session with certified Zumba instructor.',
    fees: 250,
    timing: '07:00 AM - 08:00 AM & 06:00 PM - 07:00 PM',
    videoUrl: '',
    trainerName: 'Zumba Coach',
    capacity: '25 Members / Batch',
    benefits: 'Group Energy, Calorie Burn, Music & Cardio',
  },
  {
    id: 'cat_laser',
    name: 'Laser',
    description: 'Specialized laser recovery & body sculpting guest session by appointment.',
    fees: 500,
    timing: '10:00 AM - 07:00 PM (By Appointment)',
    videoUrl: '',
    trainerName: 'Specialist',
    capacity: '1-on-1 Session',
    benefits: 'Consultation Included, Private Room, Post-Care Guide',
  },
];

export default function GuestsTab({
  guests = [],
  setGuests,
  selectedBranch = 'all',
  showToast,
}) {
  const [activeSubTab, setActiveSubTab] = useState('categories'); // 'categories' | 'visits'
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [selectedCategoryId, setSelectedCategoryId] = useState('cat_gym');

  // Category Modals & Per-Field Inline Editing
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [editingField, setEditingField] = useState(null); // 'fees' | 'timing' | 'videoUrl' | 'description' | 'memberInfo' | null
  const [fieldDraft, setFieldDraft] = useState({});

  // Guest Visit States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [isAddGuestOpen, setIsAddGuestOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [guestForm, setGuestForm] = useState({
    name: '',
    phone: '',
    branchId: selectedBranch !== 'all' ? selectedBranch : 'vishrambag',
    categoryName: 'Gym',
    feePaid: '200',
    timing: '05:30 AM - 10:00 PM',
    notes: '',
  });

  // Subscribe to guest_categories in Firestore
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'guest_categories'),
      (snap) => {
        if (!snap.empty) {
          const firestoreList = snap.docs
            .map((d) => {
              const data = d.data();
              const def = DEFAULT_CATEGORIES.find((dc) => dc.id === d.id);
              const resolvedName = (data.name && String(data.name).trim()) || def?.name || '';
              return { ...(def || {}), ...data, id: d.id, name: resolvedName };
            })
            .filter((c) => c.name && c.name.trim() !== '');
          const firestoreIds = new Set(firestoreList.map((c) => c.id));
          const merged = [
            ...DEFAULT_CATEGORIES.filter((dc) => !firestoreIds.has(dc.id)),
            ...firestoreList,
          ];
          setCategories(merged);
          if (!merged.find((c) => c.id === selectedCategoryId)) {
            setSelectedCategoryId(merged[0]?.id || '');
          }
        }
      },
      (err) => {
        console.warn('guest_categories listener fallback to defaults:', err);
      }
    );
    return () => unsub();
  }, []);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || categories[0],
    [categories, selectedCategoryId]
  );

  // Card Modal State (Add / Edit Item under Selected Category)
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [cardForm, setCardForm] = useState({
    title: '',
    imageUrl: '',
    videoUrl: '',
    description: '',
    fees: '',
    timing: '',
  });

  const currentCards = useMemo(() => {
    if (!selectedCategory) return [];
    if (Array.isArray(selectedCategory.items) && selectedCategory.items.length > 0) {
      return selectedCategory.items;
    }
    return [
      {
        id: `${selectedCategory.id}_default`,
        title: `${selectedCategory.name} Session`,
        imageUrl: selectedCategory.imageUrl || 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&q=80',
        videoUrl: selectedCategory.videoUrl || '',
        description: selectedCategory.description || '',
        fees: selectedCategory.fees ?? 200,
        timing: selectedCategory.timing || '06:00 AM - 09:00 PM',
      },
    ];
  }, [selectedCategory]);

  const openAddCardModal = () => {
    setEditingCard(null);
    setCardForm({
      title: `${selectedCategory?.name || 'Guest'} Pass`,
      imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&q=80',
      videoUrl: '',
      description: '',
      fees: '200',
      timing: '06:00 AM - 09:00 PM',
    });
    setIsCardModalOpen(true);
  };

  const openEditCardModal = (card) => {
    setEditingCard(card);
    setCardForm({
      title: card.title || '',
      imageUrl: card.imageUrl || '',
      videoUrl: card.videoUrl || '',
      description: card.description || '',
      fees: card.fees ?? '',
      timing: card.timing || '',
    });
    setIsCardModalOpen(true);
  };

  const handleSaveCard = async (e) => {
    e.preventDefault();
    if (!selectedCategory) return;

    const newItem = {
      id: editingCard ? editingCard.id : `item_${Date.now()}`,
      title: cardForm.title.trim() || `${selectedCategory.name} Session`,
      imageUrl: cardForm.imageUrl.trim(),
      videoUrl: cardForm.videoUrl.trim(),
      description: cardForm.description.trim(),
      fees: Number(cardForm.fees) || 0,
      timing: cardForm.timing.trim(),
    };

    const updatedItems = editingCard
      ? currentCards.map((c) => (c.id === editingCard.id ? newItem : c))
      : [...currentCards, newItem];

    const updatedCat = { ...selectedCategory, items: updatedItems };

    setCategories((prev) => prev.map((c) => (c.id === selectedCategory.id ? updatedCat : c)));
    setIsCardModalOpen(false);
    showToast?.(editingCard ? 'Updated!' : 'Added!');

    setDoc(
      doc(db, 'guest_categories', selectedCategory.id),
      { name: selectedCategory.name, items: updatedItems, updatedAt: serverTimestamp() },
      { merge: true }
    ).catch((err) => {
      console.warn('Firestore save notice:', err);
      showToast?.(`Firebase Error: ${err.message}`);
    });
  };

  const handleDeleteCard = (card) => {
    if (!selectedCategory) return;
    const updatedItems = currentCards.filter((c) => c.id !== card.id);
    const updatedCat = { ...selectedCategory, items: updatedItems };

    setCategories((prev) => prev.map((c) => (c.id === selectedCategory.id ? updatedCat : c)));
    showToast?.(`Deleted "${card.title}"`);

    setDoc(
      doc(db, 'guest_categories', selectedCategory.id),
      { name: selectedCategory.name, items: updatedItems, updatedAt: serverTimestamp() },
      { merge: true }
    ).catch((err) => {
      console.warn('Firestore delete notice:', err);
    });
  };
  useEffect(() => {
    setEditingField(null);
  }, [selectedCategoryId]);

  const startEditField = (field) => {
    if (!selectedCategory) return;
    setEditingField(field);
    if (field === 'memberInfo') {
      setFieldDraft({
        trainerName: selectedCategory.trainerName || '',
        capacity: selectedCategory.capacity || '',
        benefits: selectedCategory.benefits || '',
      });
    } else {
      setFieldDraft({ [field]: selectedCategory[field] ?? '' });
    }
  };

  const handleSaveField = async (e) => {
    e.preventDefault();
    if (!selectedCategory || !editingField) return;

    const updates =
      editingField === 'fees'
        ? { fees: Number(fieldDraft.fees) || 0 }
        : editingField === 'memberInfo'
        ? {
            trainerName: (fieldDraft.trainerName || '').trim(),
            capacity: (fieldDraft.capacity || '').trim(),
            benefits: (fieldDraft.benefits || '').trim(),
          }
        : { [editingField]: (fieldDraft[editingField] || '').trim() };

    const updated = { ...selectedCategory, ...updates };

    try {
      await setDoc(
        doc(db, 'guest_categories', selectedCategory.id),
        { ...updates, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (err) {
      console.warn('Firestore update failed, updating local:', err);
    }

    setCategories((prev) =>
      prev.map((c) => (c.id === selectedCategory.id ? updated : c))
    );
    setEditingField(null);
    showToast?.(`"${selectedCategory.name}" updated!`);
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;

    const id = `cat_${Date.now()}`;
    const newCat = {
      id,
      name: trimmed,
      description: `${trimmed} guest session & trial access.`,
      fees: 200,
      timing: '06:00 AM - 09:00 PM',
      videoUrl: '',
      trainerName: 'Assigned Coach',
      capacity: '20 Members',
      benefits: 'Full Session Access, Locker & Shower',
    };

    try {
      await setDoc(doc(db, 'guest_categories', id), {
        ...newCat,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Firestore save failed, updating local state:', err);
      setCategories((prev) => [...prev, newCat]);
    }

    setSelectedCategoryId(id);
    setNewCategoryName('');
    setIsAddCategoryOpen(false);
    setEditingField(null);
    showToast?.(`Category "${trimmed}" added!`);
  };

  const handleDeleteCategory = async (cat) => {
    try {
      await deleteDoc(doc(db, 'guest_categories', cat.id));
    } catch (err) {
      console.warn(err);
    }
    const remaining = categories.filter((c) => c.id !== cat.id);
    setCategories(remaining);
    if (selectedCategoryId === cat.id) {
      setSelectedCategoryId(remaining[0]?.id || '');
    }
    showToast?.(`Removed "${cat.name}"`);
  };

  const filteredGuests = useMemo(() => {
    return guests
      .filter((g) => {
        if (selectedBranch !== 'all') {
          const b = g.branchId || 'vishrambag';
          if (selectedBranch === 'branch2' || selectedBranch === 'vijaynagar') {
            if (b !== 'branch2' && b !== 'vijaynagar') return false;
          } else if (b !== selectedBranch) {
            return false;
          }
        }
        if (statusFilter !== 'All' && (g.status || 'Checked In') !== statusFilter) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            (g.name || '').toLowerCase().includes(q) ||
            (g.phone || '').toLowerCase().includes(q) ||
            (g.visitType || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || ''));
  }, [guests, selectedBranch, statusFilter, searchQuery]);

  const handleOpenAddGuest = (presetCategory = null) => {
    const cat = presetCategory || selectedCategory || categories[0];
    setGuestForm({
      name: '',
      phone: '',
      branchId: selectedBranch !== 'all' ? selectedBranch : 'vishrambag',
      categoryName: cat?.name || 'Gym',
      feePaid: String(cat?.fees ?? 200),
      timing: cat?.timing || '06:00 AM - 09:00 PM',
      notes: '',
    });
    setIsAddGuestOpen(true);
  };

  const handleAddGuest = async (e) => {
    e.preventDefault();
    if (!guestForm.name.trim() || !guestForm.phone.trim()) {
      showToast?.('Please enter guest name and phone number');
      return;
    }

    setIsSaving(true);
    const id = `guest_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    const newGuest = {
      id,
      name: guestForm.name.trim(),
      phone: guestForm.phone.trim(),
      branchId: guestForm.branchId,
      visitType: guestForm.categoryName,
      feePaid: Number(guestForm.feePaid) || 0,
      timing: guestForm.timing.trim(),
      notes: guestForm.notes.trim(),
      visitDate: today,
      status: 'Checked In',
    };

    try {
      await setDoc(doc(db, 'guests', id), {
        ...newGuest,
        createdAt: serverTimestamp(),
      });
      setIsAddGuestOpen(false);
      setActiveSubTab('visits');
      showToast?.(`Guest "${newGuest.name}" checked in for ${newGuest.visitType}!`);
    } catch (err) {
      console.error('Error saving guest:', err);
      setGuests?.((prev) => [newGuest, ...prev]);
      setIsAddGuestOpen(false);
      setActiveSubTab('visits');
      showToast?.(`Guest "${newGuest.name}" added!`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (guest, nextStatus) => {
    try {
      await setDoc(
        doc(db, 'guests', guest.id),
        { status: nextStatus, updatedAt: serverTimestamp() },
        { merge: true }
      );
      showToast?.(`Updated ${guest.name} to ${nextStatus}`);
    } catch (err) {
      setGuests?.((prev) =>
        prev.map((g) => (g.id === guest.id ? { ...g, status: nextStatus } : g))
      );
    }
  };

  const handleDeleteGuest = async (guest) => {
    if (!window.confirm(`Remove guest record for ${guest.name}?`)) return;
    try {
      await deleteDoc(doc(db, 'guests', guest.id));
      showToast?.(`Removed guest ${guest.name}`);
    } catch (err) {
      setGuests?.((prev) => prev.filter((g) => g.id !== guest.id));
    }
  };

  const handleWhatsApp = (guest) => {
    const cleanPhone = (guest.phone || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone) return;
    const msg = encodeURIComponent(
      `Hi ${guest.name}, thank you for visiting Respire Fitness for ${guest.visitType}! Hope you had a great session. Let us know if you'd like to join our membership.`
    );
    window.open(`https://wa.me/91${cleanPhone}?text=${msg}`, '_blank');
  };

  const totalRevenue = filteredGuests.reduce((sum, g) => sum + (Number(g.feePaid) || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Clean Header Row (Matching Admin Panel Theme) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.55rem', fontWeight: 900, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <UserCheck size={24} color="#008A38" />
            <span>Guest Management</span>
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#64748B', margin: '4px 0 0 0' }}>
            Manage guest categories (Gym, Zumba, Laser & more), videos, fees, timings & visitor check-ins.
          </p>
        </div>
      </div>

      {/* SECTION 1: CATEGORIES & PACKAGES */}
      {activeSubTab === 'categories' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Simple Right-Side Category Filter */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsFilterOpen((prev) => !prev)}
              style={{
                padding: '9px 14px',
                borderRadius: '10px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              }}
            >
              <Filter size={15} color="#475569" />
              <span>Filter: {selectedCategory?.name || 'Select'}</span>
              <ChevronDown size={15} color="#64748B" />
            </button>

            {isFilterOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  minWidth: '200px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: '10px',
                  boxShadow: '0 10px 25px rgba(15, 23, 42, 0.1)',
                  zIndex: 50,
                  overflow: 'hidden',
                }}
              >
                {categories
                  .filter((cat) => cat && cat.name && String(cat.name).trim() !== '')
                  .map((cat) => {
                  const isSelected = cat.id === selectedCategory?.id;
                  return (
                    <div
                      key={cat.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottom: '1px solid #F1F5F9',
                        backgroundColor: isSelected ? '#F1F5F9' : '#FFFFFF',
                        paddingRight: '8px',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategoryId(cat.id);
                          setEditingField(null);
                          setIsFilterOpen(false);
                        }}
                        style={{
                          flex: 1,
                          textAlign: 'left',
                          padding: '10px 14px',
                          border: 'none',
                          backgroundColor: 'transparent',
                          color: '#0F172A',
                          fontSize: '0.84rem',
                          fontWeight: isSelected ? 800 : 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span>{cat.name}</span>
                        {isSelected && <span style={{ fontSize: '0.75rem', color: '#475569' }}>✓</span>}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCategory(cat);
                        }}
                        title={`Remove ${cat.name}`}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#94A3B8',
                          cursor: 'pointer',
                          padding: '4px 6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  );
                })}
                <form
                  onSubmit={(e) => {
                    handleAddCategory(e);
                    setIsFilterOpen(false);
                  }}
                  style={{
                    padding: '8px 10px',
                    backgroundColor: '#F8FAFC',
                    borderTop: '1px solid #E2E8F0',
                    display: 'flex',
                    gap: '6px',
                    alignItems: 'center',
                  }}
                >
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Add category..."
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.8rem',
                      backgroundColor: '#FFFFFF',
                      color: '#0F172A',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      padding: '6px 10px',
                      borderRadius: '6px',
                      border: '1px solid #CBD5E1',
                      backgroundColor: '#FFFFFF',
                      color: '#0F172A',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Add
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Selected Category Details Card */}
          {selectedCategory && (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '18px',
                border: '1px solid #E2E8F0',
                overflow: 'hidden',
                boxShadow: '0 6px 20px rgba(15, 23, 42, 0.04)',
              }}
            >
              {/* Card Header */}
              <div
                style={{
                  padding: '18px 22px',
                  borderBottom: '1px solid #E2E8F0',
                  backgroundColor: '#F8FAFC',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      backgroundColor: '#ECFDF3',
                      color: '#008A38',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Dumbbell size={20} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0F172A' }}>
                      {selectedCategory.name} — Guest Details
                    </h3>
                    <span style={{ fontSize: '0.76rem', color: '#64748B', fontWeight: 600 }}>
                      Configure video, description, fees, timing & member benefits
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    onClick={openAddCardModal}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '9px',
                      backgroundColor: '#0F172A',
                      color: '#FFFFFF',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Plus size={14} />
                    <span>Add New</span>
                  </button>
                </div>
              </div>

              {/* Card Body: Professional Media + Info Cards Grid */}
              <div style={{ padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '18px' }}>
                {currentCards.map((card) => (
                  <div
                    key={card.id}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '14px',
                      border: '1px solid #E2E8F0',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
                    }}
                  >
                    {/* Image / Video Header with Edit Icon Overlay */}
                    <div style={{ position: 'relative', height: '165px', backgroundColor: '#F1F5F9' }}>
                      {card.imageUrl ? (
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      ) : getYouTubeEmbedUrl(card.videoUrl) ? (
                        <iframe
                          src={getYouTubeEmbedUrl(card.videoUrl)}
                          title={card.title}
                          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: '0.82rem', fontWeight: 700 }}>
                          No Image / Video
                        </div>
                      )}
                      <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => openEditCardModal(card)}
                          title="Edit Details"
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '9px',
                            backgroundColor: 'rgba(255, 255, 255, 0.95)',
                            color: '#0F172A',
                            border: '1px solid #E2E8F0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                          }}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCard(card)}
                          title="Delete Card"
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '9px',
                            backgroundColor: 'rgba(254, 242, 242, 0.95)',
                            color: '#DC2626',
                            border: '1px solid #FECACA',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {/* Card Details */}
                    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0F172A' }}>{card.title}</h4>
                        <span style={{ fontSize: '1rem', fontWeight: 900, color: '#008A38', flexShrink: 0 }}>
                          ₹{Number(card.fees || 0).toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>
                        <Clock size={13} color="#64748B" />
                        <span>{card.timing || 'Not set'}</span>
                      </div>

                      <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748B', lineHeight: 1.5, flex: 1 }}>
                        {card.description || 'No description added.'}
                      </p>

                      {card.videoUrl && (
                        <a
                          href={card.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            marginTop: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: '#172C83',
                            textDecoration: 'none',
                          }}
                        >
                          <Video size={14} />
                          <span>Watch Video</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: GUEST VISITS */}
      {activeSubTab === 'visits' && (
        <>
          {/* Quick Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
            <div style={{ backgroundColor: '#FFFFFF', padding: '16px 18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Total Guests</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{filteredGuests.length}</div>
            </div>
            <div style={{ backgroundColor: '#FFFFFF', padding: '16px 18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Guest Revenue</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#008A38', marginTop: '4px' }}>₹{totalRevenue.toLocaleString('en-IN')}</div>
            </div>
            <div style={{ backgroundColor: '#FFFFFF', padding: '16px 18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Converted to Member</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#172C83', marginTop: '4px' }}>
                {filteredGuests.filter((g) => g.status === 'Converted').length}
              </div>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #E2E8F0',
              padding: '16px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
              <Search size={16} color="#94A3B8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Search guest name, phone, or category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px 9px 36px',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.84rem',
                  outline: 'none',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['All', 'Checked In', 'Completed', 'Converted'].map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    style={{
                      padding: '7px 13px',
                      borderRadius: '999px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      backgroundColor: active ? '#0F172A' : '#F1F5F9',
                      color: active ? '#FFFFFF' : '#475569',
                    }}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Guests List */}
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 6px 20px rgba(15, 23, 42, 0.04)' }}>
            {filteredGuests.length === 0 ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748B', fontSize: '0.9rem' }}>
                <UserCheck size={32} color="#94A3B8" style={{ margin: '0 auto 10px auto', display: 'block' }} />
                No guest visits recorded yet. Click <strong>"Add Guest Visit"</strong> to log a visitor.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '720px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#F4FBF7', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                      <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Guest</th>
                      <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Branch</th>
                      <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Category & Fee</th>
                      <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Date</th>
                      <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Status</th>
                      <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGuests.map((guest) => {
                      const isVijaynagar = guest.branchId === 'branch2' || guest.branchId === 'vijaynagar';
                      const status = guest.status || 'Checked In';
                      return (
                        <tr key={guest.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0F172A' }}>{guest.name}</div>
                            <div style={{ fontSize: '0.76rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                              <Phone size={11} />
                              <span>{guest.phone}</span>
                            </div>
                          </td>
                          <td style={{ padding: '14px 16px' }}>
                            <span
                              style={{
                                padding: '3px 9px',
                                borderRadius: '999px',
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                backgroundColor: isVijaynagar ? '#EEF2FF' : '#ECFDF3',
                                color: isVijaynagar ? '#172C83' : '#008A38',
                              }}
                            >
                              {isVijaynagar ? 'Vijaynagar' : 'Vishrambag'}
                            </span>
                          </td>
                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#334155' }}>{guest.visitType}</div>
                            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#008A38', marginTop: '2px' }}>
                              {Number(guest.feePaid) > 0 ? `₹${guest.feePaid}/- Paid` : 'Free Visit'}
                            </div>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '0.82rem', fontWeight: 700, color: '#475569' }}>
                            {guest.visitDate}
                          </td>
                          <td style={{ padding: '14px 16px' }}>
                            <select
                              value={status}
                              onChange={(e) => handleStatusChange(guest, e.target.value)}
                              style={{
                                padding: '4px 10px',
                                borderRadius: '999px',
                                fontSize: '0.74rem',
                                fontWeight: 800,
                                border: 'none',
                                cursor: 'pointer',
                                backgroundColor:
                                  status === 'Converted'
                                    ? '#DCFCE7'
                                    : status === 'Completed'
                                    ? '#F1F5F9'
                                    : '#FEF3C7',
                                color:
                                  status === 'Converted'
                                    ? '#15803D'
                                    : status === 'Completed'
                                    ? '#475569'
                                    : '#B45309',
                              }}
                            >
                              <option value="Checked In">Checked In</option>
                              <option value="Completed">Completed</option>
                              <option value="Converted">Converted</option>
                            </select>
                          </td>
                          <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                onClick={() => handleWhatsApp(guest)}
                                title="Send WhatsApp Follow-up"
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '8px',
                                  backgroundColor: '#ECFDF3',
                                  color: '#008A38',
                                  border: '1px solid rgba(0, 184, 74, 0.25)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                }}
                              >
                                <MessageCircle size={14} />
                              </button>
                              <button
                                onClick={() => handleDeleteGuest(guest)}
                                title="Delete Guest"
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '8px',
                                  backgroundColor: '#FEF2F2',
                                  color: '#DC2626',
                                  border: '1px solid #FECACA',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Add / Edit Card Form Modal */}
      {isCardModalOpen && (
        <div
          onClick={() => setIsCardModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2500,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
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
              maxWidth: '640px',
              maxHeight: '88vh',
              overflowY: 'auto',
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid #E2E8F0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0F172A' }}>
                {editingCard ? 'Edit Details' : `Add New (${selectedCategory?.name})`}
              </h3>
              <button
                type="button"
                onClick={() => setIsCardModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#64748B', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveCard} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.2fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={cardForm.title}
                    onChange={(e) => setCardForm({ ...cardForm, title: e.target.value })}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                    Fee (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={cardForm.fees}
                    onChange={(e) => setCardForm({ ...cardForm, fees: e.target.value })}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                    Time *
                  </label>
                  <input
                    type="text"
                    required
                    value={cardForm.timing}
                    onChange={(e) => setCardForm({ ...cardForm, timing: e.target.value })}
                    placeholder="06:00 AM - 09:00 PM"
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                    Image URL
                  </label>
                  <input
                    type="text"
                    value={cardForm.imageUrl}
                    onChange={(e) => setCardForm({ ...cardForm, imageUrl: e.target.value })}
                    placeholder="https://..."
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                    Video URL
                  </label>
                  <input
                    type="text"
                    value={cardForm.videoUrl}
                    onChange={(e) => setCardForm({ ...cardForm, videoUrl: e.target.value })}
                    placeholder="https://youtube.com/..."
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  />
                </div>
              </div>

              {cardForm.imageUrl && (
                <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid #E2E8F0', height: '80px', backgroundColor: '#F8FAFC' }}>
                  <img
                    src={cardForm.imageUrl}
                    alt="Preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                  Description
                </label>
                <textarea
                  rows={2}
                  value={cardForm.description}
                  onChange={(e) => setCardForm({ ...cardForm, description: e.target.value })}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.84rem', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setIsCardModalOpen(false)}
                  style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', backgroundColor: '#0F172A', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {isAddCategoryOpen && (
        <div
          onClick={() => setIsAddCategoryOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2500,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(6px)',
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
              maxWidth: '400px',
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
            }}
          >
            <div
              style={{
                padding: '16px 20px',
                background: 'linear-gradient(135deg, #00B84A 0%, #008A38 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900 }}>Add New Category</h3>
              <button
                onClick={() => setIsAddCategoryOpen(false)}
                style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddCategory} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: '#475569', marginBottom: '6px' }}>
                  Category Name (e.g., Gym, Zumba, Laser, CrossFit, Yoga) *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Enter category name..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.9rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIsAddCategoryOpen(false)}
                  style={{ padding: '9px 16px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '9px 18px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #00D256 0%, #008A37 100%)',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Guest Visit Modal */}
      {isAddGuestOpen && (
        <div
          onClick={() => setIsAddGuestOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2500,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(6px)',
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
              maxWidth: '460px',
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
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
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900 }}>Add Guest Visit</h3>
              <button
                onClick={() => setIsAddGuestOpen(false)}
                style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddGuest} style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                  Guest Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={guestForm.name}
                  onChange={(e) => setGuestForm({ ...guestForm, name: e.target.value })}
                  placeholder="e.g., Rahul Patil"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.86rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={guestForm.phone}
                  onChange={(e) => setGuestForm({ ...guestForm, phone: e.target.value })}
                  placeholder="10-digit mobile number"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.86rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                    Category
                  </label>
                  <select
                    value={guestForm.categoryName}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.name === e.target.value);
                      setGuestForm({
                        ...guestForm,
                        categoryName: e.target.value,
                        feePaid: cat ? String(cat.fees ?? 0) : guestForm.feePaid,
                        timing: cat?.timing || guestForm.timing,
                      });
                    }}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                    Fee Paid (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={guestForm.feePaid}
                    onChange={(e) => setGuestForm({ ...guestForm, feePaid: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.86rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                    Branch
                  </label>
                  <select
                    value={guestForm.branchId}
                    onChange={(e) => setGuestForm({ ...guestForm, branchId: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  >
                    <option value="vishrambag">Vishrambag</option>
                    <option value="branch2">Vijaynagar</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                    Timing / Slot
                  </label>
                  <input
                    type="text"
                    value={guestForm.timing}
                    onChange={(e) => setGuestForm({ ...guestForm, timing: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={guestForm.notes}
                  onChange={(e) => setGuestForm({ ...guestForm, notes: e.target.value })}
                  placeholder="e.g., Interested in 3-month transformation"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.86rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setIsAddGuestOpen(false)}
                  style={{ padding: '10px 16px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  style={{
                    padding: '10px 20px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #00D256 0%, #008A37 100%)',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {isSaving ? 'Saving...' : 'Check In Guest'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
