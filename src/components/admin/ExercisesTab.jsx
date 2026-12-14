import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Dumbbell,
  Search,
  Plus,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  Power,
  Image as ImageIcon,
} from 'lucide-react';
import { doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../firebase';
import { DEFAULT_EXERCISES } from './defaultExercises';

const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Core / Abs',
  'Full Body',
  'Cardio',
];

const EQUIPMENT_TYPES = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'Kettlebell',
  'Resistance Band',
  'Cardio Machine',
];

export default function ExercisesTab({ exercises = [], setExercises, showToast }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const autoSeededRef = useRef(false);

  useEffect(() => {
    if (!autoSeededRef.current && exercises.length === 0) {
      autoSeededRef.current = true;
      handleLoadDefaults();
    }
  }, [exercises.length]);

  const handleLoadDefaults = async () => {
    const existingKeys = new Set(
      exercises.map(
        (ex) => `${(ex.name || '').trim().toLowerCase()}__${(ex.muscleGroup || '').trim().toLowerCase()}`
      )
    );
    const toAdd = DEFAULT_EXERCISES.filter(
      (def) => !existingKeys.has(`${def.name.toLowerCase()}__${def.muscleGroup.toLowerCase()}`)
    );
    if (toAdd.length === 0) {
      showToast?.('All 73 default exercises are already loaded!');
      return;
    }

    setIsSeeding(true);
    try {
      await Promise.all(
        toAdd.map((item) =>
          setDoc(
            doc(db, 'exercises', item.id),
            { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
            { merge: true }
          )
        )
      );
      showToast?.(`Loaded ${toAdd.length} exercises into Firebase!`);
    } catch (err) {
      showToast?.(`Error loading exercises: ${err.message}`);
    } finally {
      setIsSeeding(false);
    }
  };

  const [form, setForm] = useState({
    name: '',
    muscleGroup: 'Chest',
    equipment: 'Barbell',
    description: '',
    imageUrl: '',
    isActive: true,
  });

  const filteredExercises = useMemo(() => {
    return exercises
      .filter((ex) => {
        if (muscleFilter !== 'All' && ex.muscleGroup !== muscleFilter) return false;
        const active = ex.isActive !== false && ex.status !== 'Inactive';
        if (statusFilter === 'Active' && !active) return false;
        if (statusFilter === 'Inactive' && active) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            (ex.name || '').toLowerCase().includes(q) ||
            (ex.muscleGroup || '').toLowerCase().includes(q) ||
            (ex.equipment || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [exercises, muscleFilter, statusFilter, searchQuery]);

  const openAddModal = () => {
    setEditingExercise(null);
    setForm({
      name: '',
      muscleGroup: 'Chest',
      equipment: 'Barbell',
      description: '',
      imageUrl: '',
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (ex) => {
    setEditingExercise(ex);
    setForm({
      name: ex.name || '',
      muscleGroup: ex.muscleGroup || 'Chest',
      equipment: ex.equipment || ex.equipmentType || 'Barbell',
      description: ex.description || '',
      imageUrl: ex.imageUrl || '',
      isActive: ex.isActive !== false && ex.status !== 'Inactive',
    });
    setIsModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast?.('Uploading exercise image...');
      const storageRef = ref(storage, `exercises/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadUrl = await getDownloadURL(storageRef);
      setForm((prev) => ({ ...prev, imageUrl: downloadUrl }));
      showToast?.('Image uploaded!');
    } catch (err) {
      // Fallback to compressed base64 if Storage is unavailable
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 600;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.68);
          setForm((prev) => ({ ...prev, imageUrl: compressed }));
          showToast?.('Image ready!');
        };
        if (typeof reader.result === 'string') img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveExercise = async (e) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    if (!cleanName) {
      showToast?.('Please enter exercise name.');
      return;
    }

    // Prevent duplicate exercise entries (same name + muscleGroup)
    const isDuplicate = exercises.some(
      (ex) =>
        ex.id !== editingExercise?.id &&
        (ex.name || '').trim().toLowerCase() === cleanName.toLowerCase() &&
        (ex.muscleGroup || '').toLowerCase() === form.muscleGroup.toLowerCase()
    );
    if (isDuplicate) {
      showToast?.(`"${cleanName}" already exists in ${form.muscleGroup}!`);
      return;
    }

    setIsSaving(true);
    const id = editingExercise
      ? editingExercise.id
      : `ex_${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now()}`;

    const payload = {
      id,
      name: cleanName,
      muscleGroup: form.muscleGroup,
      equipment: form.equipment,
      equipmentType: form.equipment,
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim(),
      isActive: Boolean(form.isActive),
      status: form.isActive ? 'Active' : 'Inactive',
      updatedAt: serverTimestamp(),
      ...(editingExercise ? {} : { createdAt: serverTimestamp() }),
    };

    try {
      await setDoc(doc(db, 'exercises', id), payload, { merge: true });
      setIsModalOpen(false);
      showToast?.(editingExercise ? `Updated "${cleanName}"` : `Added "${cleanName}"`);
    } catch (err) {
      console.error('Error saving exercise:', err);
      showToast?.(`Error: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (ex) => {
    const currentlyActive = ex.isActive !== false && ex.status !== 'Inactive';
    const nextActive = !currentlyActive;
    try {
      await setDoc(
        doc(db, 'exercises', ex.id),
        {
          isActive: nextActive,
          status: nextActive ? 'Active' : 'Inactive',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast?.(`"${ex.name}" ${nextActive ? 'activated' : 'deactivated'}`);
    } catch (err) {
      showToast?.(`Error: ${err.message}`);
    }
  };

  const handleDelete = async (ex) => {
    if (!window.confirm(`Delete exercise "${ex.name}"? This cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, 'exercises', ex.id));
      setExercises?.((prev) => prev.filter((item) => item.id !== ex.id));
      showToast?.(`Deleted "${ex.name}"`);
    } catch (err) {
      showToast?.(`Error: ${err.message}`);
    }
  };

  const activeCount = exercises.filter((e) => e.isActive !== false && e.status !== 'Inactive').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Row */}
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
            <Dumbbell size={24} color="#008A38" />
            <span>Exercise Management</span>
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#64748B', margin: '4px 0 0 0' }}>
            Manage exercises synced live with Android App (Workout → Create Template → Select Exercises). {activeCount} active.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            onClick={handleLoadDefaults}
            disabled={isSeeding}
            style={{
              padding: '10px 16px',
              borderRadius: '10px',
              backgroundColor: '#FFFFFF',
              color: '#0F172A',
              fontWeight: 700,
              fontSize: '0.84rem',
              border: '1px solid #E2E8F0',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Dumbbell size={15} color="#008A38" />
            <span>{isSeeding ? 'Loading...' : 'Load Default Exercises (73)'}</span>
          </button>

          <button
            onClick={openAddModal}
            style={{
              padding: '10px 18px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #00D256 0%, #008A38 100%)',
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: '0.84rem',
              border: 'none',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              boxShadow: '0 4px 14px rgba(0, 184, 74, 0.28)',
            }}
          >
            <Plus size={16} />
            <span>Add Exercise</span>
          </button>
        </div>
      </div>

      {/* Toolbar */}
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
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '340px' }}>
          <Search size={16} color="#94A3B8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Search exercise, muscle, equipment..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 12px 9px 36px',
              borderRadius: '10px',
              border: '1.5px solid #E2E8F0',
              backgroundColor: '#F8FAFC',
              fontSize: '0.86rem',
              outline: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            value={muscleFilter}
            onChange={(e) => setMuscleFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: '9px',
              border: '1px solid #E2E8F0',
              backgroundColor: '#FFFFFF',
              fontSize: '0.8rem',
              fontWeight: 700,
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <option value="All">All Muscles</option>
            {MUSCLE_GROUPS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {['All', 'Active', 'Inactive'].map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                style={{
                  padding: '8px 13px',
                  borderRadius: '9px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  background: active ? 'linear-gradient(135deg, #00D256 0%, #008A38 100%)' : '#F1F5F9',
                  color: active ? '#FFFFFF' : '#475569',
                }}
              >
                {st}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exercises Table Card */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '18px',
          border: '1px solid #E2E8F0',
          overflow: 'hidden',
          boxShadow: '0 6px 20px rgba(15, 23, 42, 0.04)',
        }}
      >
        {filteredExercises.length === 0 ? (
          <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748B', fontSize: '0.92rem' }}>
            <Dumbbell size={32} color="#94A3B8" style={{ margin: '0 auto 10px auto', display: 'block' }} />
            No exercises found. Click <strong>"Add Exercise"</strong> to create one.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '760px' }}>
              <thead>
                <tr style={{ backgroundColor: '#F4FBF7', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Exercise</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Muscle Group</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Equipment</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Status</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredExercises.map((ex) => {
                  const isActive = ex.isActive !== false && ex.status !== 'Inactive';
                  return (
                    <tr key={ex.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          {ex.imageUrl ? (
                            <img
                              src={ex.imageUrl}
                              alt={ex.name}
                              style={{ width: '44px', height: '44px', borderRadius: '10px', objectFit: 'cover', border: '1px solid #E2E8F0', flexShrink: 0 }}
                            />
                          ) : (
                            <div
                              style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '10px',
                                backgroundColor: '#F1F5F9',
                                color: '#94A3B8',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              <ImageIcon size={18} />
                            </div>
                          )}
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0F172A' }}>{ex.name}</div>
                            {ex.description && (
                              <div style={{ fontSize: '0.76rem', color: '#64748B', maxWidth: '280px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {ex.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#EEF2FF', color: '#172C83', fontSize: '0.74rem', fontWeight: 800 }}>
                          {ex.muscleGroup}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '0.84rem', fontWeight: 700, color: '#334155' }}>
                        {ex.equipment || ex.equipmentType || '—'}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: '999px',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            backgroundColor: isActive ? '#DCFCE7' : '#F1F5F9',
                            color: isActive ? '#15803D' : '#64748B',
                          }}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            onClick={() => openEditModal(ex)}
                            title="Edit Exercise"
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
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleToggleActive(ex)}
                            title={isActive ? 'Deactivate Exercise' : 'Activate Exercise'}
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '8px',
                              backgroundColor: isActive ? '#FEF3C7' : '#DCFCE7',
                              color: isActive ? '#B45309' : '#15803D',
                              border: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                            }}
                          >
                            <Power size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(ex)}
                            title="Delete Exercise"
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

      {/* Add / Edit Exercise Modal */}
      {isModalOpen && (
        <div
          onClick={() => setIsModalOpen(false)}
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
              maxWidth: '480px',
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
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 900 }}>
                {editingExercise ? 'Edit Exercise' : 'Add New Exercise'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveExercise} style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                  Exercise Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Barbell Bench Press"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.86rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                    Muscle Group *
                  </label>
                  <select
                    value={form.muscleGroup}
                    onChange={(e) => setForm({ ...form, muscleGroup: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  >
                    {MUSCLE_GROUPS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                    Equipment Type *
                  </label>
                  <select
                    value={form.equipment}
                    onChange={(e) => setForm({ ...form, equipment: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  >
                    {EQUIPMENT_TYPES.map((eq) => (
                      <option key={eq} value={eq}>
                        {eq}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                  Exercise Image (Upload or URL)
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://... or upload image"
                    style={{ flex: 1, padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                  />
                  <label
                    style={{
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      backgroundColor: '#F8FAFC',
                      color: '#0F172A',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Upload
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} />
                  </label>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Form cues, target muscles, or instructions..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.86rem', resize: 'vertical' }}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', fontWeight: 700, color: '#0F172A', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <span>Active (Visible in Android App)</span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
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
                    background: 'linear-gradient(135deg, #00D256 0%, #008A38 100%)',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {isSaving ? 'Saving...' : editingExercise ? 'Save Changes' : 'Add Exercise'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
