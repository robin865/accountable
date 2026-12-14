import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { crmApi } from "../../api/crm";
import type { GlobalSearchResult } from "../../types/crm";
import { formatCurrency } from "../../utils/format";
import { useGlobalSearchShortcut } from "../../hooks/useKeyboardShortcuts";

interface FlatHit {
  key: string;
  path: string;
  label: string;
  meta: string;
  group: "Organizations" | "Contacts" | "Deals";
}

export function GlobalSearch() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GlobalSearchResult | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  useGlobalSearchShortcut(focusInput);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const data = await crmApi.search(trimmed);
        if (cancelled) return;
        setSearchError(null);
        setResults(data);
        setOpen(true);
        setActiveIndex(-1);
      } catch (err) {
        if (cancelled) return;
        setResults(null);
        setSearchError(
          err instanceof Error ? err.message : "Could not complete search.",
        );
        setOpen(true);
      }
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const flatHits = useMemo<FlatHit[]>(() => {
    if (!results) return [];
    return [
      ...results.organizations.map((o) => ({
        key: `org-${o.id}`,
        path: `/organizations/${o.id}`,
        label: o.name,
        meta: o.industry || "Organization",
        group: "Organizations" as const,
      })),
      ...results.contacts.map((c) => ({
        key: `contact-${c.id}`,
        path: `/contacts/${c.id}`,
        label: c.name,
        meta: c.job_title || c.email || c.status,
        group: "Contacts" as const,
      })),
      ...results.deals.map((d) => ({
        key: `deal-${d.id}`,
        path: `/deals/${d.id}`,
        label: d.name,
        meta: formatCurrency(d.value),
        group: "Deals" as const,
      })),
    ];
  }, [results]);

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    if (!nextQuery.trim()) {
      setResults(null);
      setSearchError(null);
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  function selectHit(hit: FlatHit) {
    setOpen(false);
    setQuery("");
    setResults(null);
    setSearchError(null);
    setActiveIndex(-1);
    navigate(hit.path);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!open || flatHits.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatHits.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? flatHits.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      selectHit(flatHits[activeIndex]);
    }
  }

  const groups: Array<"Organizations" | "Contacts" | "Deals"> = [
    "Organizations",
    "Contacts",
    "Deals",
  ];

  return (
    <div className="search-box" ref={containerRef}>
      <Search className="search-icon" size={15} aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        aria-label="Global search"
        placeholder="Search orgs, contacts, deals"
        value={query}
        onChange={(e) => handleQueryChange(e.target.value)}
        onFocus={() => {
          if (query.trim() && results) setOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />
      <span className="search-kbd mono" aria-hidden="true">
        Ctrl K
      </span>

      {open && (
        <div
          className="search-dropdown"
          role="listbox"
          aria-label="Search results"
        >
          {searchError ? (
            <div className="search-empty field-error" role="alert">
              {searchError}
            </div>
          ) : flatHits.length === 0 ? (
            <div className="search-empty">No matching records</div>
          ) : (
            groups.map((groupName) => {
              const items = flatHits.filter((h) => h.group === groupName);
              if (items.length === 0) return null;
              return (
                <div key={groupName}>
                  <div className="search-group-title">{groupName}</div>
                  {items.map((hit) => {
                    const idx = flatHits.indexOf(hit);
                    return (
                      <button
                        key={hit.key}
                        type="button"
                        role="option"
                        aria-selected={idx === activeIndex}
                        className={`search-item${idx === activeIndex ? " active" : ""}`}
                        onClick={() => selectHit(hit)}
                      >
                        <span>{hit.label}</span>
                        <span
                          className={`search-item-meta${
                            groupName === "Deals" ? " mono" : ""
                          }`}
                        >
                          {hit.meta}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
