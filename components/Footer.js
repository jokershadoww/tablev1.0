"use client";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-slate-800/80 bg-[#0d141c]/95 mt-8 sm:mt-12">
      <div className="mx-auto max-w-6xl px-3 sm:px-4 py-6 sm:py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-right">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-display font-bold text-gold/90">
            ⚔ جدول ترتيب الممالك
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 leading-relaxed">
جدول الاقليم           </p>
        </div>
        <div className="flex flex-col gap-1 items-center sm:items-start">
          <p className="text-[11px] sm:text-xs text-slate-500">
            جميع الحقوق محفوظة © {year}
          </p>
          <p className="text-sm sm:text-base font-black text-gold tracking-wide">
            <span className="text-slate-400 text-[11px] sm:text-xs font-normal">لصالح</span>{" "}
            <span className="bg-gradient-to-r from-gold via-gold2 to-gold bg-clip-text text-transparent drop-shadow-[0_0_8px_rgba(234,179,8,0.35)]">
              omar326
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
