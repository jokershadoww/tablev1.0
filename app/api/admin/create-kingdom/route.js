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

    const { email, password, serverId, kingdomId, kingdomNumber, kingdomName } =
      await req.json();

    if (!email || !password || !serverId || !kingdomNumber) {
      return NextResponse.json(
        { error: "بيانات ناقصة" },
        { status: 400 }
      );
    }

    const adminAuth = getAdminAuth();
    const adminDb = getAdminDb();

    // إنشاء المستخدم في Firebase Auth
    const userRecord = await adminAuth.createUser({
      email,
      password,
      displayName: kingdomName || `مملكة ${kingdomNumber}`,
    });

    // إنشاء / ربط مستند المملكة
    let finalKingdomId = kingdomId;
    if (!finalKingdomId) {
      const kRef = await adminDb.collection("kingdoms").add({
        serverId,
        number: kingdomNumber,
        name: kingdomName || "",
        createdAt: new Date().toISOString(),
      });
      finalKingdomId = kRef.id;
    }

    // إنشاء مستند دور المستخدم
    await adminDb.collection("users").doc(userRecord.uid).set({
      role: "kingdom",
      email,
      serverId,
      kingdomId: finalKingdomId,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      uid: userRecord.uid,
      kingdomId: finalKingdomId,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: err.message || "حدث خطأ غير متوقع" },
      { status: 500 }
    );
  }
}
