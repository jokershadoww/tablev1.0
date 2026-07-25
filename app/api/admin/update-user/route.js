import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

async function requireAdmin(req) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace("Bearer ", "");
  if (!token) return null;
  const adminAuth = getAdminAuth();
  const adminDb = getAdminDb();
  const decoded = await adminAuth.verifyIdToken(token);
  const userDoc = await adminDb.collection("users").doc(decoded.uid).get();
  if (!userDoc.exists || userDoc.data().role !== "admin") return null;
  return decoded;
}

export async function POST(req) {
  try {
    const admin = await requireAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
    }

    const { uid, email, password, serverId, kingdomId, displayName, disabled } =
      await req.json();

    if (!uid) {
      return NextResponse.json(
        { error: "معرف المستخدم (uid) مطلوب" },
        { status: 400 }
      );
    }

    const adminAuth = getAdminAuth();
    const adminDb = getAdminDb();

    // 1) تحديث الحساب في Firebase Auth (إذا وُجدت بيانات)
    const authUpdates = {};
    if (email && email.trim()) authUpdates.email = email.trim();
    if (password && password.trim() && password.length >= 6) {
      authUpdates.password = password.trim();
    }
    if (typeof disabled === "boolean") {
      authUpdates.disabled = disabled;
    }
    if (displayName && displayName.trim()) {
      authUpdates.displayName = displayName.trim();
    }

    if (Object.keys(authUpdates).length > 0) {
      await adminAuth.updateUser(uid, authUpdates);
    }

    // 2) تحديث مستند المستخدم في Firestore (المجموعة users)
    const userRef = adminDb.collection("users").doc(uid);
    const userSnap = await userRef.get();
    if (userSnap.exists) {
      const currentRole = userSnap.data().role;
      const dbUpdates = {};
      if (email && email.trim()) dbUpdates.email = email.trim();

      if (currentRole === "kingdom") {
        if (serverId) dbUpdates.serverId = serverId;
        if (kingdomId) dbUpdates.kingdomId = kingdomId;
      }
      if (currentRole === "supervisor") {
        if (serverId) dbUpdates.serverId = serverId;
        if (displayName && displayName.trim()) {
          dbUpdates.displayName = displayName.trim();
        }
      }

      if (typeof disabled === "boolean") {
        dbUpdates.disabled = disabled;
      }
      dbUpdates.updatedAt = new Date().toISOString();

      if (Object.keys(dbUpdates).length > 0) {
        await userRef.update(dbUpdates);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("update-user error:", err);
    return NextResponse.json(
      { error: err.message || "حدث خطأ غير متوقع" },
      { status: 500 }
    );
  }
}
