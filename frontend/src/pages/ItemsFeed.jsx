import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Filter, RefreshCw, Package, MapPin, Tag } from 'lucide-react';
import { api } from '../services/api';
import { ItemCard } from '../components/ItemCard';

export const ItemsFeed = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters state initialized from URL query params
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [type, setType] = useState(searchParams.get('type') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [location, setLocation] = useState(searchParams.get('location') || '');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalItems: 0 });

  const fetchItems = async (page = 1, activeFilters = null) => {
    setLoading(true);
    try {
      const f = activeFilters || {
        search: searchParams.get('search') || '',
        type: searchParams.get('type') || '',
        category: searchParams.get('category') || '',
        status: searchParams.get('status') || '',
        location: searchParams.get('location') || '',
      };

      const params = { page, limit: 12 };
      if (f.search) params.search = f.search;
      if (f.type) params.type = f.type;
      if (f.category) params.category = f.category;
      if (f.status) params.status = f.status;
      if (f.location) params.location = f.location;

      const res = await api.items.getAll(params);
      if (res.success && res.data) {
        const list = Array.isArray(res.data) ? res.data : (res.data.items || []);
        setItems(list);
        const pag = res.pagination || res.data.pagination;
        if (pag) {
          setPagination({
            page: pag.page || page,
            totalPages: pag.totalPages || pag.pages || 1,
            totalItems: pag.totalItems ?? pag.total ?? list.length,
          });
        }
      }
    } catch (err) {
      console.error('Error fetching items:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const urlFilters = {
      search: searchParams.get('search') || '',
      type: searchParams.get('type') || '',
      category: searchParams.get('category') || '',
      status: searchParams.get('status') || '',
      location: searchParams.get('location') || '',
    };
    setSearch(urlFilters.search);
    setType(urlFilters.type);
    setCategory(urlFilters.category);
    setStatus(urlFilters.status);
    setLocation(urlFilters.location);
    fetchItems(1, urlFilters);
  }, [searchParams]);

  // Live auto-filter when user types in search/location or selects dropdowns
  useEffect(() => {
    const timer = setTimeout(() => {
      const current = {
        search: searchParams.get('search') || '',
        type: searchParams.get('type') || '',
        category: searchParams.get('category') || '',
        status: searchParams.get('status') || '',
        location: searchParams.get('location') || '',
      };

      if (
        search === current.search &&
        type === current.type &&
        category === current.category &&
        status === current.status &&
        location === current.location
      ) {
        return;
      }

      const newParams = {};
      if (search.trim()) newParams.search = search.trim();
      if (type) newParams.type = type;
      if (category) newParams.category = category;
      if (status) newParams.status = status;
      if (location.trim()) newParams.location = location.trim();
      setSearchParams(newParams, { replace: true });
    }, 250);

    return () => clearTimeout(timer);
  }, [search, type, category, status, location]);

  const handleFilterApply = (e) => {
    e.preventDefault();
    const newParams = {};
    if (search) newParams.search = search;
    if (type) newParams.type = type;
    if (category) newParams.category = category;
    if (status) newParams.status = status;
    if (location) newParams.location = location;
    setSearchParams(newParams);
  };

  const handleReset = () => {
    setSearch('');
    setType('');
    setCategory('');
    setStatus('');
    setLocation('');
    setSearchParams({});
  };

  return (
    <div className="items-feed-page fade-in">
      <div className="page-header">
        <h1 className="page-title">Campus Belongings Directory</h1>
        <p className="page-sub">Filter and search lost and found listings posted by campus members.</p>
      </div>

      {/* Filters Bar */}
      <form onSubmit={handleFilterApply} className="glass-card filter-card">
        <div className="filter-grid">
          <div className="filter-input-wrap">
            <Search size={18} className="icon" />
            <input
              type="text"
              placeholder="Search title or description..."
              className="form-input filter-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-select-wrap">
            <select
              className="form-select"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="">All Types</option>
              <option value="lost">Lost</option>
              <option value="found">Found</option>
            </select>
          </div>

          <div className="filter-select-wrap">
            <select
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="electronics">Electronics</option>
              <option value="documents">Documents & IDs</option>
              <option value="books">Books & Stationery</option>
              <option value="clothing">Clothing & Accessories</option>
              <option value="keys">Keys & Badges</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="filter-select-wrap">
            <select
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="open">Open / Active</option>
              <option value="claimed">Claimed</option>
              <option value="resolved">Resolved</option>
              <option value="claimed,resolved">Reunited (Claimed &amp; Resolved)</option>
            </select>
          </div>

          <div className="filter-input-wrap">
            <MapPin size={18} className="icon" />
            <input
              type="text"
              placeholder="Filter by building / area..."
              className="form-input filter-input"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div className="filter-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset}>
            <RefreshCw size={14} />
            <span>Reset Filters</span>
          </button>
          <button type="submit" className="btn btn-primary btn-sm">
            <Filter size={14} />
            <span>Apply Filters</span>
          </button>
        </div>
      </form>

      {/* Items Feed Grid */}
      {loading ? (
        <div className="flex-center py-16">
          <div className="spinner"></div>
        </div>
      ) : items.length > 0 ? (
        <>
          <div className="grid-cards mt-6">
            {items.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="pagination-bar">
              <button
                className="btn btn-secondary btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchItems(pagination.page - 1)}
              >
                Previous
              </button>
              <span className="pagination-info">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                className="btn btn-secondary btn-sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchItems(pagination.page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="glass-card empty-state my-8">
          <Package size={52} className="text-muted mb-3" />
          <h3>No Matching Belongings Found</h3>
          <p>Try adjusting your search keywords or clearing filter parameters.</p>
          <button onClick={handleReset} className="btn btn-secondary mt-4">
            Clear All Filters
          </button>
        </div>
      )}

      <style>{`
        .items-feed-page {
          display: flex;
          flex-direction: column;
          gap: 2rem;
        }
        .page-header {
          margin-bottom: 0.5rem;
        }
        .page-title {
          font-size: 2.2rem;
          font-weight: 800;
          color: var(--text-main);
        }
        .page-sub {
          color: var(--text-muted);
          font-size: 0.95rem;
        }
        .filter-card {
          padding: 1.25rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .filter-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1fr 1.4fr;
          gap: 1rem;
        }
        .filter-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .filter-input-wrap .icon {
          position: absolute;
          left: 0.85rem;
          color: var(--text-dim);
          pointer-events: none;
        }
        .filter-input {
          padding-left: 2.5rem !important;
        }
        .filter-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 0.75rem;
          border-top: 1px solid var(--border-color);
          padding-top: 0.85rem;
        }
        .mt-6 { margin-top: 1.5rem; }
        .my-8 { margin-top: 2rem; margin-bottom: 2rem; }
        .pagination-bar {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          margin-top: 2rem;
        }
        .pagination-info {
          font-size: 0.9rem;
          color: var(--text-muted);
        }

        @media (max-width: 900px) {
          .filter-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};
