import { useState } from 'react';

const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

function Field({ label, htmlFor, children }) {
  return <label htmlFor={htmlFor}>{label}{children}</label>;
}

function Actions({ busy, onCancel }) {
  return <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
    <button className="btn btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
    <button className="btn btn--ghost" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
  </div>;
}

export function MembershipPlanForm({ initial, busy, onSave, onCancel }) {
  const [values, setValues] = useState(() => ({
    name: initial?.name || '',
    durationMonths: initial?.durationMonths ?? 1,
    price: initial?.price ?? 0,
    description: initial?.description || '',
    features: (initial?.features || []).join('\n'),
    displayOrder: initial?.displayOrder ?? 0,
  }));
  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    onSave({
      name: values.name.trim(),
      durationMonths: Number(values.durationMonths),
      price: Number(values.price),
      description: values.description.trim(),
      features: values.features.split('\n').map((value) => value.trim()).filter(Boolean),
      displayOrder: Number(values.displayOrder),
    });
  };

  return <form onSubmit={submit}>
    <div className="form-group"><Field label="Plan name" htmlFor="plan-name"><input id="plan-name" className="form-input" required minLength={2} maxLength={100} value={values.name} onChange={update('name')} /></Field></div>
    <div className="form-group"><Field label="Duration in months" htmlFor="plan-duration-months"><input id="plan-duration-months" className="form-input" type="number" required min="1" max="120" step="1" value={values.durationMonths} onChange={update('durationMonths')} /></Field></div>
    <div className="form-group"><Field label="Price in rupees" htmlFor="plan-price"><input id="plan-price" className="form-input" type="number" required min="0" max="100000000" step="1" value={values.price} onChange={update('price')} /></Field></div>
    <div className="form-group"><Field label="Description" htmlFor="plan-description"><textarea id="plan-description" className="form-textarea" required maxLength={1000} rows={3} value={values.description} onChange={update('description')} /></Field></div>
    <div className="form-group"><Field label="Features (one per line)" htmlFor="plan-features"><textarea id="plan-features" className="form-textarea" maxLength={5000} rows={4} value={values.features} onChange={update('features')} /></Field></div>
    <div className="form-group"><Field label="Display order" htmlFor="plan-display-order"><input id="plan-display-order" className="form-input" type="number" min="0" max="100000" step="1" value={values.displayOrder} onChange={update('displayOrder')} /></Field></div>
    <Actions busy={busy} onCancel={onCancel} />
  </form>;
}

export function TrainerForm({ initial, busy, onSave, onCancel }) {
  const [values, setValues] = useState(() => ({
    name: initial?.name || '',
    designation: initial?.designation || '',
    biography: initial?.biography || '',
    profileImage: initial?.profileImage?.startsWith('/api/media/') ? '' : (initial?.profileImage || ''),
    achievements: (initial?.achievements || []).join('\n'),
    trainingServices: (initial?.trainingServices || []).join('\n'),
    displayOrder: initial?.displayOrder ?? 0,
  }));
  const [image, setImage] = useState(null);
  const [fileError, setFileError] = useState('');
  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));
  const selectImage = (event) => {
    const selected = event.target.files?.[0] || null;
    setFileError(selected && selected.size > 5 * 1024 * 1024 ? 'Image must be no larger than 5 MB.' : '');
    setImage(selected && selected.size <= 5 * 1024 * 1024 ? selected : null);
  };
  const submit = (event) => {
    event.preventDefault();
    if (fileError) return;
    onSave({
      name: values.name.trim(), designation: values.designation.trim(), biography: values.biography.trim(),
      ...(values.profileImage.trim() ? { profileImage: values.profileImage.trim() } : {}),
      achievements: values.achievements.split('\n').map((value) => value.trim()).filter(Boolean),
      trainingServices: values.trainingServices.split('\n').map((value) => value.trim()).filter(Boolean),
      displayOrder: Number(values.displayOrder),
    }, image);
  };

  return <form onSubmit={submit}>
    <div className="form-group"><Field label="Trainer name" htmlFor="trainer-name"><input id="trainer-name" className="form-input" required minLength={2} maxLength={120} value={values.name} onChange={update('name')} /></Field></div>
    <div className="form-group"><Field label="Designation" htmlFor="trainer-designation"><input id="trainer-designation" className="form-input" required maxLength={120} value={values.designation} onChange={update('designation')} /></Field></div>
    <div className="form-group"><Field label="Biography" htmlFor="trainer-biography"><textarea id="trainer-biography" className="form-textarea" required maxLength={5000} rows={4} value={values.biography} onChange={update('biography')} /></Field></div>
    <div className="form-group"><Field label={initial ? 'Image reference (optional)' : 'Profile image URL or safe upload path'} htmlFor="trainer-profile-image"><input id="trainer-profile-image" className="form-input" type="text" required={!initial} maxLength={2048} value={values.profileImage} onChange={update('profileImage')} placeholder="https://… or /uploads/image.jpg" /></Field></div>
    <div className="form-group"><Field label="Achievements (one per line)" htmlFor="trainer-achievements"><textarea id="trainer-achievements" className="form-textarea" maxLength={15000} rows={3} value={values.achievements} onChange={update('achievements')} /></Field></div>
    <div className="form-group"><Field label="Training services (one per line)" htmlFor="trainer-training-services"><textarea id="trainer-training-services" className="form-textarea" maxLength={10000} rows={3} value={values.trainingServices} onChange={update('trainingServices')} /></Field></div>
    <div className="form-group"><Field label="Display order" htmlFor="trainer-display-order"><input id="trainer-display-order" className="form-input" type="number" min="0" max="100000" step="1" value={values.displayOrder} onChange={update('displayOrder')} /></Field></div>
    <div className="form-group"><Field label="Upload or replace profile image (JPEG, PNG, WebP, up to 5 MB)" htmlFor="trainer-image"><input id="trainer-image" className="form-input" type="file" accept={IMAGE_ACCEPT} onChange={selectImage} /></Field></div>
    {fileError && <div className="form-error" role="alert">{fileError}</div>}
    <Actions busy={busy} onCancel={onCancel} />
  </form>;
}

export function GalleryUploadForm({ busy, onSave, onCancel }) {
  const [values, setValues] = useState({ title: '', category: '', displayOrder: '0' });
  const [image, setImage] = useState(null);
  const [fileError, setFileError] = useState('');
  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));
  const selectImage = (event) => {
    const selected = event.target.files?.[0] || null;
    setFileError(selected && selected.size > 5 * 1024 * 1024 ? 'Image must be no larger than 5 MB.' : '');
    setImage(selected && selected.size <= 5 * 1024 * 1024 ? selected : null);
  };
  const submit = (event) => {
    event.preventDefault();
    if (!image || fileError) return;
    onSave({ title: values.title.trim(), category: values.category.trim(), displayOrder: Number(values.displayOrder) }, image);
  };

  return <form onSubmit={submit}>
    <div className="form-group"><Field label="Image title" htmlFor="gallery-upload-title"><input id="gallery-upload-title" className="form-input" required minLength={1} maxLength={160} value={values.title} onChange={update('title')} /></Field></div>
    <div className="form-group"><Field label="Category" htmlFor="gallery-upload-category"><input id="gallery-upload-category" className="form-input" required minLength={2} maxLength={80} value={values.category} onChange={update('category')} /></Field></div>
    <div className="form-group"><Field label="Display order" htmlFor="gallery-upload-display-order"><input id="gallery-upload-display-order" className="form-input" type="number" min="0" max="100000" step="1" value={values.displayOrder} onChange={update('displayOrder')} /></Field></div>
    <div className="form-group"><Field label="Image (JPEG, PNG, WebP, up to 5 MB)" htmlFor="gallery-upload-image"><input id="gallery-upload-image" className="form-input" type="file" accept={IMAGE_ACCEPT} required onChange={selectImage} /></Field></div>
    {fileError && <div className="form-error" role="alert">{fileError}</div>}
    <Actions busy={busy} onCancel={onCancel} />
  </form>;
}

export function GalleryEditForm({ initial, busy, onSave, onCancel }) {
  const [values, setValues] = useState({
    title: initial.title || '', category: initial.category || '', displayOrder: initial.displayOrder ?? 0,
  });
  const [image, setImage] = useState(null);
  const [fileError, setFileError] = useState('');
  const update = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));
  const selectImage = (event) => {
    const selected = event.target.files?.[0] || null;
    setFileError(selected && selected.size > 5 * 1024 * 1024 ? 'Image must be no larger than 5 MB.' : '');
    setImage(selected && selected.size <= 5 * 1024 * 1024 ? selected : null);
  };
  const submit = (event) => {
    event.preventDefault();
    if (fileError) return;
    onSave({ title: values.title.trim(), category: values.category.trim(), displayOrder: Number(values.displayOrder) }, image);
  };

  return <form onSubmit={submit}>
    <div className="form-group"><Field label="Image title" htmlFor="gallery-edit-title"><input id="gallery-edit-title" className="form-input" required minLength={1} maxLength={160} value={values.title} onChange={update('title')} /></Field></div>
    <div className="form-group"><Field label="Category" htmlFor="gallery-edit-category"><input id="gallery-edit-category" className="form-input" required minLength={2} maxLength={80} value={values.category} onChange={update('category')} /></Field></div>
    <div className="form-group"><Field label="Display order" htmlFor="gallery-edit-display-order"><input id="gallery-edit-display-order" className="form-input" type="number" min="0" max="100000" step="1" value={values.displayOrder} onChange={update('displayOrder')} /></Field></div>
    <div className="form-group"><Field label="Replace image (optional, JPEG/PNG/WebP, up to 5 MB)" htmlFor="gallery-edit-image"><input id="gallery-edit-image" className="form-input" type="file" accept={IMAGE_ACCEPT} onChange={selectImage} /></Field></div>
    {fileError && <div className="form-error" role="alert">{fileError}</div>}
    <Actions busy={busy} onCancel={onCancel} />
  </form>;
}
