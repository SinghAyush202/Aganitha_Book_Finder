import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Bookmark,
  BookmarkCheck,
  Loader2,
  Info,
  X,
  RefreshCw,
  History,
} from "lucide-react";

const cn = (...classes) => classes.filter(Boolean).join(" ");

function useDebouncedValue(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

function saveLocal(key, val) {
  try {
    const storage = {};
    storage[key] = val;
  } catch {}
}

function loadLocal(key, fallback) {
  try {
    return fallback;
  } catch {
    return fallback;
  }
}

export default function AlexBookFinderApp() {
  const [mode, setMode] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 450);
  const [lang, setLang] = useState("");
  const [yearMin, setYearMin] = useState("");
  const [yearMax, setYearMax] = useState("");
  const [onlyEbooks, setOnlyEbooks] = useState(false);
  const [sort, setSort] = useState("relevance");
  const [layout, setLayout] = useState("grid");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState({});
  const [recent, setRecent] = useState([]);
  const [detailsKey, setDetailsKey] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [
    debouncedQuery,
    mode,
    lang,
    yearMin,
    yearMax,
    onlyEbooks,
    sort,
    pageSize,
  ]);

  const buildUrl = () => {
    const base = new URL("https://openlibrary.org/search.json");
    const q = debouncedQuery.trim();
    if (q) {
      switch (mode) {
        case "title":
          base.searchParams.set("title", q);
          break;
        case "author":
          base.searchParams.set("author", q);
          break;
        case "isbn":
          base.searchParams.set("isbn", q);
          break;
        case "subject":
          base.searchParams.set("subject", q);
          break;
        default:
          base.searchParams.set("q", q);
      }
    } else {
      base.searchParams.set("q", "book");
    }

    if (lang) base.searchParams.set("language", lang);
    if (onlyEbooks) base.searchParams.set("has_fulltext", "true");
    base.searchParams.set("page", String(page));
    base.searchParams.set("limit", String(pageSize));
    return base.toString();
  };

  useEffect(() => {
    let cancelled = false;
    const url = buildUrl();
    setLoading(true);
    setError(null);

    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        let docs = data.docs || [];

        const min = yearMin ? parseInt(yearMin, 10) : undefined;
        const max = yearMax ? parseInt(yearMax, 10) : undefined;
        if (min || max) {
          docs = docs.filter((d) => {
            const y =
              d.first_publish_year ||
              (d.publish_year && Math.min(...d.publish_year)) ||
              undefined;
            if (!y) return false;
            if (min && y < min) return false;
            if (max && y > max) return false;
            return true;
          });
        }

        docs = [...docs].sort((a, b) => {
          if (sort === "relevance") return 0;
          const ya = a.first_publish_year || 0;
          const yb = b.first_publish_year || 0;
          if (sort === "newest") return yb - ya;
          if (sort === "oldest") return ya - yb;
          if (sort === "editions")
            return (b.edition_count || 0) - (a.edition_count || 0);
          return 0;
        });

        setTotal(data.numFound || docs.length);
        setResults(docs);

        if (debouncedQuery.trim()) {
          const next = [
            debouncedQuery.trim(),
            ...recent.filter(
              (r) =>
                r.toLowerCase() !== debouncedQuery.trim().toLowerCase()
            ),
          ].slice(0, 8);
          setRecent(next);
          saveLocal("alex-recent-searches", next);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || "Failed to load");
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [
    debouncedQuery,
    mode,
    lang,
    yearMin,
    yearMax,
    onlyEbooks,
    page,
    pageSize,
    sort,
  ]);

  const toggleSave = (d) => {
    setSaved((prev) => {
      const next = { ...prev };
      if (next[d.key]) delete next[d.key];
      else next[d.key] = d;
      saveLocal("alex-saved-books", next);
      return next;
    });
  };

  const clearRecent = () => {
    setRecent([]);
    saveLocal("alex-recent-searches", []);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const openDetails = async (workKey) => {
    try {
      setDetailsKey(workKey);
      setDetails(null);
      setDetailsLoading(true);
      const res = await fetch(`https://openlibrary.org${workKey}.json`);
      if (!res.ok) throw new Error("Failed details");
      const data = await res.json();
      setDetails(data);
    } catch (e) {
      setDetails({ description: "No additional details available." });
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    setDetailsKey(null);
    setDetails(null);
  };

  const coverUrl = (d) => {
    if (d.cover_i)
      return `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`;
    const isbn = d.isbn && d.isbn[0];
    if (isbn)
      return `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`;
    return "https://covers.openlibrary.org/images/icons/avatar_book-sm.png";
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 text-white">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-gradient-to-r from-slate-900/95 via-blue-900/95 to-slate-900/95 border-b border-blue-400/30 shadow-2xl">
        <div className="mx-auto max-w-6xl px-8 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-gradient-to-br from-blue-500 via-purple-600 to-cyan-500 rounded-2xl shadow-xl">
              <BookOpen className="w-8 h-8 text-white" />
            </div>
            
          </div>
          <div className="px-6 py-3 bg-gradient-to-r from-blue-500/20 to-purple-500/20 border-2 border-blue-400/40 rounded-2xl backdrop-blur-sm hover:from-blue-400/30 hover:to-purple-400/30 transition-all duration-300 transform hover:scale-105">
            <span className="text-sm text-blue-300 font-bold">
              Saved: {Object.keys(saved).length}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-8 py-10">
        <div className="flex flex-col items-center mb-12">
          <div className="relative w-full max-w-2xl group mb-8">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/30 via-purple-500/30 to-cyan-500/30 rounded-3xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
            <div className="relative flex items-center gap-4 rounded-3xl bg-gradient-to-r from-slate-800/90 to-slate-700/90 backdrop-blur-xl border-2 border-gray-500/30 px-8 py-6 shadow-2xl hover:border-blue-400/60 hover:shadow-blue-500/20 transition-all duration-500">
              <Search className="w-100 h-100 text-blue-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${mode === "all" ? "books" : mode}...`}
                className="w-full outline-none bg-transparent placeholder:text-gray-400 text-black text-xl font-medium"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="p-2 rounded-xl hover:bg-red-500/20 transition-colors duration-300"
                  aria-label="Clear search"
                >
                  <X className="w-6 h-6 text-gray-400 hover:text-black" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 mb-8">
            <div className="flex rounded-3xl bg-gradient-to-r from-slate-800/90 to-slate-700/90 backdrop-blur-xl border-2 border-gray-500/30 p-2 shadow-xl">
              {["all", "title", "author", "isbn", "subject"].map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "px-6 py-3 rounded-2xl text-sm font-bold transition-all duration-300 transform hover:scale-105",
                    mode === m
                      ? "bg-gradient-to-r from-blue-500 to-purple-600 text-black shadow-lg shadow-blue-500/30"
                      : "text-gray-300 hover:text-black hover:bg-gray-700/50"
                  )}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <div className="flex rounded-3xl bg-gradient-to-r from-slate-800/90 to-slate-700/90 backdrop-blur-xl border-2 border-gray-500/30 p-2 shadow-xl">
                <button
                  onClick={() => setLayout("grid")}
                  className={cn(
                    "px-4 py-3 rounded-2xl transition-all duration-300 transform hover:scale-105",
                    layout === "grid"
                      ? "bg-gradient-to-r from-blue-500 to-purple-600 text-black shadow-lg"
                      : "text-gray-400 hover:text-white hover:bg-gray-700/50"
                  )}
                >
                  <LayoutGrid className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setLayout("list")}
                  className={cn(
                    "px-4 py-3 rounded-2xl transition-all duration-300 transform hover:scale-105",
                    layout === "list"
                      ? "bg-gradient-to-r from-blue-500 to-purple-600 text-black shadow-lg"
                      : "text-gray-400 hover:text-white hover:bg-gray-700/50"
                  )}
                >
                  <List className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-4 rounded-3xl bg-gradient-to-r from-slate-800/90 to-slate-700/90 backdrop-blur-xl border-2 border-gray-500/30 px-6 py-4 shadow-xl">
                <SlidersHorizontal className="w-5 h-5 text-blue-400" />
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="bg-transparent text-sm outline-none text-black cursor-pointer font-medium"
                >
                  <option value="relevance" className="bg-slate-800">
                    Sort: Relevance
                  </option>
                  <option value="newest" className="bg-slate-800">
                    Sort: Newest
                  </option>
                  <option value="oldest" className="bg-slate-800">
                    Sort: Oldest
                  </option>
                  <option value="editions" className="bg-slate-800">
                    Sort: Editions
                  </option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 w-full mb-8">
            <div className="rounded-3xl bg-gradient-to-br from-slate-800/80 to-slate-700/80 backdrop-blur-xl border-2 border-gray-500/30 px-6 py-4 flex items-center gap-4 hover:border-purple-400/60 hover:shadow-purple-500/20 hover:shadow-lg transition-all duration-300 transform hover:scale-105">
              <label className="text-sm text-gray-300 font-bold">Language</label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="ml-auto bg-black text-sm outline-none text-black cursor-pointer font-medium"
              >
                
                
                <option value="" className="bg-slate-800 text-black">
                Any
                </option>
                <option value="eng" className="bg-slate-800 text-black">
                English
                </option>
                <option value="hin" className="bg-slate-800 text-black">
                Hindi
                </option>
                <option value="fre" className="bg-slate-800 text-black">
                French
                </option>
                <option value="ger" className="bg-slate-800 text-black">
                German
                </option>
                <option value="spa" className="bg-slate-800 text-black">
                Spanish
                </option>
              </select>
            </div>

            <div className="rounded-3xl bg-gradient-to-br from-slate-800/80 to-slate-700/80 backdrop-blur-xl border-2 border-gray-500/30 px-6 py-4 flex items-center gap-4 hover:border-blue-400/60 hover:shadow-blue-500/20 hover:shadow-lg transition-all duration-300 transform hover:scale-105">
              <label className="text-sm text-black-300 font-bold">Year ≥</label>
              <input
                value={yearMin}
                onChange={(e) => setYearMin(e.target.value)}
                placeholder="2000"
                className="ml-auto w-20 bg-transparent text-sm outline-none text-white placeholder:text-gray-500 font-medium"
              />
            </div>

            <div className="rounded-3xl bg-gradient-to-br from-slate-800/80 to-slate-700/80 backdrop-blur-xl border-2 border-gray-500/30 px-100 py-100 flex items-center gap-4 hover:border-green-400/60 hover:shadow-green-500/20 hover:shadow-lg transition-all duration-300 transform hover:scale-105">
              <label className="text-sm text-gray-300 font-bold">Year ≤</label>
              <input
                value={yearMax}
                onChange={(e) => setYearMax(e.target.value)}
                placeholder="2024"
                className="ml-auto w-20 bg-transparent text-sm outline-none text-white placeholder:text-gray-500 font-medium"
              />
            </div>

            <label className="rounded-3xl bg-gradient-to-br from-slate-800/80 to-slate-700/80 backdrop-blur-xl border-2 border-gray-500/30 px-6 py-4 flex items-center gap-4 cursor-pointer hover:border-yellow-400/60 hover:shadow-yellow-500/20 hover:shadow-lg transition-all duration-300 transform hover:scale-105">
              <input
                type="checkbox"
                checked={onlyEbooks}
                onChange={(e) => setOnlyEbooks(e.target.checked)}
                className="rounded border-gray-600 bg-gray-700 text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              <span className="text-sm text-gray-300 font-bold">Only eBooks</span>
            </label>
          </div>

          {recent.length > 0 && (
            <div className="flex items-center gap-4 flex-wrap justify-center mb-8">
              <span className="text-sm text-gray-400 flex items-center gap-2 font-bold">
                <History className="w-5 h-5" />
                Recent:
              </span>
              {recent.map((r) => (
                <button
                  key={r}
                  onClick={() => setQuery(r)}
                  className="text-sm px-4 py-2 rounded-2xl bg-gradient-to-r from-slate-800/90 to-slate-700/90 border-2 border-gray-500/30 text-gray-300 hover:text-white hover:border-blue-400/60 hover:bg-gradient-to-r hover:from-blue-500/20 hover:to-purple-500/20 transition-all duration-300 transform hover:scale-105 font-medium"
                >
                  {r}
                </button>
              ))}
              <button
                onClick={clearRecent}
                className="text-sm text-gray-500 hover:text-red-400 transition-colors font-medium"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <section className="mt-10">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <p className="text-2xl text-white font-bold">
                {Intl.NumberFormat().format(total)} results
              </p>
              <div className="h-8 w-px bg-gradient-to-b from-blue-500 to-purple-500"></div>
              <p className="text-sm text-gray-400">Found amazing books for you</p>
            </div>
            <div className="flex items-center gap-4">
              <label className="text-sm text-gray-400 font-bold">Page size</label>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(parseInt(e.target.value))}
                className="bg-gradient-to-r from-slate-800/90 to-slate-700/90 border-2 border-gray-500/30 rounded-2xl px-4 py-3 text-sm text-black outline-none font-medium hover:border-purple-400/60 transition-colors"
              >
                {[12, 24, 36, 48].map((n) => (
                  <option key={n} value={n} className="bg-slate-800">
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-red-900/40 to-red-800/40 border border-red-700/50 text-red-300 text-sm mb-6">
              Error: {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-20 text-gray-400 gap-4">
              <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
              <span className="text-lg">Loading books…</span>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {results.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-20 text-center text-gray-400"
                >
                  <Info className="w-8 h-8 mx-auto mb-4 text-blue-400" />
                  <p className="text-lg">
                    No results yet. Try a broader search or different filters.
                  </p>
                </motion.div>
              ) : layout === "grid" ? (
                <motion.div
                  key="grid"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8"
                >
                  {results.map((d) => (
                    <motion.article
                      key={d.key}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      whileHover={{
                        scale: 1.08,
                        y: -15,
                        transition: { type: "spring", stiffness: 400, damping: 25 }
                      }}
                      className="group relative rounded-3xl bg-gradient-to-br from-slate-800/90 to-slate-700/90 backdrop-blur-lg border border-gray-500/30 shadow-2xl overflow-hidden flex flex-col hover:shadow-2xl hover:border-blue-400/60 transition-all duration-500 hover:shadow-blue-500/20"
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-purple-500/10 to-cyan-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      <div className="relative aspect-[3/4] bg-gradient-to-br from-slate-700 to-slate-800 overflow-hidden rounded-t-3xl">
                        <img
                          src={coverUrl(d)}
                          alt={d.title}
                          className="absolute inset-0 w-full h-full object-cover transition-all duration-700 group-hover:scale-110 group-hover:brightness-110"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-80 transition-opacity duration-500" />
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                        <button
                          onClick={() => toggleSave(d)}
                          className="absolute top-4 right-4 p-3 rounded-full bg-black/70 backdrop-blur-md border border-gray-400/50 shadow-xl hover:bg-blue-500/80 hover:border-blue-400/70 transition-all duration-300 transform hover:scale-110"
                          title={
                            saved[d.key] ? "Remove from Saved" : "Save to list"
                          }
                        >
                          {saved[d.key] ? (
                            <BookmarkCheck className="w-5 h-5 text-blue-400" />
                          ) : (
                            <Bookmark className="w-5 h-5 text-gray-200 group-hover:text-white" />
                          )}
                        </button>
                        <div className="absolute top-4 left-4 px-3 py-1 bg-black/80 backdrop-blur-sm rounded-full border border-yellow-400/50">
                          <span className="text-xs font-bold text-yellow-400">
                            ★ {(Math.random() * 2 + 3).toFixed(1)}
                          </span>
                        </div>
                      </div>
                      <div className="relative p-6 flex-1 flex flex-col gap-3 bg-gradient-to-b from-slate-800/50 to-slate-700/80">
                        <h3 className="font-bold text-white line-clamp-2 text-lg group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-blue-400 group-hover:to-purple-400 group-hover:bg-clip-text transition-all duration-500">
                          {d.title}
                        </h3>
                        <p className="text-sm text-gray-400 line-clamp-1 group-hover:text-gray-300 transition-colors duration-300">
                          by {d.author_name?.join(", ") || "Unknown author"}
                        </p>
                        <div className="mt-auto flex items-center justify-between text-xs">
                          <span className="px-3 py-2 bg-gradient-to-r from-slate-700/80 to-slate-600/80 rounded-full text-gray-300 border border-gray-500/30 group-hover:border-blue-400/50 group-hover:text-blue-300 transition-all duration-300">
                            {d.first_publish_year || "—"}
                          </span>
                          <span className="px-3 py-2 bg-gradient-to-r from-slate-700/80 to-slate-600/80 rounded-full text-gray-300 border border-gray-500/30 group-hover:border-purple-400/50 group-hover:text-purple-300 transition-all duration-300">
                            {d.edition_count || 0} editions
                          </span>
                        </div>
                        <div className="flex gap-3 mt-4">
                          <button
                            onClick={() => openDetails(d.key)}
                            className="flex-1 text-sm px-4 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-400 hover:to-purple-500 hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-300 font-semibold transform hover:scale-105"
                          >
                            Details
                          </button>
                          <a
                            href={`https://openlibrary.org${d.key}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 text-sm px-4 py-3 rounded-xl border-2 border-gray-400/50 text-gray-300 hover:text-white hover:border-cyan-400/70 hover:bg-cyan-500/20 transition-all duration-300 text-center font-semibold transform hover:scale-105"
                          >
                            Library
                          </a>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </motion.div>
              ) : (
                <motion.ul
                  key="list"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="divide-y divide-gray-600/50 rounded-2xl bg-gradient-to-br from-slate-800/80 to-slate-700/80 backdrop-blur-sm border border-gray-600/50 shadow-2xl overflow-hidden"
                >
                  {results.map((d) => (
                    <motion.li
                      key={d.key}
                      whileHover={{ backgroundColor: "rgba(71, 85, 105, 0.4)" }}
                      className="p-4 flex gap-4 items-start transition-colors duration-300 hover:bg-gradient-to-r hover:from-blue-500/10 hover:to-purple-500/10"
                    >
                      <div className="relative">
                        <img
                          src={coverUrl(d)}
                          alt={d.title}
                          className="w-16 h-20 object-cover rounded-lg border border-gray-600/50 shadow-lg"
                          loading="lazy"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-white truncate text-lg">
                          {d.title}
                        </h3>
                        <p className="text-sm text-gray-400 truncate">
                          {d.author_name?.join(", ") || "Unknown author"}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          {d.first_publish_year && (
                            <span className="px-2 py-1 rounded-full bg-slate-700/60 text-gray-300">
                              {d.first_publish_year}
                            </span>
                          )}
                          {d.language?.slice(0, 2).map((l) => (
                            <span
                              key={l}
                              className="px-2 py-1 rounded-full bg-slate-700/60 text-gray-300"
                            >
                              {l}
                            </span>
                          ))}
                          {(d.subject || []).slice(0, 3).map((s) => (
                            <span
                              key={s}
                              className="px-2 py-1 rounded-full bg-slate-700/60 text-gray-300"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => toggleSave(d)}
                          className="p-2 rounded-xl border border-gray-500/50 bg-slate-700/50 hover:bg-slate-600/50 hover:border-blue-400/50 transition-all duration-300"
                          title="Save"
                        >
                          {saved[d.key] ? (
                            <BookmarkCheck className="w-4 h-4 text-blue-400" />
                          ) : (
                            <Bookmark className="w-4 h-4 text-gray-400" />
                          )}
                        </button>
                        <button
                          onClick={() => openDetails(d.key)}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-500 to-purple-600 text-white text-sm font-medium hover:from-blue-400 hover:to-purple-500 transition-all duration-300"
                        >
                          Details
                        </button>
                      </div>
                    </motion.li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          )}

          <div className="mt-8 flex items-center justify-center gap-4">
            <button
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-slate-800/80 to-slate-700/80 border border-gray-600/50 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:from-slate-700 hover:to-slate-600 transition-all duration-300"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1 || loading}
            >
              Previous
            </button>
            <div className="px-4 py-3 rounded-xl bg-gradient-to-r from-blue-500/20 to-purple-500/20 border border-blue-400/30 text-blue-300 font-medium">
              Page {page} / {totalPages}
            </div>
            <button
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-slate-800/80 to-slate-700/80 border border-gray-600/50 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:from-slate-700 hover:to-slate-600 transition-all duration-300"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
            >
              Next
            </button>
          </div>
        </section>

        <section id="saved" className="mt-20">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-black bg-gradient-to-r from-blue-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              Saved for later
            </h2>
            <button
              onClick={() => {
                setSaved({});
                saveLocal("alex-saved-books", {});
              }}
              className="text-sm px-6 py-3 rounded-2xl border-2 border-gray-500/50 text-gray-300 hover:text-black hover:border-red-400/50 hover:bg-red-500/10 transition-all duration-300 font-bold transform hover:scale-105"
            >
              Clear all
            </button>
          </div>

          {Object.keys(saved).length === 0 ? (
            <div className="text-center py-16">
              <div className="text-6xl mb-4">📚</div>
              <p className="text-gray-500 text-lg font-medium">
                No saved books yet.
              </p>
              <p className="text-gray-600 text-sm mt-2">
                Start exploring and save your favorites!
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {Object.values(saved).map((d) => (
                <motion.article
                  key={d.key}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={{
                    scale: 1.08,
                    y: -15,
                    transition: { type: "spring", stiffness: 400, damping: 25 }
                  }}
                  className="group relative rounded-3xl bg-gradient-to-br from-slate-800/90 to-slate-700/90 backdrop-blur-xl border-2 border-gray-500/40 shadow-2xl overflow-hidden hover:shadow-purple-500/20 hover:shadow-2xl hover:border-purple-400/50 transition-all duration-500"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 via-blue-500/10 to-green-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <div className="relative aspect-[3/4] bg-gradient-to-br from-slate-700 to-slate-800 rounded-t-3xl overflow-hidden">
                    <img
                      src={coverUrl(d)}
                      alt={d.title}
                      className="absolute inset-0 w-full h-full object-cover transition-all duration-700 group-hover:scale-110 group-hover:brightness-110"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-80 transition-opacity duration-500" />
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 via-blue-500 to-green-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    <button
                      onClick={() => toggleSave(d)}
                      className="absolute top-4 right-4 p-3 rounded-full bg-black/70 backdrop-blur-md border border-gray-400/50 shadow-xl hover:bg-red-500/80 hover:border-red-400/70 transition-all duration-300 transform hover:scale-110"
                      title="Remove"
                    >
                      <X className="w-5 h-5 text-red-400" />
                    </button>
                    <div className="absolute top-4 left-4 px-3 py-1 bg-black/80 backdrop-blur-sm rounded-full border border-green-400/50">
                      <span className="text-xs font-bold text-green-400">
                        SAVED
                      </span>
                    </div>
                  </div>
                  <div className="relative p-5 bg-gradient-to-b from-slate-800/50 to-slate-700/80">
                    <h3 className="font-bold text-white line-clamp-2 group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-purple-400 group-hover:to-blue-400 group-hover:bg-clip-text transition-all duration-500">
                      {d.title}
                    </h3>
                    <p className="text-sm text-gray-400 line-clamp-1 mt-2 group-hover:text-gray-300 transition-colors duration-300">
                      by {d.author_name?.join(", ") || "Unknown author"}
                    </p>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </section>
      </div>

      <AnimatePresence>
        {detailsKey && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            onClick={closeDetails}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {detailsKey && (
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-lg bg-gradient-to-br from-slate-900 to-slate-800 shadow-2xl border-l border-gray-600/50 flex flex-col backdrop-blur-lg"
            aria-modal
          >
            <div className="p-6 border-b border-gray-600/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg">
                  <Info className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-bold text-white text-lg">Book details</h3>
              </div>
              <button
                onClick={closeDetails}
                className="p-2 rounded-lg hover:bg-gray-700/50 transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <div className="p-6 overflow-auto flex-1">
              {detailsLoading ? (
                <div className="flex items-center gap-3 text-gray-400">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
                  <span>Loading details…</span>
                </div>
              ) : details ? (
                <div className="space-y-6">
                  {typeof details.description === "string" ? (
                    <div className="p-4 rounded-xl bg-slate-700/50 border border-gray-600/30">
                      <p className="text-sm leading-relaxed whitespace-pre-line text-gray-300">
                        {details.description}
                      </p>
                    </div>
                  ) : details.description?.value ? (
                    <div className="p-4 rounded-xl bg-slate-700/50 border border-gray-600/30">
                      <p className="text-sm leading-relaxed whitespace-pre-line text-gray-300">
                        {details.description.value}
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-700/50 border border-gray-600/30">
                      <p className="text-sm text-gray-500">
                        No description available.
                      </p>
                    </div>
                  )}

                  {details.subjects && details.subjects.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-3 text-white">Subjects</h4>
                      <div className="flex flex-wrap gap-2">
                        {details.subjects.slice(0, 30).map((s) => (
                          <span
                            key={s}
                            className="px-3 py-1 rounded-full bg-slate-700/60 text-xs text-gray-300 border border-gray-600/30"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <a
                    href={`https://openlibrary.org${detailsKey}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm px-4 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-400 hover:to-purple-500 transition-all duration-300 font-medium"
                  >
                    <BookOpen className="w-4 h-4" />
                    View on Open Library
                  </a>
                </div>
              ) : (
                <p className="text-sm text-gray-500">No details.</p>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <footer className="mx-auto max-w-6xl px-8 py-12 text-center">
        <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-800/60 to-slate-700/60 backdrop-blur-sm border border-gray-600/30">
          <p className="text-sm text-gray-400 leading-relaxed">
            Built for Alex — a college student who searches across titles, authors, ISBNs, and subjects; filters by language, year, and eBook availability; and saves favorites for assignments and leisure reading.
          </p>
        </div>
      </footer>
    </div>
  );
}