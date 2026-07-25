"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, "users", cred.user.uid));
      const role = snap.exists() ? snap.data().role : null;
      if (role === "admin") router.push("/admin");
      else if (role === "supervisor") router.push("/supervisor");
      else if (role === "kingdom") router.push("/kingdom");
      else router.push("/");
    } catch (err) {
      setError("بيانات الدخول غير صحيحة، حاول مرة أخرى");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm">
      <div className="card p-6">
        <h1 className="mb-4 font-display text-xl font-bold text-gold">
          تسجيل الدخول
        </h1>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-sm text-slate-400">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              required
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-slate-400">
              كلمة المرور
            </label>
            <input
              type="password"
              required
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button disabled={busy} className="btn-gold w-full" type="submit">
            {busy ? "جاري الدخول..." : "دخول"}
          </button>
        </form>
        <p className="mt-4 text-xs text-slate-500">
          حسابات المماليك يتم إنشاؤها من قبل الأدمن فقط. تواصل مع إدارة السيرفر
          للحصول على بيانات الدخول.
        </p>
      </div>
    </div>
  );
}
