import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, PlusCircle, Package, ShieldCheck, Sparkles, ArrowRight, Smartphone, BookOpen, FileText, Shirt, Key, HelpCircle, MapPin } from 'lucide-react';
import { api } from '../services/api';
import { ItemCard } from '../components/ItemCard';

export const Home = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [recentItems, setRecentItems] = useState([]);
  const [stats, setStats] = useState({ totalItems: 0, lostCount: 0, foundCount: 0, resolvedCount: 0 });
  const [loading, setLoading] = useState(true);
  const searchWrapperRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const res = await api.items.getAll({ limit: 6 });
        if (res.success && res.data) {
          const items = res.data.items || res.data;
          setRecentItems(Array.isArray(items) ? items : []);

          const pagination = res.pagination || res.data.pagination;
          const apiStats = pagination?.stats;

          // Use global DB counts from API when available, fallback to current page counts
          const lost = apiStats?.lostCount ?? items.filter(i => i.type === 'lost').length;
          const found = apiStats?.foundCount ?? items.filter(i => i.type === 'found').length;
          const resolved = apiStats?.resolvedCount ?? items.filter(i => i.status === 'resolved' || i.status === 'claimed').length;

          setStats({
            totalItems: pagination?.total || items.length,
            lostCount: lost,
            foundCount: found,
            resolvedCount: resolved,
          });
        }
      } catch (err) {
        console.error('Failed to load home feed data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadHomeData();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults(recentItems);
      setSearchLoading(false);
      return;
    }

    let cancelled = false;
    setSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.items.getAll({ search: trimmed, limit: 6 });
        if (!cancelled && res.success && res.data) {
          const list = Array.isArray(res.data) ? res.data : (res.data.items || []);
          setSearchResults(list);
        }
      } catch (err) {
        console.error('Live search error:', err);
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, searchOpen, recentItems]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchOpen(false);
    if (searchQuery.trim()) {
      navigate(`/items?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/items');
    }
  };

  const categories = [
    { name: 'Electronics', icon: <Smartphone size={20} />, value: 'electronics' },
    { name: 'Documents & IDs', icon: <FileText size={20} />, value: 'documents' },
    { name: 'Books & Notes', icon: <BookOpen size={20} />, value: 'books' },
    { name: 'Clothing', icon: <Shirt size={20} />, value: 'clothing' },
    { name: 'Keys', icon: <Key size={20} />, value: 'keys' },
    { name: 'Other', icon: <HelpCircle size={20} />, value: 'other' },
  ];

  return (
    <div className="home-page fade-in">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-badge">
          <Sparkles size={14} />
          <span>Smart College Lost & Found System</span>
        </div>

        <h1 className="hero-title">
          Lost Something on Campus? <br />
          <span className="gradient-text">We'll Help You Crate It Back.</span>
        </h1>

        <p className="hero-subtitle">
          CampusCrate connects students, faculty, and security staff to report, track, and reunite lost possessions across campus buildings in real-time.
        </p>

        {/* Hero Search Box with Instant Dropdown Listings */}
        <div className="hero-search-wrapper" ref={searchWrapperRef}>
          <form onSubmit={handleSearchSubmit} className="hero-search-box glass-card">
            <Search size={22} className="search-icon" />
            <input
              type="text"
              placeholder="Search lost laptop, wallet, ID card, keys, room number..."
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onClick={() => setSearchOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchOpen(false);
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              className="hero-search-input"
              aria-label="Search campus lost and found items"
            />
            <button type="submit" className="btn btn-primary btn-lg">
              <span>Find Item</span>
              <ArrowRight size={18} />
            </button>
          </form>

          {searchOpen && (
            <div className="glass-card search-dropdown fade-in">
              <div className="search-dropdown-header">
                <span>
                  {searchQuery.trim()
                    ? `Matching listings for "${searchQuery.trim()}"`
                    : 'Recent Campus Listings (type to filter)'}
                </span>
                <Link
                  to={searchQuery.trim() ? `/items?search=${encodeURIComponent(searchQuery.trim())}` : '/items'}
                  onClick={() => setSearchOpen(false)}
                  className="search-view-all"
                >
                  View in Directory <ArrowRight size={13} />
                </Link>
              </div>

              {searchLoading ? (
                <div className="search-dropdown-empty">
                  <div className="spinner"></div>
                  <span>Searching listings...</span>
                </div>
              ) : searchResults.length > 0 ? (
                <div className="search-dropdown-list">
                  {searchResults.map((item) => (
                    <Link
                      key={item._id}
                      to={`/items/${item._id}`}
                      onClick={() => setSearchOpen(false)}
                      className="search-result-row"
                    >
                      <div className="search-result-main">
                        <span className="search-result-title">{item.title}</span>
                        <span className="search-result-meta">
                          <MapPin size={12} /> {item.location || 'Campus'} • {item.category || 'other'}
                        </span>
                      </div>
                      <div className="search-result-badges">
                        <span className={`badge ${item.type === 'found' ? 'badge-found' : 'badge-lost'}`}>
                          {item.type}
                        </span>
                        {item.status && item.status !== 'open' && (
                          <span className={`badge ${item.status === 'resolved' ? 'badge-resolved' : 'badge-claimed'}`}>
                            {item.status}
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="search-dropdown-empty">
                  <span>No matching items found. Try another keyword or browse all listings.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick CTA Actions */}
        <div className="hero-cta-buttons">
          <Link to="/items" className="btn btn-secondary">
            <Search size={18} />
            <span>Browse All Listings</span>
          </Link>
          <Link to="/report-item" className="btn btn-primary">
            <PlusCircle size={18} />
            <span>Report Lost / Found Item</span>
          </Link>
        </div>
      </section>

      {/* Stats Counter Section */}
      <section className="stats-section grid-cards">
        <Link to="/items?type=lost&status=open" className="glass-card stat-card stat-card-link">
          <div className="stat-icon lost-icon"><Package size={24} /></div>
          <div className="stat-content">
            <span className="stat-number">{stats.lostCount}</span>
            <span className="stat-label">Active Lost Items</span>
          </div>
          <ArrowRight size={18} className="stat-arrow" />
        </Link>

        <Link to="/items?type=found&status=open" className="glass-card stat-card stat-card-link">
          <div className="stat-icon found-icon"><ShieldCheck size={24} /></div>
          <div className="stat-content">
            <span className="stat-number">{stats.foundCount}</span>
            <span className="stat-label">Found Belongings</span>
          </div>
          <ArrowRight size={18} className="stat-arrow" />
        </Link>

        <Link to="/items?status=claimed,resolved" className="glass-card stat-card stat-card-link">
          <div className="stat-icon resolved-icon"><Sparkles size={24} /></div>
          <div className="stat-content">
            <span className="stat-number">{stats.resolvedCount}+</span>
            <span className="stat-label">Reunited Owners</span>
          </div>
          <ArrowRight size={18} className="stat-arrow" />
        </Link>
      </section>

      {/* Category Pills Section */}
      <section className="category-section">
        <h2 className="section-title">Explore by Category</h2>
        <div className="category-grid">
          {categories.map((cat) => (
            <Link
              key={cat.value}
              to={`/items?category=${cat.value}`}
              className="glass-card category-card"
            >
              <div className="cat-icon">{cat.icon}</div>
              <span className="cat-name">{cat.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent Items Section */}
      <section className="recent-items-section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Recently Reported Items</h2>
            <p className="section-sub">Check if someone found your item or reported something you lost.</p>
          </div>
          <Link to="/items" className="btn btn-secondary btn-sm">
            <span>View All</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div className="flex-center py-12">
            <div className="spinner"></div>
          </div>
        ) : recentItems.length > 0 ? (
          <div className="grid-cards">
            {recentItems.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
        ) : (
          <div className="glass-card empty-state">
            <Package size={48} className="text-muted mb-2" />
            <h3>No Items Reported Yet</h3>
            <p>Be the first to post a lost or found item on CampusCrate.</p>
            <Link to="/report-item" className="btn btn-primary mt-4">
              Report Item Now
            </Link>
          </div>
        )}
      </section>

      {/* How it Works Section */}
      <section className="how-it-works-section glass-card">
        <h2 className="section-title text-center">How CampusCrate Works</h2>
        <div className="steps-grid">
          <div className="step-card">
            <div className="step-num">1</div>
            <h3>Report Belonging</h3>
            <p>Post details, location, and photos of a lost or found item on campus.</p>
          </div>
          <div className="step-card">
            <div className="step-num">2</div>
            <h3>Verify Ownership</h3>
            <p>Submit proof of ownership or unique identifiers to request verification.</p>
          </div>
          <div className="step-card">
            <div className="step-num">3</div>
            <h3>Safe Handover</h3>
            <p>Coordinate securely through campus administration or direct verification.</p>
          </div>
        </div>
      </section>

      <style>{`
        .home-page {
          display: flex;
          flex-direction: column;
          gap: 4rem;
        }
        .hero-section {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          padding: 3rem 1rem 1rem;
          max-width: 850px;
          margin: 0 auto;
          position: relative;
          z-index: 20;
        }
        .hero-search-wrapper {
          width: 100%;
          position: relative;
          margin-bottom: 1.75rem;
        }
        .hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.4rem 1rem;
          background: rgba(99, 102, 241, 0.12);
          border: 1px solid var(--border-highlight);
          border-radius: 50px;
          color: var(--primary);
          font-size: 0.85rem;
          font-weight: 600;
          margin-bottom: 1.5rem;
        }
        .hero-title {
          font-size: 3rem;
          font-weight: 800;
          color: var(--text-main);
          margin-bottom: 1.25rem;
        }
        .hero-subtitle {
          font-size: 1.1rem;
          color: var(--text-muted);
          max-width: 680px;
          margin-bottom: 2.25rem;
        }
        .hero-search-box {
          width: 100%;
          display: flex;
          align-items: center;
          padding: 0.5rem 0.5rem 0.5rem 1.25rem;
          gap: 0.75rem;
          border-radius: var(--radius-xl);
        }
        .search-dropdown {
          position: absolute;
          top: calc(100% + 0.5rem);
          left: 0;
          right: 0;
          z-index: 50;
          background: rgba(15, 23, 42, 0.97);
          border-color: var(--border-highlight);
          padding: 0.75rem;
          text-align: left;
          box-shadow: 0 20px 45px rgba(0, 0, 0, 0.65);
        }
        .search-dropdown-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.25rem 0.5rem 0.6rem;
          border-bottom: 1px solid var(--border-color);
          font-size: 0.8rem;
          color: var(--text-muted);
          gap: 0.5rem;
        }
        .search-view-all {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          color: var(--primary);
          font-weight: 600;
          white-space: nowrap;
        }
        .search-dropdown-list {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          margin-top: 0.4rem;
          max-height: 320px;
          overflow-y: auto;
        }
        .search-result-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 0.65rem 0.75rem;
          border-radius: var(--radius-md);
          transition: var(--transition);
        }
        .search-result-row:hover {
          background: rgba(99, 102, 241, 0.14);
        }
        .search-result-main {
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
          min-width: 0;
        }
        .search-result-title {
          font-weight: 600;
          color: var(--text-main);
          font-size: 0.95rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .search-result-meta {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          font-size: 0.78rem;
          color: var(--text-muted);
          text-transform: capitalize;
        }
        .search-result-badges {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          flex-shrink: 0;
        }
        .search-dropdown-empty {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.6rem;
          padding: 1.25rem;
          color: var(--text-muted);
          font-size: 0.9rem;
        }
        .search-icon {
          color: var(--text-dim);
        }
        .hero-search-input {
          flex: 1;
          background: transparent;
          border: none;
          outline: none;
          color: var(--text-main);
          font-size: 1.05rem;
        }
        .hero-cta-buttons {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        .stats-section {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1.5rem;
        }
        .stat-card {
          padding: 1.5rem;
          display: flex;
          align-items: center;
          gap: 1.25rem;
        }
        .stat-card-link {
          cursor: pointer;
        }
        .stat-card-link:hover {
          transform: translateY(-4px);
          border-color: var(--primary);
        }
        .stat-arrow {
          margin-left: auto;
          color: var(--text-dim);
          transition: var(--transition);
        }
        .stat-card-link:hover .stat-arrow {
          color: var(--primary);
          transform: translateX(3px);
        }
        .stat-icon {
          width: 52px;
          height: 52px;
          border-radius: var(--radius-md);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .lost-icon { background: rgba(239, 68, 68, 0.15); color: #fca5a5; }
        .found-icon { background: rgba(16, 185, 129, 0.15); color: #6ee7b7; }
        .resolved-icon { background: rgba(139, 92, 246, 0.15); color: #c4b5fd; }
        
        .stat-content {
          display: flex;
          flex-direction: column;
        }
        .stat-number {
          font-family: var(--font-heading);
          font-size: 1.8rem;
          font-weight: 800;
          color: var(--text-main);
          line-height: 1;
        }
        .stat-label {
          font-size: 0.85rem;
          color: var(--text-muted);
        }
        .section-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          margin-bottom: 1.75rem;
        }
        .section-title {
          font-size: 1.75rem;
          font-weight: 700;
          color: var(--text-main);
        }
        .section-sub {
          font-size: 0.92rem;
          color: var(--text-muted);
        }
        .category-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 1rem;
          margin-top: 1.25rem;
        }
        .category-card {
          padding: 1.25rem 0.75rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.75rem;
          text-align: center;
        }
        .category-card:hover {
          transform: translateY(-4px);
          border-color: var(--primary);
        }
        .cat-icon {
          color: var(--primary);
        }
        .cat-name {
          font-size: 0.85rem;
          font-weight: 600;
          color: var(--text-main);
        }
        .how-it-works-section {
          padding: 3rem 2rem;
        }
        .text-center { text-align: center; }
        .steps-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 2rem;
          margin-top: 2.5rem;
        }
        .step-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 0.75rem;
        }
        .step-num {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          background: var(--gradient-primary);
          color: white;
          font-weight: 800;
          font-size: 1.2rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .empty-state {
          padding: 3rem;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .py-12 { padding-top: 3rem; padding-bottom: 3rem; }

        @media (max-width: 900px) {
          .hero-title { font-size: 2.2rem; }
          .stats-section { grid-template-columns: 1fr; }
          .category-grid { grid-template-columns: repeat(3, 1fr); }
          .steps-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
};
