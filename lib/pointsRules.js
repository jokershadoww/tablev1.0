// قواعد النقاط الافتراضية، مطابقة للجدول المرفق (Joseph Rostats)
// كل قاعدة: id ثابت، label نص عربي، points القيمة، color لون الخلية في الجدول
export const DEFAULT_RULES = [
  { id: "win_siege", label: "فوز + تفقيل", points: 3, color: "#4caf50" },
  { id: "win_points", label: "فوز + نقاط", points: 2, color: "#ff9800" },
  { id: "win_no_opponent", label: "فوز دون مشاركة الخصم (قمة)", points: 2, color: "#22d3ee" },
  { id: "win_outside", label: "فوز على مملكة خارج الإقليم", points: 1, color: "#f06292" },
  { id: "loss_points", label: "خسارة + نقاط", points: 1, color: "#9e9e9e" },
  { id: "loss_siege", label: "خسارة + تفقيل", points: 0, color: "#4a7fd6" },
  { id: "loss_no_play", label: "خسارة دون لعب", points: 0, color: "#f6e04a" },
  { id: "loss_outside", label: "خسارة من مملكة خارج الإقليم", points: -1, color: "#ffffff" },
];

// لون النص المناسب فوق خلفية معينة (تباين بسيط)
export function textColorFor(bgHex) {
  if (!bgHex) return "#111827";
  const hex = bgHex.replace("#", "");
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 150 ? "#111827" : "#ffffff";
}
