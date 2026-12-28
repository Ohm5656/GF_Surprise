/** ข้อความและรูปแก้ที่นี่ ช่องว่างจะไม่แสดง placeholder บนหน้าเว็บ */
export const surprise = {
  siteTitle: "New Year Surprise · 2027",
  newYearTitle: "Happy New Year",
  year: "2027",
  anniversaryTitle: "Happy ครบรอบ 2.2 Year",
  intro: { title: "เซอร์ไพรส์ปีใหม่", personalNote: "", button: "เปิดเซอร์ไพรส์" },
  celebration: { button: "เปิดภาพที่ซ่อนอยู่" },
  puzzle: { title: "มีรูปซ่อนอยู่ในนี้", instruction: "แตะเลือก 2 ชิ้นเพื่อสลับ หรือลากชิ้นภาพเข้าหากัน", completed: "ภาพสมบูรณ์แล้ว" },
  photo: { src: "/reference-assets/couple-photo.webp", alt: "รูปคู่ต้นฉบับจากชุด Asset", caption: "" },
  letter: { title: "จดหมายปีใหม่", recipient: "", paragraphs: [] as string[], signature: "" },
  // ข้อความหนึ่งย่อหน้าต่อหนึ่งรายการใน letter.paragraphs; รูปอื่นใส่ใน public/photos/
  extraPhotos: [] as { src: string; alt: string; caption: string }[],
  timing: {
    countdownStepMs: 1000, celebrationButtonMs: 3500, anniversaryMs: 2200,
    puzzleCompleteMs: 1200, photoToLetterMs: 3200,
    photoTransitionMs: 1100, letterStartMs: 1100, typingGraphemeMs: 45,
  },
};
