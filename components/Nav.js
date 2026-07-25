"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";

export default function Nav() {
  const { user, profile, loading, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const mobileMenuRef = useRef(null);
  const topMenuRef = useRef(null);

  useEffect(() => {
    function onDocClick(e) {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setMobileMenuOpen(false);
      }
      if (topMenuRef.current && !topMenuRef.current.contains(e.target)) {
        setTopMenuOpen(false);
      }
    }
    if (mobileMenuOpen || topMenuOpen) {
      document.addEventListener("mousedown", onDocClick);
      return () => document.removeEventListener("mousedown", onDocClick);
    }
  }, [mobileMenuOpen, topMenuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-[#0d141c]/95 backdrop-blur supports-[backdrop-filter]:bg-[#0d141c]/80">
      <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-3 sm:px-4 py-3">
        <div className="flex items-center justify-between w-full sm:w-auto gap-2">
          <Link href="/" className="flex items-center gap-2 min-h-[44px]">
            <span className="text-lg sm:text-xl font-display font-bold text-gold leading-tight">
              ⚔ جدول ترتيب الممالك
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:hidden">
            <div ref={topMenuRef} className="relative">
              <button
                onClick={() => setTopMenuOpen((o) => !o)}
                aria-label="القائمة"
                className="btn-outline !px-2 !py-2 flex items-center justify-center min-h-[44px] min-w-[44px]"
                title="تسجيل الدخول / تواصل مع المشرف"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-gold"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
                </svg>
              </button>

              {topMenuOpen && (
                <div className="absolute top-[calc(100%+8px)] left-0 w-60 rounded-xl border border-slate-700/60 bg-[#0d141c] shadow-[0_10px_40px_rgba(0,0,0,0.55)] overflow-hidden z-[70]">
                  <div className="px-3 py-2 border-b border-slate-800 bg-gold/5">
                    <p className="text-[11px] text-gold/80 font-bold">⚙️ القائمة العامة</p>
                  </div>

                  <Link
                    href="/login"
                    onClick={() => setTopMenuOpen(false)}
                    className="w-full text-right px-4 py-3 flex items-center gap-3 text-sm text-slate-200 hover:bg-gold/10 hover:text-gold border-b border-slate-800/60 transition min-h-[48px]"
                  >
                    <span className="text-xl text-gold/90">🔐</span>
                    <div className="flex-1 text-right">
                      <p className="font-bold leading-tight">تسجيل الدخول</p>
                      <p className="text-[10px] text-slate-500">للجميع (الأدمن / المشرف / المملكة)</p>
                    </div>
                  </Link>

                  <button
                    onClick={() => setTopMenuOpen(false)}
                    className="w-full text-right px-4 py-3 flex items-center gap-3 text-sm text-slate-200 hover:bg-gold/10 hover:text-gold transition min-h-[48px]"
                  >
                    <span className="text-xl text-gold/90">💬</span>
                    <div className="flex-1 text-right">
                      <p className="font-bold leading-tight">تواصل مع المشرف</p>
                      <p className="text-[10px] text-slate-500">للاستفسارات و الدعم الفوري</p>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <div ref={mobileMenuRef} className="relative">
              <button
                onClick={() => setMobileMenuOpen((o) => !o)}
                aria-label="القائمة"
                className="btn-outline !px-2 !py-2 flex items-center justify-center min-h-[44px] min-w-[44px]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-gold"
                >
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>

              {mobileMenuOpen && (
                <div className="absolute top-[calc(100%+8px)] left-0 w-56 rounded-xl border border-slate-700/60 bg-[#0d141c] shadow-[0_10px_40px_rgba(0,0,0,0.55)] overflow-hidden z-[60]">
                  <div className="px-3 py-2 border-b border-slate-800">
                    <p className="text-[11px] text-slate-500 font-bold">لوحات التحكم</p>
                  </div>

                  {!loading && user && profile?.role === "admin" && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full text-right px-4 py-3 flex items-center gap-2 text-sm text-slate-300 hover:bg-gold/10 hover:text-gold border-b border-slate-800/60 transition min-h-[48px]"
                    >
                      <span className="text-gold">⚙️</span>
                      <span className="flex-1 font-bold">لوحة الأدمن</span>
                    </Link>
                  )}

                  {!loading && user && profile?.role === "supervisor" && (
                    <Link
                      href="/supervisor"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full text-right px-4 py-3 flex items-center gap-2 text-sm text-slate-300 hover:bg-gold/10 hover:text-gold border-b border-slate-800/60 transition min-h-[48px]"
                    >
                      <span className="text-gold">🛡️</span>
                      <span className="flex-1 font-bold">لوحة المشرف</span>
                    </Link>
                  )}

                  {!loading && user && profile?.role === "kingdom" && (
                    <Link
                      href="/kingdom"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full text-right px-4 py-3 flex items-center gap-2 text-sm text-slate-300 hover:bg-gold/10 hover:text-gold border-b border-slate-800/60 transition min-h-[48px]"
                    >
                      <span className="text-gold">👑</span>
                      <span className="flex-1 font-bold">لوحة المملكة</span>
                    </Link>
                  )}

                  {!loading && user && (
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        signOut();
                      }}
                      className="w-full text-right px-4 py-3 flex items-center gap-2 text-sm text-red-300 hover:bg-red-500/10 hover:text-red-200 transition min-h-[48px]"
                    >
                      <span>🚪</span>
                      <span className="flex-1 font-bold">خروج</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <nav className="hidden sm:flex items-center flex-wrap gap-2 w-full sm:w-auto justify-start sm:justify-end">
          {!loading && user && profile?.role === "admin" && (
            <Link href="/admin" className="btn-outline !px-3 !py-2 !text-sm flex-1 sm:flex-none justify-center">
              لوحة الأدمن
            </Link>
          )}

          {!loading && user && profile?.role === "supervisor" && (
            <Link href="/supervisor" className="btn-outline !px-3 !py-2 !text-sm flex-1 sm:flex-none justify-center">
              🛡️ لوحة المشرف
            </Link>
          )}

          {!loading && user && profile?.role === "kingdom" && (
            <Link href="/kingdom" className="btn-outline !px-3 !py-2 !text-sm flex-1 sm:flex-none justify-center">
              لوحة المملكة
            </Link>
          )}

          <div ref={topMenuRef} className="relative">
            <button
              onClick={() => setTopMenuOpen((o) => !o)}
              aria-label="القائمة العامة"
              className="btn-outline !px-2.5 !py-2 flex items-center justify-center min-h-[44px] min-w-[44px] gap-2 !text-sm"
              title="القائمة العامة"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-gold"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
              </svg>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`text-gold transition-transform ${topMenuOpen ? "rotate-180" : ""}`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {topMenuOpen && (
              <div className="absolute top-[calc(100%+8px)] left-0 w-64 rounded-xl border border-slate-700/60 bg-[#0d141c] shadow-[0_14px_50px_rgba(0,0,0,0.65)] overflow-hidden z-[70]">
                <div className="px-4 py-2.5 border-b border-slate-800 bg-gradient-to-l from-gold/15 to-transparent">
                  <p className="text-[11px] text-gold/80 font-black tracking-wider">⚙️ القائمة العامة</p>
                </div>

                <Link
                  href="/login"
                  onClick={() => setTopMenuOpen(false)}
                  className="w-full text-right px-4 py-3.5 flex items-center gap-3 text-sm text-slate-200 hover:bg-gold/10 hover:text-gold border-b border-slate-800/60 transition min-h-[48px]"
                >
                  <span className="text-2xl leading-none text-gold/90">🔐</span>
                  <div className="flex-1 text-right">
                    <p className="font-bold leading-tight">تسجيل الدخول</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">واحد للجميع — الأدمن / المشرف / المملكة</p>
                  </div>
                </Link>

                <button
                  onClick={() => setTopMenuOpen(false)}
                  className="w-full text-right px-4 py-3.5 flex items-center gap-3 text-sm text-slate-200 hover:bg-gold/10 hover:text-gold transition min-h-[48px]"
                >
                  <span className="text-2xl leading-none text-gold/90">💬</span>
                  <div className="flex-1 text-right">
                    <p className="font-bold leading-tight">تواصل مع المشرف</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">للاستفسارات و الدعم الفوري</p>
                  </div>
                </button>
              </div>
            )}
          </div>

          {!loading && user && (
            <button onClick={signOut} className="btn-danger !px-3 !py-2 !text-sm flex-1 sm:flex-none justify-center min-h-[44px]">
              خروج
            </button>
          )}
        </nav>

        <nav className="flex sm:hidden items-center flex-wrap gap-2 w-full justify-start">
          {!loading && user && profile?.role === "admin" && (
            <Link href="/admin" className="btn-outline !px-3 !py-2 !text-sm flex-1 justify-center min-h-[48px]">
              لوحة الأدمن
            </Link>
          )}

          {!loading && user && profile?.role === "supervisor" && (
            <Link href="/supervisor" className="btn-outline !px-3 !py-2 !text-sm flex-1 justify-center min-h-[48px]">
              🛡️ لوحة المشرف
            </Link>
          )}

          {!loading && user && profile?.role === "kingdom" && (
            <Link href="/kingdom" className="btn-outline !px-3 !py-2 !text-sm flex-1 justify-center min-h-[48px]">
              لوحة المملكة
            </Link>
          )}

          {!loading && user && (
            <button onClick={signOut} className="btn-danger !px-3 !py-2 !text-sm flex-1 justify-center min-h-[48px]">
              خروج
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
