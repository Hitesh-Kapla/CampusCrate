import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FileCheck, ShieldCheck, Check, XCircle, Clock, ExternalLink, Package, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Toast } from '../components/Toast';
import { ItemCard } from '../components/ItemCard';

export const ClaimsManager = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    ['received', 'sent', 'resolved'].includes(initialTab) ? initialTab : 'received'
  );
  const [claims, setClaims] = useState([]);
  const [resolvedItems, setResolvedItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [updatingId, setUpdatingId] = useState(null);

  const fetchClaimsAndResolved = async () => {
    setLoading(true);
    try {
      const [claimsRes, resolvedRes] = await Promise.allSettled([
        api.claims.getAll(),
        api.items.getAll({ status: 'claimed,resolved', limit: 50 }),
      ]);

      if (claimsRes.status === 'fulfilled' && claimsRes.value.success && claimsRes.value.data) {
        const claimsList = Array.isArray(claimsRes.value.data)
          ? claimsRes.value.data
          : (claimsRes.value.data.claims || []);
        setClaims(claimsList);
      }

      if (resolvedRes.status === 'fulfilled' && resolvedRes.value.success && resolvedRes.value.data) {
        const itemsList = Array.isArray(resolvedRes.value.data)
          ? resolvedRes.value.data
          : (resolvedRes.value.data.items || []);
        setResolvedItems(itemsList);
      }
    } catch (err) {
      console.error('Failed to load claims:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login');
      return;
    }

    fetchClaimsAndResolved();
  }, [user, authLoading]);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (['received', 'sent', 'resolved'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleUpdateStatus = async (claimId, newStatus) => {
    setUpdatingId(claimId);
    try {
      const res = await api.claims.updateStatus(claimId, newStatus);
      if (res.success) {
        setToast({ message: `Claim ${newStatus} successfully`, type: 'success' });
        await fetchClaimsAndResolved();
      }
    } catch (err) {
      setToast({ message: err.message || 'Failed to update claim status.', type: 'error' });
    } finally {
      setUpdatingId(null);
    }
  };

  const isAdmin = user?.role === 'admin' || user?.role === 'ADMIN';
  const currentUserId = user?._id ? String(user._id) : '';

  const receivedClaims = claims.filter((claim) => {
    const claimantId = String(claim.claimant?._id || claim.claimant || '');
    const posterId = String(
      claim.item?.postedBy?._id ||
      claim.item?.postedBy ||
      claim.item?.reporter?._id ||
      claim.item?.reporter ||
      ''
    );
    return posterId === currentUserId || (isAdmin && claimantId !== currentUserId);
  });

  const sentClaims = claims.filter((claim) => {
    const claimantId = String(claim.claimant?._id || claim.claimant || '');
    return claimantId === currentUserId;
  });

  const visibleResolvedItems = isAdmin
    ? resolvedItems
    : resolvedItems.filter((item) => {
        const posterId = String(item.postedBy?._id || item.postedBy || item.reporter?._id || item.reporter || '');
        const claimerId = String(item.claimedBy?._id || item.claimedBy || '');
        return posterId === currentUserId || claimerId === currentUserId;
      });

  const filteredClaims = activeTab === 'sent' ? sentClaims : receivedClaims;

  const getStatusBadge = (statusStr) => {
    switch (statusStr?.toUpperCase()) {
      case 'APPROVED':
        return <span className="badge badge-found"><Check size={12} /> Approved</span>;
      case 'REJECTED':
        return <span className="badge badge-lost"><XCircle size={12} /> Rejected</span>;
      default:
        return <span className="badge badge-claimed"><Clock size={12} /> Pending Review</span>;
    }
  };

  return (
    <div className="claims-manager-page fade-in">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />

      <div className="page-header">
        <h1 className="page-title">Ownership Verification Claims</h1>
        <p className="page-sub">Review claims submitted to prove ownership and track resolved belongings.</p>
      </div>

      {/* Tabs */}
      <div className="glass-card tab-bar">
        <button
          className={`tab-item ${activeTab === 'received' ? 'active' : ''}`}
          onClick={() => handleTabChange('received')}
        >
          <FileCheck size={18} />
          <span>{isAdmin ? `All Campus Claims (${receivedClaims.length})` : `Claims on My Reported Items (${receivedClaims.length})`}</span>
        </button>

        <button
          className={`tab-item ${activeTab === 'sent' ? 'active' : ''}`}
          onClick={() => handleTabChange('sent')}
        >
          <ShieldCheck size={18} />
          <span>Claims I Submitted ({sentClaims.length})</span>
        </button>

        <button
          className={`tab-item ${activeTab === 'resolved' ? 'active' : ''}`}
          onClick={() => handleTabChange('resolved')}
        >
          <CheckCircle2 size={18} />
          <span>Resolved Items ({visibleResolvedItems.length})</span>
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex-center py-16">
          <div className="spinner"></div>
        </div>
      ) : activeTab === 'resolved' ? (
        visibleResolvedItems.length > 0 ? (
          <div className="grid-cards">
            {visibleResolvedItems.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
        ) : (
          <div className="glass-card empty-state my-8">
            <CheckCircle2 size={48} className="text-muted mb-3" />
            <h3>No Resolved Items Yet</h3>
            <p>Items you mark as resolved or hand over after claim approval will appear here.</p>
            <Link to="/items?status=claimed,resolved" className="btn btn-secondary mt-4">
              View All Campus Reunited Items
            </Link>
          </div>
        )
      ) : filteredClaims.length > 0 ? (
        <div className="claims-grid">
          {filteredClaims.map((claim) => (
            <div key={claim._id} className="glass-card claim-card">
              <div className="claim-header">
                <div className="claim-item-title-wrap">
                  <Package size={18} className="text-primary" />
                  <Link to={`/items/${claim.item?._id || claim.item}`} className="claim-item-link">
                    {claim.item?.title || 'Belonging Listing'}
                  </Link>
                  {claim.item?.status && claim.item.status !== 'open' && (
                    <span className={`badge ${claim.item.status === 'resolved' ? 'badge-resolved' : 'badge-claimed'}`}>
                      {claim.item.status}
                    </span>
                  )}
                </div>
                <div className="claim-status">
                  {getStatusBadge(claim.status)}
                </div>
              </div>

              <div className="claim-body">
                <div className="proof-section">
                  <span className="section-label">Submitted Proof of Ownership:</span>
                  <p className="proof-text">{claim.proofDescription || 'No description provided.'}</p>
                </div>

                {claim.adminNotes && (
                  <div className="proof-section">
                    <span className="section-label">Review Notes:</span>
                    <p className="proof-text">{claim.adminNotes}</p>
                  </div>
                )}

                {(() => {
                  const isSafeUrl = (u) => typeof u === 'string' && (/^https?:\/\//i.test(u.trim()) || u.trim().startsWith('/uploads/'));
                  const proofImgs = (Array.isArray(claim.proofImages) && claim.proofImages.length > 0
                    ? claim.proofImages
                    : (claim.proofImageUrl ? [claim.proofImageUrl] : [])).filter(isSafeUrl);
                  return proofImgs.length > 0 ? (
                    <div className="proof-image-link">
                      {proofImgs.map((imgUrl, idx) => (
                        <a key={idx} href={imgUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                          <span>View Proof Image{proofImgs.length > 1 ? ` #${idx + 1}` : ''}</span>
                          <ExternalLink size={14} />
                        </a>
                      ))}
                    </div>
                  ) : null;
                })()}

                <div className="claimant-meta">
                  <span>Claimant: <strong>{claim.claimant?.name || 'Student/User'}</strong> ({claim.claimant?.email || 'N/A'})</span>
                  <span className="claim-date">Date: {new Date(claim.createdAt).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Action Buttons for Received Claims */}
              {isAdmin && activeTab === 'received' && (claim.status || '').toLowerCase() === 'pending' && (
                <div className="claim-actions">
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleUpdateStatus(claim._id, 'rejected')}
                    disabled={updatingId === claim._id}
                  >
                    <XCircle size={14} />
                    <span>Reject Proof</span>
                  </button>

                  <button
                    className="btn btn-success btn-sm"
                    onClick={() => handleUpdateStatus(claim._id, 'approved')}
                    disabled={updatingId === claim._id}
                  >
                    <Check size={14} />
                    <span>Approve Ownership</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="glass-card empty-state my-8">
          <FileCheck size={48} className="text-muted mb-3" />
          <h3>No Verification Claims</h3>
          <p>
            {activeTab === 'sent'
              ? 'You have not submitted any ownership verification claims yet. Open another user’s item listing and click "Claim Ownership" to submit proof.'
              : isAdmin
                ? 'No pending or resolved claim records are available.'
                : 'You have no received ownership claims here. You cannot approve claims on your own listings; a CampusCrate administrator must verify them.'}
          </p>
          <Link to="/items" className="btn btn-secondary mt-4">
            Browse Belongings Directory
          </Link>
        </div>
      )}

      <style>{`
        .claims-manager-page {
          display: flex;
          flex-direction: column;
          gap: 1.75rem;
        }
        .tab-bar {
          display: flex;
          padding: 0.4rem;
          gap: 0.5rem;
        }
        .tab-item {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          padding: 0.85rem;
          background: transparent;
          border: 1px solid transparent;
          border-radius: var(--radius-md);
          color: var(--text-muted);
          font-weight: 600;
          font-size: 0.95rem;
          cursor: pointer;
          transition: var(--transition);
        }
        .tab-item.active {
          background: rgba(99, 102, 241, 0.15);
          color: var(--primary);
          border-color: var(--border-highlight);
        }
        .claims-grid {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }
        .claim-card {
          padding: 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .claim-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 0.85rem;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .claim-item-title-wrap {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          flex-wrap: wrap;
        }
        .claim-item-link {
          font-size: 1.1rem;
          font-weight: 700;
          color: var(--text-main);
        }
        .claim-item-link:hover {
          color: var(--primary);
        }
        .claim-body {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .section-label {
          font-size: 0.82rem;
          color: var(--text-dim);
          font-weight: 600;
        }
        .proof-text {
          font-size: 0.95rem;
          color: var(--text-muted);
          line-height: 1.5;
        }
        .claimant-meta {
          display: flex;
          justify-content: space-between;
          font-size: 0.85rem;
          color: var(--text-muted);
          border-top: 1px solid var(--border-color);
          padding-top: 0.75rem;
        }
        .claim-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 0.75rem;
          border-top: 1px solid var(--border-color);
          padding-top: 1rem;
        }
        @media (max-width: 768px) {
          .tab-bar {
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  );
};
