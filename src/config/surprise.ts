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
  // ข้อความจดหมาย แยกวลีสำหรับจังหวะพัก แต่แสดงรวมเป็นย่อหน้าเดียว
  letter: { title: "จดหมายปีใหม่", recipient: "", paragraphs: [
    "หวัดดีเค้กเค้กก ขอบคุณที่อยู่ด้วยกันมาจนถึงวันนี้นะ โอห์มรักเค้กเค้กมาก ๆ เลย",
    "ขอบคุณที่รับฟังโอห์มเสมอ แม้ในวันที่เราทะเลาะกัน ขอบคุณที่คอยอยู่ข้าง ๆ และให้กำลังใจในวันที่โอห์มเหนื่อย",
    "โอห์มดีใจมากที่มีเค้กเค้กเป็นแฟน อยากให้เราอยู่ด้วยกันแบบนี้ และผ่านทุก ๆ ปีไปด้วยกันนะ",
    "โอห์มสัญญาว่าจะเป็นแฟนที่ดีของเค้กเค้กตลอดไปนะ ถ้าวันไหนเค้กเค้กเหนื่อย โอห์มก็จะอยู่ตรงนี้ คอยปลอบและให้กำลังใจเหมือนที่เค้กเค้กทำให้โอห์มเสมอมา",
    "เค้กเค้กเก่งที่สุดเลยย โอห์มรักเค้กเค้กนะ ❤️",
  ] as string[], signature: "", voiceSrc: null as string | null, voiceStartOffsetMs: 0 },
  // ข้อความหนึ่งวลีต่อหนึ่งรายการใน letter.paragraphs; รูปอื่นใส่ใน public/photos/
  extraPhotos: [] as { src: string; alt: string; caption: string }[],
  timing: {
    celebrationButtonMs: 3000, anniversaryMs: 2200,
    photoToLetterMs: 3200,
    photoTransitionMs: 1100, letterStartMs: 1100, typingGraphemeMs: 58,
  },
};
