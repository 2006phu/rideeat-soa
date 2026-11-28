import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin, X, Loader2, Navigation, Compass } from 'lucide-react';
import { apiRegistry } from '../services/ApiClient.js';

export default function AddressSearchInput({
  label,
  icon3D,
  currentLocation,
  onSelectLocation,
  placeholder = 'Nhập số nhà, tên đường hoặc địa danh...',
  disabled = false,
  accentColor = '#00b14f',
  extraActionBtn = null,
  onStartMapPick = null,
  isMapPickingActive = false,
  themeMode = 'light'
}) {
  const [query, setQuery] = useState(currentLocation?.name || '');
  const [isFocused, setIsFocused] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const wrapperRef = useRef(null);

  // Sync displayed query when currentLocation changes from external action (e.g. GPS, map click)
  useEffect(() => {
    if (!isFocused && currentLocation?.name) {
      setQuery(currentLocation.name);
    }
  }, [currentLocation, isFocused]);

  // Debounced geocoding search
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const results = await apiRegistry.map.searchLocations(trimmed);
        setSuggestions(results || []);
      } catch (err) {
        console.warn('Geocoding search failed:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
        setIsFocused(false);
        if (currentLocation?.name) {
          setQuery(currentLocation.name);
        }
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [currentLocation]);

  const handleSelect = (item) => {
    setQuery(item.name);
    setIsOpen(false);
    setIsFocused(false);
    onSelectLocation(item);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setQuery('');
    setSuggestions([]);
    setIsOpen(true);
  };

  return (
    <div className="address-autocomplete-container" ref={wrapperRef}>
      {/* Compact Single-Row Input + Inline Icon Controls */}
      <div className="address-search-box">
        <span className="address-search-icon-left">
          {isSearching ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
        </span>

        <input
          type="text"
          className="address-search-input"
          value={query}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => {
            setIsFocused(true);
            setIsOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
              setIsFocused(false);
            }
          }}
        />

        {query && !disabled && (
          <button
            type="button"
            className="address-search-clear-btn"
            onClick={handleClear}
            title="Xóa"
            aria-label="Xóa"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {extraActionBtn}

        {onStartMapPick && (
          <button
            type="button"
            className={`address-inline-action-btn ${isMapPickingActive ? 'active' : ''}`}
            onClick={onStartMapPick}
            disabled={disabled}
            style={isMapPickingActive ? { background: accentColor, borderColor: accentColor, color: '#ffffff' } : undefined}
            title="Chọn trên bản đồ"
            aria-label="Chọn trên bản đồ"
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Autocomplete Dropdown Popover */}
      {isOpen && !disabled && (
        <div className="address-dropdown-popover">
          {isSearching && suggestions.length === 0 && (
            <div style={{ padding: '10px 12px', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
              <Loader2 className="w-3.5 h-3.5 animate-spin inline-block mr-2" style={{ color: accentColor }} />
              Đang tìm...
            </div>
          )}

          {!isSearching && query.trim().length >= 2 && suggestions.length === 0 && (
            <div style={{ padding: '10px 12px', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
              Không tìm thấy "{query}"
            </div>
          )}

          {suggestions.map((item) => (
            <div
              key={item.id}
              className="address-dropdown-item"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(item);
              }}
            >
              <div className="address-item-icon">
                <MapPin className="w-4 h-4" style={{ color: accentColor }} />
              </div>
              <div className="address-item-content">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="address-item-name">{item.name}</span>
                  <span className={`address-item-tag ${item.source === 'OSM' ? 'osm' : ''}`}>
                    {item.source === 'LOCAL' ? (item.category || 'Địa danh') : 'OSM'}
                  </span>
                </div>
                <div className="address-item-sub">{item.address}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
