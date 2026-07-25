import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #0d141c, #1c2836)",
          borderRadius: 96,
        }}
      >
        <div
          style={{
            fontSize: 280,
            lineHeight: 1,
          }}
        >
          ⚔
        </div>
      </div>
    ),
    { ...size }
  );
}
