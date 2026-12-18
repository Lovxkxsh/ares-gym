import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader.jsx';
import { DepthCard, Reveal } from '../components/Motion.jsx';
import {
  GalleryEditForm,
  GalleryUploadForm,
  MembershipPlanForm,
  TrainerForm,
} from '../components/admin/AdminRecordForms.jsx';
import dashboardHero from '../assets/images/dashboard-hero.webp';
import { apiDelete, apiGet, apiPatch, apiPost, apiUpload, getCsrfToken, publicAssetUrl } from '../utils/api.js';

const ENQUIRY_STATUSES = ['new', 'contacted', 'converted', 'closed'];
const formatDate = (value) => (value ? new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(value)) : 'Not available');
const currency = (value) => `\u20B9${Number(value || 0).toLocaleString('en-IN')}`;
const safeId = (value) => encodeURIComponent(value);

function AdminDashboard() {
  const navigate = useNavigate();
  const [owner, setOwner] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [messages, setMessages] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [enquiryPage, setEnquiryPage] = useState(1);
  const [enquiryPagination, setEnquiryPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [editor, setEditor] = useState(null);
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [enquirySearch, setEnquirySearch] = useState('');
  const [enquiryStatus, setEnquiryStatus] = useState('');
  const [messageSearch, setMessageSearch] = useState('');
  const [messageReadFilter, setMessageReadFilter] = useState('');

  const refreshData = useCallback(async ({
    page = enquiryPage,
    search = enquirySearch,
    status = enquiryStatus,
    messageText = messageSearch,
    messageRead = messageReadFilter,
  } = {}) => {
    const enquiryParams = new URLSearchParams({ page: String(page), limit: '20' });
    if (search.trim()) enquiryParams.set('search', search.trim());
    if (status) enquiryParams.set('status', status);
    const messageParams = new URLSearchParams({ limit: '100' });
    if (messageText.trim()) messageParams.set('search', messageText.trim());
    if (messageRead) messageParams.set('isRead', messageRead);

    const [statsResult, plansResult, trainersResult, galleryResult, enquiriesResult, messagesResult, auditsResult] = await Promise.all([
      apiGet('/api/admin/dashboard'),
      apiGet('/api/admin/memberships?limit=100'),
      apiGet('/api/admin/trainers?limit=100'),
      apiGet('/api/admin/gallery?limit=100'),
      apiGet(`/api/admin/enquiries?${enquiryParams.toString()}`),
      apiGet(`/api/admin/messages?${messageParams.toString()}`),
      apiGet('/api/admin/audit-logs?limit=50'),
    ]);
    setDashboard(statsResult.counts);
    setPlans(plansResult.items || []);
    setTrainers(trainersResult.items || []);
    setGallery(galleryResult.items || []);
    setEnquiries(enquiriesResult.items || []);
    setEnquiryPage(enquiriesResult.pagination?.page || page);
    setEnquiryPagination({
      total: enquiriesResult.pagination?.total || 0,
      totalPages: Math.max(1, enquiriesResult.pagination?.totalPages || 0),
    });
    setMessages(messagesResult.items || []);
    setAuditLogs(auditsResult.items || []);
    setEnquirySearch(search);
    setEnquiryStatus(status);
    setMessageSearch(messageText);
    setMessageReadFilter(messageRead);
  }, [enquiryPage, enquirySearch, enquiryStatus, messageSearch, messageReadFilter]);

  const loadOwnerDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const ownerResponse = await apiGet('/api/owner/me');
      setOwner(ownerResponse.user);
      await refreshData({ page: 1 });
      setAccessDenied(false);
    } catch (requestError) {
      setOwner(null);
      setAccessDenied(requestError.status === 401 || requestError.status === 403);
      setError(requestError.message || 'The dashboard could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [refreshData]);

  useEffect(() => { loadOwnerDashboard(); }, []);

  function handleRequestError(requestError, fallback) {
    setError(requestError.message || fallback);
    setNotice('');
    if (requestError.status === 401) {
      setAccessDenied(true);
      setOwner(null);
    }
  }

  async function performAction(key, action, successMessage, refreshOptions) {
    if (busyAction) return;
    setBusyAction(key);
    setError('');
    setNotice('');
    try {
      await action();
      await refreshData(refreshOptions);
      setNotice(successMessage);
    } catch (requestError) {
      handleRequestError(requestError, 'The requested change could not be completed.');
    } finally {
      setBusyAction('');
    }
  }

  async function savePlan(values) {
    const currentEditor = editor;
    await performAction('plan-save', async () => {
      const csrfToken = await getCsrfToken();
      if (currentEditor.id) {
        await apiPatch(`/api/admin/memberships/${safeId(currentEditor.id)}`, values, csrfToken);
      } else {
        await apiPost('/api/admin/memberships', values, csrfToken);
      }
      setEditor(null);
    }, currentEditor.id ? 'Membership plan updated.' : 'Membership plan created.');
  }

  async function saveTrainer(values, image) {
    const currentEditor = editor;
    await performAction('trainer-save', async () => {
      const csrfToken = await getCsrfToken();
      let trainerId = currentEditor.id;
      if (trainerId) {
        const trainerValues = { ...values };
        if (image) delete trainerValues.profileImage;
        await apiPatch(`/api/admin/trainers/${safeId(trainerId)}`, trainerValues, csrfToken);
      } else {
        const result = await apiPost('/api/admin/trainers', values, csrfToken);
        trainerId = result.item.id;
      }
      if (image) {
        const formData = new FormData();
        formData.append('image', image);
        await apiUpload('PUT', `/api/admin/trainers/${safeId(trainerId)}/profile-image`, formData, csrfToken);
      }
      setEditor(null);
    }, currentEditor.id ? 'Trainer updated.' : 'Trainer created.');
  }

  async function uploadGallery(values, image) {
    await performAction('gallery-upload', async () => {
      const csrfToken = await getCsrfToken();
      const formData = new FormData();
      formData.append('image', image);
      formData.append('title', values.title);
      formData.append('category', values.category);
      formData.append('displayOrder', String(values.displayOrder));
      await apiUpload('POST', '/api/admin/gallery/upload', formData, csrfToken);
      setEditor(null);
    }, 'Gallery image uploaded.');
  }

  async function saveGallery(values, image) {
    const currentEditor = editor;
    await performAction('gallery-save', async () => {
      const csrfToken = await getCsrfToken();
      await apiPatch(`/api/admin/gallery/${safeId(currentEditor.id)}`, values, csrfToken);
      if (image) {
        const formData = new FormData();
        formData.append('image', image);
        await apiUpload('PUT', `/api/admin/gallery/${safeId(currentEditor.id)}/image`, formData, csrfToken);
      }
      setEditor(null);
    }, 'Gallery information updated.');
  }

  async function changeStatus(kind, record) {
    await performAction(`${kind}-status-${record.id}`, async () => {
      const csrfToken = await getCsrfToken();
      await apiPatch(`/api/admin/${kind}/${safeId(record.id)}/status`, { isActive: !record.isActive }, csrfToken);
    }, `${kind === 'memberships' ? 'Membership plan' : kind === 'trainers' ? 'Trainer' : 'Gallery image'} status updated.`);
  }

  async function deleteRecord(kind, record) {
    const labels = { memberships: 'membership plan', trainers: 'trainer', gallery: 'gallery image' };
    if (!window.confirm(`Delete this ${labels[kind]}? This action cannot be undone.`)) return;
    await performAction(`${kind}-delete-${record.id}`, async () => {
      const csrfToken = await getCsrfToken();
      await apiDelete(`/api/admin/${kind}/${safeId(record.id)}`, csrfToken);
      if (editor?.id === record.id) setEditor(null);
    }, `${labels[kind][0].toUpperCase()}${labels[kind].slice(1)} deleted.`);
  }

  async function viewEnquiry(enquiryId) {
    await performAction(`enquiry-view-${enquiryId}`, async () => {
      const result = await apiGet(`/api/admin/enquiries/${safeId(enquiryId)}`);
      setSelectedEnquiry(result.item);
    }, '');
  }

  async function updateEnquiryStatus(enquiryId, status) {
    await performAction(`enquiry-status-${enquiryId}`, async () => {
      const csrfToken = await getCsrfToken();
      await apiPatch(`/api/admin/enquiries/${safeId(enquiryId)}/status`, { status }, csrfToken);
    }, 'Enquiry status updated.');
  }

  async function deleteEnquiry(enquiry) {
    if (!window.confirm(`Delete the membership enquiry from ${enquiry.customerName}? This action cannot be undone.`)) return;
    await performAction(`enquiry-delete-${enquiry.id}`, async () => {
      const csrfToken = await getCsrfToken();
      await apiDelete(`/api/admin/enquiries/${safeId(enquiry.id)}`, csrfToken);
      if (selectedEnquiry?.id === enquiry.id) setSelectedEnquiry(null);
    }, 'Membership enquiry deleted.', {
      page: enquiries.length === 1 && enquiryPage > 1 ? enquiryPage - 1 : enquiryPage,
    });
  }

  async function updateMessageReadStatus(message) {
    await performAction(`message-read-${message.id}`, async () => {
      const csrfToken = await getCsrfToken();
      await apiPatch(`/api/admin/messages/${safeId(message.id)}/read`, { isRead: !message.isRead }, csrfToken);
    }, message.isRead ? 'Message marked unread.' : 'Message marked as read.');
  }

  async function deleteMessage(message) {
    if (!window.confirm(`Delete the contact message from ${message.name}? This action cannot be undone.`)) return;
    await performAction(`message-delete-${message.id}`, async () => {
      const csrfToken = await getCsrfToken();
      await apiDelete(`/api/admin/messages/${safeId(message.id)}`, csrfToken);
    }, 'Contact message deleted.');
  }

  async function logout() {
    setBusyAction('logout');
    try {
      const csrfToken = await getCsrfToken();
      await apiPost('/api/owner/logout', {}, csrfToken);
      navigate('/owner-portal', { replace: true });
    } catch (requestError) {
      handleRequestError(requestError, 'Sign out could not be completed.');
      navigate('/owner-portal', { replace: true });
    } finally {
      setBusyAction('');
    }
  }

  async function applyEnquiryFilters(event) {
    event.preventDefault();
    setLoading(true);
    try { await refreshData({ page: 1, search: enquirySearch, status: enquiryStatus }); }
    catch (requestError) { handleRequestError(requestError, 'Enquiries could not be loaded.'); }
    finally { setLoading(false); }
  }

  async function applyMessageFilters(event) {
    event.preventDefault();
    setLoading(true);
    try { await refreshData({ messageText: messageSearch, messageRead: messageReadFilter }); }
    catch (requestError) { handleRequestError(requestError, 'Contact messages could not be loaded.'); }
    finally { setLoading(false); }
  }

  const editorOpen = (type, id = null) => editor?.type === type && editor.id === id;

  return (
    <>
      <PageHeader
        eyebrow="Operations Console"
        title="Admin Dashboard"
        subtitle="Owner-only access to membership enquiries and website records."
        backgroundImage={dashboardHero}
        imagePosition="center 50%"
        variant="dashboard"
      />
      <section className="section">
        <div className="container">
          {loading && <p className="plan-selection-note" role="status">Verifying Owner access and loading recordsÃ¢â‚¬Â¦</p>}
          {!loading && accessDenied && (
            <div className="mock-note" role="status">
              <span>Owner sign-in is required to view dashboard information. Your session may have expired.</span>
              <Link className="btn btn--ghost btn--sm" to="/owner-portal">Go to Owner Login</Link>
            </div>
          )}
          {!loading && error && !accessDenied && <div className="form-error" role="alert">{error}</div>}
          {!loading && owner && !accessDenied && (
            <>
              <div className="mock-note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                <span>Signed in as {owner.fullName}</span>
                <button className="btn btn--ghost btn--sm" type="button" onClick={logout} disabled={Boolean(busyAction)}>
                  {busyAction === 'logout' ? 'Signing OutÃ¢â‚¬Â¦' : 'Sign Out'}
                </button>
              </div>
              {notice && <div className="form-success" role="status" style={{ marginTop: '20px' }}>{notice}</div>}
              {error && <div className="form-error" role="alert" style={{ marginTop: '20px' }}>{error}</div>}

              <div className="admin-dashboard-layout">
                <div className="admin-console-stats">
                  {[
                    ['membershipPlans', 'active', 'Active Membership Plans'],
                    ['trainers', 'active', 'Active Trainers'],
                    ['galleryImages', 'active', 'Active Gallery Images'],
                    ['enquiries', 'total', 'Membership Enquiries'],
                    ['enquiries', 'new', 'New Enquiries'],
                    ['enquiries', 'converted', 'Converted Enquiries'],
                    ['contactMessages', 'total', 'Contact Messages'],
                    ['contactMessages', 'unread', 'Unread Messages'],
                  ].map(([group, key, label], index) => (
                    <Reveal key={label} delay={index * 35}>
                      <DepthCard className="stat-card" maxTilt={2.5}>
                        <div className="stat-value">{dashboard?.[group]?.[key] ?? 0}</div>
                        <div className="stat-label">{label}</div>
                      </DepthCard>
                    </Reveal>
                  ))}
                </div>

                <div className="admin-console-tables">
                  <section>
                    <div className="eyebrow eyebrow--left">Catalog</div>
                    <h2>Membership Plans</h2>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditor({ type: 'plan', id: null })} disabled={Boolean(busyAction)}>Add Membership Plan</button>
                    {editorOpen('plan', null) && <div className="card" style={{ padding: '24px', marginTop: '16px' }}>
                      <h3>New Membership Plan</h3>
                      <MembershipPlanForm busy={busyAction === 'plan-save'} onSave={savePlan} onCancel={() => setEditor(null)} />
                    </div>}
                    {editor?.type === 'plan' && editor.id && plans.find((item) => item.id === editor.id) && <div className="card" style={{ padding: '24px', marginTop: '16px' }}>
                      <h3>Edit {plans.find((item) => item.id === editor.id).name}</h3>
                      <MembershipPlanForm key={editor.id} initial={plans.find((item) => item.id === editor.id)} busy={busyAction === 'plan-save'} onSave={savePlan} onCancel={() => setEditor(null)} />
                    </div>}
                    <div className="card table-wrap" style={{ marginTop: '16px' }}>
                      <table className="table">
                        <thead><tr><th>Name</th><th>Duration</th><th>Price</th><th>Status</th><th>Manage</th></tr></thead>
                        <tbody>{plans.map((plan) => (
                          <tr key={plan.id}>
                            <td data-label="Name"><strong>{plan.name}</strong><div>{plan.description}</div></td>
                            <td data-label="Duration">{plan.durationMonths} {plan.durationMonths === 1 ? 'month' : 'months'}</td>
                            <td data-label="Price">{currency(plan.price)}</td>
                            <td data-label="Status"><span className="status-tag">{plan.isActive ? 'Active' : 'Inactive'}</span></td>
                            <td data-label="Manage">
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditor({ type: 'plan', id: plan.id })} disabled={Boolean(busyAction)}>Edit</button>
                                <button type="button" className="btn btn--ghost btn--sm" onClick={() => changeStatus('memberships', plan)} disabled={Boolean(busyAction)}>{plan.isActive ? 'Deactivate' : 'Activate'}</button>
                                <button type="button" className="btn btn--ghost btn--sm" onClick={() => deleteRecord('memberships', plan)} disabled={Boolean(busyAction)}>Delete</button>
                              </div>
                            </td>
                          </tr>
                        ))}</tbody>
                      </table>
                      {plans.length === 0 && <p className="plan-selection-note">No membership plans have been added.</p>}
                    </div>
                  </section>

                  <section>
                    <div className="eyebrow eyebrow--left">Roster</div>
                    <h2>Trainers</h2>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditor({ type: 'trainer', id: null })} disabled={Boolean(busyAction)}>Add Trainer</button>
                    {editorOpen('trainer', null) && <div className="card" style={{ padding: '24px', marginTop: '16px' }}>
                      <h3>New Trainer</h3>
                      <TrainerForm busy={busyAction === 'trainer-save'} onSave={saveTrainer} onCancel={() => setEditor(null)} />
                    </div>}
                    {editor?.type === 'trainer' && editor.id && trainers.find((item) => item.id === editor.id) && <div className="card" style={{ padding: '24px', marginTop: '16px' }}>
                      <h3>Edit {trainers.find((item) => item.id === editor.id).name}</h3>
                      <TrainerForm key={editor.id} initial={trainers.find((item) => item.id === editor.id)} busy={busyAction === 'trainer-save'} onSave={saveTrainer} onCancel={() => setEditor(null)} />
                    </div>}
                    <div className="card table-wrap" style={{ marginTop: '16px' }}>
                      <table className="table">
                        <thead><tr><th>Name</th><th>Designation</th><th>Status</th><th>Manage</th></tr></thead>
                        <tbody>{trainers.map((trainer) => (
                          <tr key={trainer.id}>
                            <td data-label="Name"><strong>{trainer.name}</strong></td>
                            <td data-label="Designation">{trainer.designation}</td>
                            <td data-label="Status"><span className="status-tag">{trainer.isActive ? 'Active' : 'Inactive'}</span></td>
                            <td data-label="Manage"><div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditor({ type: 'trainer', id: trainer.id })} disabled={Boolean(busyAction)}>Edit / Upload Image</button>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => changeStatus('trainers', trainer)} disabled={Boolean(busyAction)}>{trainer.isActive ? 'Deactivate' : 'Activate'}</button>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => deleteRecord('trainers', trainer)} disabled={Boolean(busyAction)}>Delete</button>
                            </div></td>
                          </tr>
                        ))}</tbody>
                      </table>
                      {trainers.length === 0 && <p className="plan-selection-note">No trainer profiles have been added.</p>}
                    </div>
                  </section>

                  <section>
                    <div className="eyebrow eyebrow--left">Visual Archive</div>
                    <h2>Gallery</h2>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditor({ type: 'gallery-upload', id: null })} disabled={Boolean(busyAction)}>Upload Gallery Image</button>
                    {editorOpen('gallery-upload', null) && <div className="card" style={{ padding: '24px', marginTop: '16px' }}>
                      <h3>New Gallery Image</h3>
                      <GalleryUploadForm busy={busyAction === 'gallery-upload'} onSave={uploadGallery} onCancel={() => setEditor(null)} />
                    </div>}
                    {editor?.type === 'gallery-edit' && gallery.find((item) => item.id === editor.id) && <div className="card" style={{ padding: '24px', marginTop: '16px' }}>
                      <h3>Edit {gallery.find((item) => item.id === editor.id).title}</h3>
                      <GalleryEditForm key={editor.id} initial={gallery.find((item) => item.id === editor.id)} busy={busyAction === 'gallery-save'} onSave={saveGallery} onCancel={() => setEditor(null)} />
                    </div>}
                    <div className="card table-wrap" style={{ marginTop: '16px', overflowX: 'auto' }}>
                      <table className="table" style={{ minWidth: '720px' }}>
                        <thead><tr><th>Image</th><th>Title</th><th>Category</th><th>Status</th><th>Manage</th></tr></thead>
                        <tbody>{gallery.map((item) => (
                          <tr key={item.id}>
                            <td data-label="Image">{item.isActive ? <img src={publicAssetUrl(item.imageUrl)} alt={item.title} loading="lazy" width="100" height="70" style={{ width: '100px', height: '70px', objectFit: 'cover' }} /> : 'Inactive image'}</td>
                            <td data-label="Title">{item.title}</td>
                            <td data-label="Category">{item.category}</td>
                            <td data-label="Status"><span className="status-tag">{item.isActive ? 'Active' : 'Inactive'}</span></td>
                            <td data-label="Manage"><div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditor({ type: 'gallery-edit', id: item.id })} disabled={Boolean(busyAction)}>Edit / Replace</button>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => changeStatus('gallery', item)} disabled={Boolean(busyAction)}>{item.isActive ? 'Deactivate' : 'Activate'}</button>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => deleteRecord('gallery', item)} disabled={Boolean(busyAction)}>Delete</button>
                            </div></td>
                          </tr>
                        ))}</tbody>
                      </table>
                      {gallery.length === 0 && <p className="plan-selection-note">No gallery images have been added.</p>}
                    </div>
                  </section>

                  <section>
                    <div className="eyebrow eyebrow--left">Private Inbox</div>
                    <h2>Membership Enquiries</h2>
                    <form onSubmit={applyEnquiryFilters} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', margin: '16px 0' }}>
                      <input className="form-input" aria-label="Search enquiries" placeholder="Search enquiries" value={enquirySearch} onChange={(event) => setEnquirySearch(event.target.value)} maxLength={100} style={{ flex: '1 1 150px' }} />
                      <select className="form-input" aria-label="Filter enquiry status" value={enquiryStatus} onChange={(event) => setEnquiryStatus(event.target.value)} style={{ flex: '1 1 150px' }}>
                        <option value="">All statuses</option>{ENQUIRY_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                      <button type="submit" className="btn btn--ghost btn--sm" disabled={Boolean(busyAction)}>Apply Filters</button>
                    </form>
                    {selectedEnquiry && <div className="card" style={{ padding: '20px', marginBottom: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                        <h3>Enquiry Details: {selectedEnquiry.customerName}</h3>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSelectedEnquiry(null)}>Close Details</button>
                      </div>
                      <p><strong>Phone:</strong> {selectedEnquiry.phoneNumber}</p>
                      <p><strong>Email:</strong> {selectedEnquiry.email || 'Not provided'}</p>
                      <p><strong>Address:</strong> {selectedEnquiry.completeAddress || 'Not recorded'}</p>
                      <p><strong>Plan:</strong> {selectedEnquiry.selectedMembershipPlan?.name || selectedEnquiry.selectedPlanName || 'Not recorded'}</p>
                      <p><strong>Submitted:</strong> {formatDate(selectedEnquiry.createdAt)}</p>
                      <p><strong>Status:</strong> {selectedEnquiry.status}</p>
                      <p><strong>Message:</strong> {selectedEnquiry.message || 'No additional message'}</p>
                    </div>}
                    <div className="card table-wrap" style={{ overflowX: 'auto' }}>
                      <table className="table">
                        <thead><tr><th>Customer</th><th>Contact</th><th>Complete Address</th><th>Plan</th><th>Additional Message</th><th>Submitted</th><th>Status</th><th>Manage</th></tr></thead>
                        <tbody>{enquiries.map((enquiry) => (
                          <tr key={enquiry.id}>
                            <td data-label="Customer"><strong>{enquiry.customerName}</strong></td>
                            <td data-label="Contact"><div>{enquiry.phoneNumber}</div><div>{enquiry.email || 'Email not provided'}</div></td>
                            <td data-label="Complete Address">{enquiry.completeAddress || 'Address not recorded on legacy enquiry'}</td>
                            <td data-label="Plan">{enquiry.selectedMembershipPlan?.name || enquiry.selectedPlanName || 'Plan not recorded'}</td>
                            <td data-label="Additional Message">{enquiry.message || 'None'}</td>
                            <td data-label="Submitted">{formatDate(enquiry.createdAt)}</td>
                            <td data-label="Status"><select className="form-input" aria-label={`Status for ${enquiry.customerName}`} value={enquiry.status} disabled={Boolean(busyAction)} onChange={(event) => updateEnquiryStatus(enquiry.id, event.target.value)}>
                              {ENQUIRY_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                            </select></td>
                            <td data-label="Manage" style={{ overflow: 'visible' }}><div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => viewEnquiry(enquiry.id)} disabled={Boolean(busyAction)}>View Details</button>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => deleteEnquiry(enquiry)} disabled={Boolean(busyAction)}>Delete</button>
                            </div></td>
                          </tr>
                        ))}</tbody>
                      </table>
                      {enquiries.length === 0 && <p className="plan-selection-note">There are no membership enquiries for these filters.</p>}
                    </div>
                    {enquiryPagination.total > 20 && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px', marginTop: '20px' }}>
                      <button type="button" className="btn btn--ghost btn--sm" disabled={enquiryPage <= 1 || Boolean(busyAction)} onClick={() => refreshData({ page: enquiryPage - 1 })}>Previous</button>
                      <span aria-live="polite">Page {enquiryPage} of {enquiryPagination.totalPages}</span>
                      <button type="button" className="btn btn--ghost btn--sm" disabled={enquiryPage >= enquiryPagination.totalPages || Boolean(busyAction)} onClick={() => refreshData({ page: enquiryPage + 1 })}>Next</button>
                    </div>}
                  </section>

                  <section>
                    <div className="eyebrow eyebrow--left">Correspondence</div>
                    <h2>Contact Messages</h2>
                    <form onSubmit={applyMessageFilters} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', margin: '16px 0' }}>
                      <input className="form-input" aria-label="Search contact messages" placeholder="Search messages" value={messageSearch} onChange={(event) => setMessageSearch(event.target.value)} maxLength={100} style={{ flex: '1 1 150px' }} />
                      <select className="form-input" aria-label="Filter read status" value={messageReadFilter} onChange={(event) => setMessageReadFilter(event.target.value)} style={{ flex: '1 1 150px' }}>
                        <option value="">All messages</option><option value="false">Unread</option><option value="true">Read</option>
                      </select>
                      <button type="submit" className="btn btn--ghost btn--sm" disabled={Boolean(busyAction)}>Apply Filters</button>
                    </form>
                    <div className="card table-wrap">
                      <table className="table">
                        <thead><tr><th>Name</th><th>Contact</th><th>Subject</th><th>Message</th><th>Received</th><th>Status</th><th>Manage</th></tr></thead>
                        <tbody>{messages.map((message) => (
                          <tr key={message.id}>
                            <td data-label="Name">{message.name}</td>
                            <td data-label="Contact">{message.email}{message.phone && <div>{message.phone}</div>}</td>
                            <td data-label="Subject">{message.subject}</td>
                            <td data-label="Message">{message.message}</td>
                            <td data-label="Received">{formatDate(message.createdAt)}</td>
                            <td data-label="Status"><span className="status-tag">{message.isRead ? 'Read' : 'Unread'}</span></td>
                            <td data-label="Manage"><div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => updateMessageReadStatus(message)} disabled={Boolean(busyAction)}>{message.isRead ? 'Mark Unread' : 'Mark Read'}</button>
                              <button type="button" className="btn btn--ghost btn--sm" onClick={() => deleteMessage(message)} disabled={Boolean(busyAction)}>Delete</button>
                            </div></td>
                          </tr>
                        ))}</tbody>
                      </table>
                      {messages.length === 0 && <p className="plan-selection-note">There are no contact messages for these filters.</p>}
                    </div>
                  </section>

                  <section>
                    <div className="eyebrow eyebrow--left">Owner Activity</div>
                    <h2>Audit Log</h2>
                    <div className="card table-wrap">
                      <table className="table">
                        <thead><tr><th>Time</th><th>Owner</th><th>Action</th><th>Resource</th></tr></thead>
                        <tbody>{auditLogs.map((entry) => (
                          <tr key={entry.id}>
                            <td data-label="Time">{formatDate(entry.createdAt)}</td>
                            <td data-label="Owner">{entry.adminUser?.fullName || 'Owner'}</td>
                            <td data-label="Action">{entry.action}</td>
                            <td data-label="Resource">{entry.targetResource}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                      {auditLogs.length === 0 && <p className="plan-selection-note">No owner activity is recorded yet.</p>}
                    </div>
                  </section>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

export default AdminDashboard;
