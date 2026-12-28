/**
 * แก้ข้อความ รูป และจังหวะทั้งหมดที่นี่
 * ข้อความในวงเล็บเหลี่ยมเป็น placeholder ไม่ใช่ข้อความส่วนตัวที่แต่งให้
 * เว้นข้อความเป็น "" หรือ paragraphs: [] ได้ เว็บจะเว้นพื้นที่จดหมายไว้ให้
 */
export const surprise = {
  year: "2027",
  siteTitle: "New Year Surprise · 2027",
  intro: {
    eyebrow: "A LITTLE SURPRISE",
    title: "เซอร์ไพรส์ปีใหม่",
    subtitle: "มีบางอย่างรอให้คุณเปิดดู",
    personalNote: "", // เพิ่มข้อความหน้าแรกของคุณได้ที่นี่
    button: "เปิดเซอร์ไพรส์",
  },
  celebration: {
    title: "Happy New Year",
    subtitle: "เริ่มต้นปีใหม่ ด้วยภาพหนึ่งภาพ",
    button: "เปิดภาพที่ซ่อนอยู่",
  },
  puzzle: {
    title: "มีรูปซ่อนอยู่ในนี้",
    subtitle: "ค่อย ๆ ต่อภาพให้ครบทั้ง 12 ชิ้น",
    instruction: "ลากชิ้นภาพไปวาง หรือแตะเลือกแล้วแตะช่อง",
    completed: "ภาพสมบูรณ์แล้ว",
  },
  photo: {
    // เปลี่ยนรูปตอนเผยโพลารอยด์ได้อิสระ ไม่มีผลกับรูปในจิ๊กซอ
    src: "/new-year-assets/couple-photo.webp",
    alt: "รูปคู่ต้นฉบับจากชุด Asset",
    caption: "", // ข้อความใต้รูป เว้นว่างได้
    button: "เปิดจดหมาย",
  },
  letter: {
    title: "จดหมายปีใหม่",
    recipient: "", // ตัวอย่าง: ถึง [ชื่อ]
    paragraphs: [
      "[ใส่ข้อความส่วนตัวของคุณที่นี่]",
      "[เพิ่มคำอวยพรหรือเรื่องราวที่อยากบอก]",
    ],
    signature: "", // ตัวอย่าง: จาก [ชื่อ]
  },
  // รูปเพิ่มเติมสำหรับหน้าจดหมาย ใส่ไฟล์ใน public/photos/ แล้วเพิ่มรายการ
  // { src: "/photos/memory-01.webp", alt: "คำอธิบายรูป", caption: "" }
  extraPhotos: [] as { src: string; alt: string; caption: string }[],
  timing: {
    countdownStepMs: 1000,
    celebrationButtonMs: 2600,
    puzzleCompleteMs: 1400,
    photoToLetterMs: 4200, // เปลี่ยนซีนอัตโนมัติแบบตัวอย่าง (0 = รอกดปุ่ม)
    letterStartMs: 700,
    typingGraphemeMs: 45,
  },
} as const;
