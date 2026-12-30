/** ข้อความและรูปแก้ที่นี่ ช่องว่างจะไม่แสดง placeholder บนหน้าเว็บ */
export const surprise = {
  siteTitle: "New Year Surprise · 2027",
  newYearTitle: "Happy New Year",
  year: "2027",
  anniversaryTitle: "สุขสันต์วันครบรอบ 2 ปี 2 เดือนนะอ้วนน",
  intro: { title: "To CakeCake", personalNote: "", button: "เปิดเซอร์ไพรส์" },
  celebration: { button: "เปิดภาพที่ซ่อนอยู่", writing: { titleMs: 1600, yearDelayMs: 1000, yearMs: 700, anniversaryDelayMs: 1700, anniversaryMs: 1400 } },
  puzzle: { title: "ลองประกอบดูสิ", instruction: "ลากชิ้นภาพเข้าช่อง หรือเลือกชิ้นภาพแล้วแตะช่องที่ตรงกัน", completed: "ภาพสมบูรณ์แล้ว" },
  collage: { showMonths: false, button: "เปิดจดหมาย" },
  photo: { src: "/reference-assets/couple-photo.webp", alt: "รูปคู่ต้นฉบับจากชุด Asset", caption: "" },
  // ข้อความตัวอย่างสำหรับทดสอบเสียงพิมพ์ เปลี่ยนเป็นข้อความจริงได้ใน paragraphs ด้านล่าง
  letter: { title: "จดหมายปีใหม่", recipient: "", paragraphs: [
    "เค้กเค้ก ขอบคุณที่อยู่ข้างกันในทุกวันนะ",
    "ปีใหม่นี้ขอให้เรามีรอยยิ้มและความทรงจำดี ๆ เพิ่มขึ้นด้วยกันอีกเยอะ ๆ เลย ♡",
  ] as string[], signature: "", voiceSrc: null as string | null, voiceStartOffsetMs: 0 },
  // ข้อความหนึ่งย่อหน้าต่อหนึ่งรายการใน letter.paragraphs; รูปอื่นใส่ใน public/photos/
  extraPhotos: [] as { src: string; alt: string; caption: string }[],
  timing: {
    celebrationButtonMs: 3000, anniversaryMs: 2200,
    photoToLetterMs: 3200,
    photoTransitionMs: 1100, letterStartMs: 1100, typingGraphemeMs: 45,
  },
};
