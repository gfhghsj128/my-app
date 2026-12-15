"use client";
// 맨 위의 "use client"는 이 화면이 브라우저에서 움직인다는 표시입니다.
// 버튼을 누르면 목록이 바뀌는 것처럼, 화면이 반응하려면 필요합니다.

import Image from "next/image";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { siteTitle } from "@/data/site";

// 목록에 보이는 카드 한 장의 모양
type Entry = {
  id: string; // 카드마다 다른 번호
  date: string; // 날짜 (연-월-일)
  label: string; // 날짜 옆 작은 표시 (출처 또는 분류)
  title: string; // 굵은 글씨로 보이는 내용
  memo: string; // 아래 흐린 글씨 (없으면 비워 둠)
  poster?: string; // 영화 글이면 찾아온 포스터 주소 (없으면 비어 있음)
  photo?: string; // 글과 함께 고른 사진 (없으면 비어 있음)
};

// 오늘 날짜를 "2026-12-08" 모양으로 돌려줍니다.
function today() {
  return new Date().toLocaleDateString("sv-SE");
}

// 새 카드의 번호: 지금 시각(밀리초)을 글자로 씁니다.
function newId() {
  return String(Date.now());
}

// ───── 저장 기능 ─────
// 글 목록을 이 브라우저 안의 저장 공간(localStorage)에 넣어 둡니다.
// 새로 고침하거나 창을 닫았다 열어도 남아 있습니다.
// 다만 이 컴퓨터, 이 브라우저에만 저장됩니다. 다른 기기에서는 보이지 않습니다.
const STORAGE_KEY = "today-quotes";
const listeners = new Set<() => void>();

// 저장된 내용이 바뀌면 화면에 알려 주는 연결
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 바꿔도 알림
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

// 저장된 글자 그대로 읽어 오기 (없으면 null)
function readSaved() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

// 목록을 저장하고, 화면에 "바뀌었다"고 알리기
// 저장에 성공하면 true, 실패하면 false를 돌려줍니다.
function saveEntries(list: Entry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // 저장 공간이 꽉 찼거나, 쓸 수 없는 브라우저(예: 일부 비공개 창)일 때
    return false;
  }
  listeners.forEach((onChange) => onChange());
  return true;
}

// 저장된 글자를 목록으로 바꾸기. 저장된 것이 없으면 빈 목록입니다.
// 예전에 예시 기록이 함께 저장됐다면(번호가 "example-"로 시작) 빼고 보여 줍니다.
function parseEntries(saved: string | null): Entry[] {
  if (!saved) return [];
  try {
    const list = JSON.parse(saved);
    if (!Array.isArray(list)) return [];
    return list.filter(
      (entry: Entry) => !String(entry.id).startsWith("example-"),
    );
  } catch {
    return [];
  }
}

// ───── 날짜별 배경 사진 저장 ─────
// 날짜마다 고른 배경 사진을 이 브라우저 안에 저장합니다.
// 저장 모양: { "2026-12-08": 사진, "2026-12-09": 사진, ... }
const BACKGROUNDS_KEY = "today-backgrounds";

function readBackgrounds() {
  try {
    return localStorage.getItem(BACKGROUNDS_KEY);
  } catch {
    return null;
  }
}

// 저장된 글자를 { 날짜: 사진 } 모양으로 바꿉니다.
function parseBackgrounds(saved: string | null): Record<string, string> {
  if (!saved) return {};
  try {
    const map = JSON.parse(saved);
    return map && typeof map === "object" ? map : {};
  } catch {
    return {};
  }
}

// 그 날짜의 사진을 저장하거나, null이면 지워서 기본 배경으로 돌립니다.
// 저장에 성공하면 true, 실패하면 false를 돌려줍니다.
function saveBackgroundFor(day: string, picture: string | null) {
  const map = parseBackgrounds(readBackgrounds());
  if (picture) map[day] = picture;
  else delete map[day];
  try {
    if (Object.keys(map).length > 0) {
      localStorage.setItem(BACKGROUNDS_KEY, JSON.stringify(map));
    } else {
      localStorage.removeItem(BACKGROUNDS_KEY);
    }
  } catch {
    return false; // 저장 공간이 꽉 찼거나 쓸 수 없을 때
  }
  listeners.forEach((onChange) => onChange());
  return true;
}

// ───── 기본 배경 색 ─────
// 배경 사진을 정하지 않은 날에 보이는 바탕색입니다. 모든 날짜에 함께 쓰입니다.
const DEFAULT_COLOR_KEY = "today-default-color";

// 고를 수 있는 색들 (이름, 색 값)
const defaultColors = [
  { name: "흰색", value: "#ffffff" },
  { name: "연노랑", value: "#fef9c3" },
  { name: "연분홍", value: "#fce7f3" },
  { name: "하늘색", value: "#e0f2fe" },
  { name: "연두", value: "#ecfccb" },
  { name: "연보라", value: "#ede9fe" },
];

// 저장된 색 읽기. 없거나 목록에 없는 값이면 흰색입니다.
function readDefaultColor() {
  try {
    const saved = localStorage.getItem(DEFAULT_COLOR_KEY);
    if (saved && defaultColors.some((color) => color.value === saved)) {
      return saved;
    }
  } catch {
    // 저장 공간을 쓸 수 없으면 흰색
  }
  return defaultColors[0].value;
}

function saveDefaultColor(value: string) {
  try {
    localStorage.setItem(DEFAULT_COLOR_KEY, value);
  } catch {
    // 저장 공간을 쓸 수 없는 브라우저에서는 저장되지 않습니다.
  }
  listeners.forEach((onChange) => onChange());
}

// 고른 사진을 알맞은 크기로 줄여서, 저장할 수 있는 글자 형태로 바꿉니다.
// (브라우저 저장 공간이 작아서, 큰 사진은 그대로 넣을 수 없습니다.)
// MAX: 가로·세로 중 긴 쪽을 몇 픽셀까지 줄일지 (고화질: 배경은 2560, 글 사진은 1280)
// JPEG 화질 0.92: 1에 가까울수록 선명하고, 대신 저장 공간을 더 씁니다.
async function shrinkPicture(file: File, MAX = 2560) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.92);
}

// 움짤(GIF)은 줄이면 움직임이 사라져서, 줄이지 않고 그대로 저장합니다.
// 대신 브라우저 저장 공간(약 5MB)이 작아서 2MB까지만 받습니다.
const GIF_MAX_BYTES = 2 * 1024 * 1024;

// 파일을 그대로 저장할 수 있는 글자 형태(data URL)로 바꿉니다.
function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// ───── 배경 밝기 재기 (제목 글자색을 정하려고) ─────
// 밝기는 0(아주 어두움)~255(아주 밝음)입니다. 이 값보다 어두우면 제목을 흰색으로 씁니다.
const DARK_LIMIT = 140;

// 색 값("#fef9c3")의 밝기. 사람 눈은 초록을 더 밝게 느껴서 색마다 무게를 다르게 줍니다.
function colorBrightness(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

// 사진의 위쪽(제목이 놓이는 부분) 평균 밝기를 잽니다.
// 사진을 아주 작게(32×32) 그려 놓고 픽셀 색을 평균 냅니다.
function measureTopBrightness(src: string) {
  return new Promise<number>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const size = 32;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("canvas"));
      ctx.drawImage(img, 0, 0, size, size);
      // 위쪽 3분의 1만 봅니다.
      const { data } = ctx.getImageData(0, 0, size, Math.round(size / 3));
      let total = 0;
      for (let i = 0; i < data.length; i += 4) {
        total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      resolve(total / (data.length / 4));
    };
    img.onerror = reject;
    img.src = src;
  });
}

// 화면이 브라우저에서 그려지는 중인지 알려 줍니다 (오늘 날짜, 달력에 필요).
const subscribeNothing = () => () => {};
function useIsBrowser() {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

export default function Home() {
  // 저장된 글 목록을 읽어 옵니다. 저장된 내용이 바뀌면 화면도 다시 그려집니다.
  const saved = useSyncExternalStore(subscribe, readSaved, () => null);
  const entries = useMemo(() => parseEntries(saved), [saved]);

  // 달력에서 누른 날짜 (null이면 아무 날도 안 누름 → 오늘)
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const isBrowser = useIsBrowser();
  // 지금 배경을 보여 줄 날짜: 달력에서 누른 날, 없으면 오늘
  const shownDay = selectedDay ?? (isBrowser ? today() : null);

  // 날짜별 배경 사진을 읽어 옵니다.
  const savedBackgrounds = useSyncExternalStore(
    subscribe,
    readBackgrounds,
    () => null,
  );
  const backgrounds = useMemo(
    () => parseBackgrounds(savedBackgrounds),
    [savedBackgrounds],
  );
  // 그 날짜의 배경 사진 (없으면 null → 기본 하늘 사진)
  const background = shownDay ? (backgrounds[shownDay] ?? null) : null;
  const [backgroundMessage, setBackgroundMessage] = useState("");
  // 바로 전 배경을 기억해 둡니다. [이전 배경으로]를 누르면 되돌립니다.
  // { 날짜, 그 전 사진(null이면 기본 배경) }. 새로 고침하면 잊어버립니다.
  const [previousBackground, setPreviousBackground] = useState<{
    day: string;
    picture: string | null;
  } | null>(null);
  // 지금 보는 날짜에 되돌릴 배경이 있는지
  const canUndoBackground =
    previousBackground !== null && previousBackground.day === shownDay;
  const [isColorOpen, setIsColorOpen] = useState(false); // 기본 배경 색 칸이 펼쳐져 있는지
  // 기본 배경 색 (화면을 그리기 전에는 흰색)
  const defaultColor = useSyncExternalStore(
    subscribe,
    readDefaultColor,
    () => defaultColors[0].value,
  );

  // 기본 배경 색을 페이지 바탕에 적용합니다. 사진이 있는 날은 사진이 위에 덮입니다.
  useEffect(() => {
    document.body.style.backgroundColor = defaultColor;
  }, [defaultColor]);

  // 배경 사진이 바뀌면 페이지 바탕에 바로 적용합니다.
  useEffect(() => {
    document.body.style.backgroundImage = background
      ? `url("${background}")`
      : ""; // 빈 값이면 기본 배경 색이 보입니다.
  }, [background]);

  // 배경 사진의 밝기를 재서 기억해 둡니다. { 사진, 어두운지 }
  const [measured, setMeasured] = useState<{ src: string; dark: boolean } | null>(
    null,
  );
  useEffect(() => {
    if (!background) return;
    let cancelled = false; // 재는 사이 사진이 바뀌면 옛 결과는 버립니다.
    measureTopBrightness(background)
      .then((brightness) => {
        if (!cancelled) {
          setMeasured({ src: background, dark: brightness < DARK_LIMIT });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [background]);

  // 제목을 흰 글자로 쓸지: 사진이 있으면 잰 밝기로, 없으면 기본 배경 색의 밝기로 정합니다.
  const isDarkBackground = background
    ? measured?.src === background && measured.dark
    : colorBrightness(defaultColor) < DARK_LIMIT;

  // 달력에서 날짜를 누르거나 풀었을 때
  function handleSelectDay(day: string | null) {
    setSelectedDay(day);
    setBackgroundMessage("");
  }

  // 사진 파일을 골랐을 때: 지금 보고 있는 날짜의 배경으로 저장합니다.
  async function handlePickBackground(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = ""; // 같은 사진을 다시 골라도 반응하게 비워 둡니다.
    if (!file || !shownDay) return;

    const isGif = file.type === "image/gif";
    if (isGif && file.size > GIF_MAX_BYTES) {
      const sizeMb = (file.size / 1024 / 1024).toFixed(1);
      setBackgroundMessage(
        `움짤이 너무 커요(${sizeMb}MB). 2MB보다 작은 움짤을 골라 주세요.`,
      );
      return;
    }

    setBackgroundMessage("사진을 바꾸는 중…");
    try {
      // 움짤은 그대로(움직이게), 보통 사진은 작게 줄여서 저장합니다.
      const picture = isGif
        ? await readAsDataUrl(file)
        : await shrinkPicture(file);
      if (saveBackgroundFor(shownDay, picture)) {
        // 바꾸기 전 배경을 기억해 둡니다 (이전 배경으로 되돌릴 수 있게).
        setPreviousBackground({ day: shownDay, picture: background });
        setBackgroundMessage("배경을 바꿨습니다.");
      } else {
        setBackgroundMessage(
          "저장 공간이 부족합니다. 다른 날 배경을 몇 개 지워 보세요.",
        );
      }
    } catch {
      setBackgroundMessage("이 파일은 열 수 없습니다. 사진 파일을 골라 주세요.");
    }
  }

  const [date, setDate] = useState("");
  const [text, setText] = useState("");
  const [isWriteOpen, setIsWriteOpen] = useState(true); // 끄적이기 칸이 펼쳐져 있는지
  const [isListOpen, setIsListOpen] = useState(true); // 최근 기록이 펼쳐져 있는지
  // 배경만 보기: 켜면 화면의 상자들을 모두 숨기고 배경만 보여 줍니다.
  const [isBackgroundOnly, setIsBackgroundOnly] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [photo, setPhoto] = useState<string | null>(null); // 글과 함께 고른 사진

  // 수정 중인 카드의 번호(없으면 null)와, 수정 칸에 적힌 값들
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editText, setEditText] = useState("");
  const [editSource, setEditSource] = useState("");

  // [목록에 추가] 버튼을 눌렀을 때 하는 일
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // 페이지가 새로 고쳐지지 않게 막습니다.

    const newEntry: Entry = {
      id: newId(),
      date: date || today(), // 날짜를 비워 두면 오늘 날짜를 씁니다.
      label: "출처 없음", // 끄적이기에는 출처 칸이 없습니다. (수정에서 적을 수 있습니다)
      title: text.trim(),
      memo: "",
      ...(photo ? { photo } : {}), // 사진을 골랐을 때만 넣습니다.
    };

    // 새 카드를 맨 위에 넣고 저장합니다.
    if (!saveEntries([newEntry, ...entries])) {
      // 저장에 실패하면 적은 내용을 지우지 않고 그대로 둡니다.
      setFormMessage(
        "저장 공간이 부족해 추가하지 못했습니다. 사진을 빼거나, 사진이 있는 글을 몇 개 지워 보세요.",
      );
      return;
    }

    setFormMessage("");

    // 다음 글을 적을 수 있게 빈칸을 비웁니다.
    setDate("");
    setText("");
    setPhoto(null);
  }

  // 글에 붙일 사진을 골랐을 때: 작게 줄여서 잠시 들고 있습니다.
  async function handlePickPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // 같은 사진을 다시 골라도 반응하게 비워 둡니다.
    if (!file) return;
    try {
      setPhoto(await shrinkPicture(file, 1280));
      setFormMessage("");
    } catch {
      setFormMessage("이 파일은 열 수 없습니다. 사진 파일을 골라 주세요.");
    }
  }

  // [삭제]를 한 번 누른 카드의 번호 (그 카드에 "정말 지울까요?"가 나옵니다)
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // [지우기] 버튼: 그 카드만 빼고 목록을 다시 만들어 저장합니다.
  function handleDelete(id: string) {
    saveEntries(entries.filter((entry) => entry.id !== id));
    setDeletingId(null);
    if (editingId === id) setEditingId(null);
  }

  // [모두 삭제]를 한 번 눌렀는지 (누르면 "정말 모두 지울까요?"가 나옵니다)
  const [isDeletingAll, setIsDeletingAll] = useState(false);

  // [모두 지우기] 버튼: 최근 기록을 전부 지웁니다. 예시 기록도 다시 나오지 않습니다.
  function handleDeleteAll() {
    saveEntries([]);
    setIsDeletingAll(false);
    setDeletingId(null);
    setEditingId(null);
  }

  // [수정] 버튼: 그 카드의 지금 내용을 수정 칸에 채워 넣습니다.
  function startEdit(entry: Entry) {
    setEditingId(entry.id);
    setEditDate(entry.date);
    setEditText(entry.title);
    setEditSource(entry.label === "출처 없음" ? "" : entry.label);
  }

  // [저장] 버튼: 고친 내용으로 그 카드만 바꿉니다.
  function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveEntries(
      entries.map((entry) =>
        entry.id === editingId
          ? {
              ...entry,
              date: editDate || today(),
              title: editText.trim(),
              label: editSource.trim() || "출처 없음",
            }
          : entry,
      ),
    );
    setEditingId(null);
  }

  return (
    <>
    {/* hidden: 배경만 보기를 켜면 이 안의 내용을 모두 숨깁니다. 적던 글은 지워지지 않습니다. */}
    <main hidden={isBackgroundOnly} className="mx-auto w-full max-w-xl px-4 py-10">
      {/* 제목 (배경만 보려면 캐릭터를 두 번 누릅니다) */}
      <header className="flex items-center gap-3">
        {/* 어두운 배경이면 흰 글자(그림자로 더 또렷하게), 밝은 배경이면 검은 글자 */}
        <h1
          className={`text-3xl font-bold tracking-tight ${
            isDarkBackground
              ? "text-white [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]"
              : "text-black"
          }`}
        >
          {siteTitle}
        </h1>
      </header>

      {/* 날짜, 끄적끄적, 사진을 넣고 목록에 추가하는 칸 */}
      <form
        onSubmit={handleSubmit}
        className="relative mt-16 rounded-xl border border-stone-200 bg-white p-4"
      >
        {/* 상자 윗선에 앉아 다리를 상자 안으로 늘어뜨린 한줄이.
            엉덩이(그림의 세로 78 지점)가 윗선에 닿도록 위로 60px 올립니다.
            눌리지 않게 해서 단추를 가리지 않습니다. */}
        <div className="absolute right-24 -top-[60px]">
          <GreetingFriend
            name="한줄이"
            message="안녕! 오늘은 어떤 한 줄을 남길까?"
            onDoubleClick={() => setIsBackgroundOnly(true)}
          >
            <HanjulFriend />
          </GreetingFriend>
        </div>
        {/* 제목을 누르면 적는 칸을 접거나 펼칩니다. 접어도 적던 글은 남아 있습니다. */}
        <h2 className="text-lg font-semibold">
          <button
            type="button"
            onClick={() => setIsWriteOpen(!isWriteOpen)}
            aria-expanded={isWriteOpen}
            aria-controls="write-fields"
            className="flex w-full items-center justify-between rounded-md text-left hover:text-teal-800"
          >
            끄적이기
            <span className="text-sm font-normal text-stone-500">
              {isWriteOpen ? "접기 ▲" : "펼치기 ▼"}
            </span>
          </button>
        </h2>

        <div id="write-fields" hidden={!isWriteOpen}>
          <label htmlFor="quote-date" className="mt-4 block text-sm font-medium">
            날짜 <span className="text-stone-500">(비워 두면 오늘)</span>
          </label>
          <input
            id="quote-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          />

          <label htmlFor="quote-text" className="mt-4 block text-sm font-medium">
            끄적끄적
          </label>
          <textarea
            id="quote-text"
            rows={4}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="마음에 남은 문장을 적어 보세요"
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
          />

          {/* 사진 (고르지 않아도 됩니다). 달력 칸과 카드에만 보이고, 배경은 바뀌지 않습니다. */}
          <p className="mt-4 text-sm font-medium">
            사진 <span className="text-stone-500">(고르지 않아도 됩니다)</span>
          </p>
          <div className="mt-1 flex items-center gap-3">
            {photo && (
              <Image
                src={photo}
                alt="고른 사진 미리 보기"
                width={64}
                height={64}
                unoptimized
                className="size-16 rounded-md object-cover"
              />
            )}
            <label className="cursor-pointer rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100">
              {photo ? "다른 사진" : "사진 고르기"}
              <input
                type="file"
                accept="image/*"
                onChange={handlePickPhoto}
                className="sr-only"
              />
            </label>
            {photo && (
              <button
                type="button"
                onClick={() => setPhoto(null)}
                className="rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100"
              >
                사진 빼기
              </button>
            )}
          </div>

          <button
            type="submit"
            className="mt-4 w-full rounded-md bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
          >
            목록에 추가
          </button>
          <p role="status" className="mt-2 text-sm text-stone-600">
            {formMessage}
          </p>
        </div>
      </form>

      <Calendar
        entries={entries}
        selected={selectedDay}
        onSelect={handleSelectDay}
        defaultColor={defaultColor}
        pictureDay={shownDay}
        onShowBackground={() => setIsBackgroundOnly(true)}
      />

      <section className="mt-8">
        {/* 제목을 누르면 최근 기록을 접거나 펼칩니다. */}
        <h2 className="text-lg font-semibold">
          <button
            type="button"
            onClick={() => setIsListOpen(!isListOpen)}
            aria-expanded={isListOpen}
            aria-controls="recent-list"
            className="flex w-full items-center justify-between rounded-md text-left hover:text-teal-800"
          >
            최근 기록
            <span className="text-sm font-normal text-stone-500">
              {isListOpen ? "접기 ▲" : "펼치기 ▼"}
            </span>
          </button>
        </h2>

        {/* 모두 삭제: 한 번 누르면 확인을 묻고, [모두 지우기]를 눌러야 지워집니다. */}
        {isListOpen && entries.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-sm">
            {isDeletingAll ? (
              <>
                <p className="font-medium text-red-700">
                  기록 {entries.length}개를 정말 모두 지울까요? 되돌릴 수 없습니다.
                </p>
                <button
                  type="button"
                  onClick={handleDeleteAll}
                  className="rounded-md bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800"
                >
                  모두 지우기
                </button>
                <button
                  type="button"
                  onClick={() => setIsDeletingAll(false)}
                  className="rounded-md border border-stone-300 bg-white px-3 py-1.5 hover:bg-stone-100"
                >
                  취소
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsDeletingAll(true)}
                className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-red-700 hover:bg-red-50"
              >
                모두 삭제
              </button>
            )}
          </div>
        )}

        <ul id="recent-list" hidden={!isListOpen} className="mt-4 space-y-3">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-xl border border-stone-200 bg-white p-4"
            >
              {editingId === entry.id ? (
                // 수정하는 중: 카드 자리에 수정 칸을 보여 줍니다.
                <form onSubmit={saveEdit}>
                  <label
                    htmlFor="edit-date"
                    className="block text-sm font-medium"
                  >
                    날짜
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    value={editDate}
                    onChange={(event) => setEditDate(event.target.value)}
                    className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
                  />

                  <label
                    htmlFor="edit-text"
                    className="mt-3 block text-sm font-medium"
                  >
                    끄적끄적
                  </label>
                  <textarea
                    id="edit-text"
                    rows={3}
                    required
                    value={editText}
                    onChange={(event) => setEditText(event.target.value)}
                    className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
                  />

                  <label
                    htmlFor="edit-source"
                    className="mt-3 block text-sm font-medium"
                  >
                    출처
                  </label>
                  <input
                    id="edit-source"
                    type="text"
                    value={editSource}
                    onChange={(event) => setEditSource(event.target.value)}
                    className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2"
                  />

                  <div className="mt-3 flex gap-2">
                    <button
                      type="submit"
                      disabled={editText.trim() === ""}
                      className="rounded-md bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-stone-300"
                    >
                      저장
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100"
                    >
                      취소
                    </button>
                  </div>
                </form>
              ) : (
                // 평소: 카드 내용과 [수정] [삭제] 버튼을 보여 줍니다.
                <>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
                    {/* 출처를 비워 둔 글은 「출처 없음」 표시를 보여 주지 않습니다. */}
                    {entry.label !== "출처 없음" && (
                      <span className="rounded-md bg-teal-50 px-2 py-0.5 font-medium text-teal-800">
                        {entry.label}
                      </span>
                    )}
                    <time dateTime={entry.date}>{entry.date}</time>
                  </div>
                  {/* 글을 비워 두고 추가한 카드는 이 줄을 건너뜁니다. */}
                  {entry.title && (
                    <h3 className="mt-2 font-semibold whitespace-pre-line">
                      {entry.title}
                    </h3>
                  )}
                  {entry.photo && (
                    <Image
                      src={entry.photo}
                      alt={`${entry.date}에 붙인 사진`}
                      width={96}
                      height={96}
                      unoptimized
                      className="mt-2 size-24 rounded-md object-cover"
                    />
                  )}
                  {entry.memo && (
                    <p className="mt-1 text-stone-600">{entry.memo}</p>
                  )}

                  {deletingId === entry.id ? (
                    // [삭제]를 한 번 누른 뒤: 카드 안에서 한 번 더 확인합니다.
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-red-700">
                        정말 지울까요?
                      </p>
                      <button
                        type="button"
                        onClick={() => handleDelete(entry.id)}
                        className="rounded-md bg-red-700 px-3 py-1 text-sm font-semibold text-white hover:bg-red-800"
                      >
                        지우기
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(null)}
                        className="rounded-md border border-stone-300 px-3 py-1 text-sm hover:bg-stone-100"
                      >
                        취소
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(entry)}
                        className="rounded-md border border-stone-300 px-3 py-1 text-sm hover:bg-stone-100"
                      >
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId(entry.id)}
                        className="rounded-md border border-red-200 px-3 py-1 text-sm text-red-700 hover:bg-red-50"
                      >
                        삭제
                      </button>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* 배경 사진을 내가 고른 사진으로 바꾸는 칸 */}
      <section className="mt-8 rounded-lg border border-stone-200 bg-white/80 px-3 py-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {/* 어느 날짜의 배경인지 보여 줍니다. 달력에서 날짜를 누르면 바뀝니다. */}
          <h2 className="font-semibold">
            {shownDay
              ? `${shownDay}${selectedDay ? "" : "(오늘)"} 배경`
              : "배경 바꾸기"}
          </h2>
          {/* 진짜 파일 고르기 칸은 숨기고, 보기 좋은 버튼 모양 글자를 누르게 합니다. */}
          <label className="cursor-pointer rounded-md bg-teal-700 px-2.5 py-1 text-white hover:bg-teal-800">
            사진 고르기
            <input
              type="file"
              accept="image/*"
              onChange={handlePickBackground}
              className="sr-only"
            />
          </label>
          <button
            type="button"
            disabled={!background}
            onClick={() => {
              if (!shownDay) return;
              // 지우기 전 사진을 기억해 둡니다 (이전 배경으로 되돌릴 수 있게).
              setPreviousBackground({ day: shownDay, picture: background });
              saveBackgroundFor(shownDay, null);
              setBackgroundMessage("기본 배경으로 돌렸습니다.");
            }}
            className="rounded-md border border-stone-300 px-2.5 py-1 hover:bg-stone-100 disabled:cursor-not-allowed disabled:text-stone-400 disabled:hover:bg-transparent"
          >
            기본 배경으로
          </button>
          {/* 이전 배경으로: 바로 전에 바꾸거나 지운 배경을 되돌립니다. */}
          <button
            type="button"
            disabled={!canUndoBackground}
            onClick={() => {
              if (!previousBackground || !shownDay) return;
              // 지금 배경과 이전 배경을 맞바꿔서, 한 번 더 누르면 다시 돌아옵니다.
              const now = background;
              if (saveBackgroundFor(shownDay, previousBackground.picture)) {
                setPreviousBackground({ day: shownDay, picture: now });
                setBackgroundMessage("이전 배경으로 돌렸습니다.");
              } else {
                setBackgroundMessage("저장 공간이 부족해 되돌리지 못했습니다.");
              }
            }}
            className="rounded-md border border-stone-300 px-2.5 py-1 hover:bg-stone-100 disabled:cursor-not-allowed disabled:text-stone-400 disabled:hover:bg-transparent"
          >
            이전 배경으로
          </button>

          {/* role="status": 화면 읽기 프로그램도 이 안내를 읽어 줍니다. */}
          <p role="status" className="text-stone-600">
            {backgroundMessage}
          </p>
        </div>

        {/* 기본 배경 색 고르기: 사진을 정하지 않은 모든 날에 쓰입니다.
            처음에는 접혀 있고, 제목을 누르면 색 단추가 나옵니다. */}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">
            <button
              type="button"
              onClick={() => setIsColorOpen(!isColorOpen)}
              aria-expanded={isColorOpen}
              className="hover:text-teal-800"
            >
              기본 배경 색{" "}
              <span className="font-normal text-stone-500">
                {isColorOpen ? "▲" : "▼"}
              </span>
            </button>
          </h2>
          {isColorOpen && defaultColors.map((color) => (
            <button
              key={color.value}
              type="button"
              onClick={() => saveDefaultColor(color.value)}
              aria-label={color.name}
              aria-pressed={defaultColor === color.value}
              title={color.name}
              style={{ backgroundColor: color.value }}
              className={`size-7 rounded-full border ${
                defaultColor === color.value
                  ? "border-2 border-black"
                  : "border-stone-300"
              }`}
            />
          ))}
        </div>
      </section>
    </main>

    {/* 배경만 보는 중: 오른쪽 아래의 [돌아가기]를 누르면 원래 화면으로 돌아옵니다. */}
    {isBackgroundOnly && (
      <button
        type="button"
        onClick={() => setIsBackgroundOnly(false)}
        className="fixed right-4 bottom-4 rounded-full border border-stone-300 bg-white/90 px-4 py-2 text-sm font-semibold shadow-md hover:bg-white"
      >
        돌아가기
      </button>
    )}
    </>
  );
}

// ───── 달력 ─────
// 한 달을 달력으로 보여 주고, 글을 적은 날과 배경 사진을 정해 둔 날에 점을 찍습니다.
// 날짜를 누르면 그날 적은 글이 달력 아래에 나오고, 배경도 그날 배경으로 바뀝니다.

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

// 숫자 하나를 두 자리로 맞춥니다. 예: 5 → "05"
function twoDigits(n: number) {
  return String(n).padStart(2, "0");
}

// 캐릭터를 누르면 인사하게 해 주는 껍데기.
// 한 번 누르면 2.5초 동안 머리 위에 말풍선이 뜨고, 캐릭터가 통통 뜁니다.
// 두 번 누르면 배경만 보기로 바뀝니다.
function GreetingFriend({
  name,
  message,
  onDoubleClick,
  children,
}: {
  name: string; // 캐릭터 이름 (화면 읽기 프로그램용)
  message: string; // 말풍선에 보일 인사말
  onDoubleClick: () => void; // 두 번 누르면 할 일 (배경만 보기)
  children: React.ReactNode; // 캐릭터 그림
}) {
  const [isGreeting, setIsGreeting] = useState(false);
  const [timer, setTimer] = useState<ReturnType<typeof setTimeout> | null>(
    null,
  );

  function greet() {
    if (timer) clearTimeout(timer); // 여러 번 눌러도 2.5초를 새로 셉니다.
    setIsGreeting(true);
    setTimer(setTimeout(() => setIsGreeting(false), 2500));
  }

  return (
    <div className="relative">
      {isGreeting && (
        // 말풍선: 캐릭터 머리 위 가운데. role="status"라서 화면 읽기 프로그램도 읽어 줍니다.
        <p
          role="status"
          className="absolute bottom-full left-1/2 mb-1 w-max max-w-48 -translate-x-1/2 rounded-xl border-2 border-stone-900 bg-white px-3 py-1.5 text-center text-sm font-semibold shadow-md"
        >
          {message}
          {/* 말풍선 꼬리 */}
          <span className="absolute top-full left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r-2 border-b-2 border-stone-900 bg-white" />
        </p>
      )}
      <button
        type="button"
        onClick={greet}
        // 두 번 누르면(휴대폰은 두 번 톡톡) 배경만 보기로 바뀝니다.
        onDoubleClick={() => {
          if (timer) clearTimeout(timer);
          setIsGreeting(false);
          onDoubleClick();
        }}
        aria-label={`${name}에게 인사하기 (두 번 누르면 배경만 보기)`}
        className={`block cursor-pointer touch-manipulation rounded-lg ${isGreeting ? "animate-bounce" : ""}`}
      >
        {children}
      </button>
    </div>
  );
}

// 이 앱의 캐릭터 「한줄이」 — 단발머리 아이. 그림 파일 없이 SVG(선과 도형으로 그리는 그림)로 직접 그립니다.
// 굵고 둥근 테두리, 콩알 눈, 볼터치, 웃는 입으로 귀엽게 그렸습니다.
// 상자 윗선에 걸터앉아 다리를 늘어뜨리고, 오른손을 흔듭니다.
// 배경을 칠하지 않아서 어떤 배경 위에서도 한줄이만 보입니다(투명 배경).
function HanjulFriend() {
  const line = "#1c1917"; // 굵은 테두리 선 색 (거의 검정)
  const skin = "#ffe0c7"; // 피부색
  return (
    <svg
      viewBox="0 0 100 104"
      role="img"
      aria-label="한줄이"
      className="h-20 w-auto"
    >
      {/* 다리 두 개 (상자 안쪽으로 늘어뜨림), 흰 양말과 빨간 신발 */}
      <rect x="37" y="74" width="9" height="20" rx="4" fill={skin} stroke={line} strokeWidth="2.5" />
      <rect x="54" y="74" width="9" height="18" rx="4" fill={skin} stroke={line} strokeWidth="2.5" />
      <rect x="37" y="86" width="9" height="6" fill="#ffffff" stroke={line} strokeWidth="2" />
      <rect x="54" y="84" width="9" height="6" fill="#ffffff" stroke={line} strokeWidth="2" />
      <ellipse cx="42" cy="96" rx="7" ry="4.5" fill="#ef4444" stroke={line} strokeWidth="2.5" />
      <ellipse cx="59" cy="94" rx="7" ry="4.5" fill="#ef4444" stroke={line} strokeWidth="2.5" />

      {/* 왼팔 (몸 옆에 내림) */}
      <path d="M34 56 Q24 62 24 72" fill="none" stroke={line} strokeWidth="9" strokeLinecap="round" />
      <path d="M34 56 Q24 62 24 72" fill="none" stroke="#5eead4" strokeWidth="5" strokeLinecap="round" />
      <circle cx="24" cy="73" r="4.5" fill={skin} stroke={line} strokeWidth="2.5" />
      {/* 오른팔 (위로 들어 손 흔들기) */}
      <path d="M66 56 Q76 50 80 38" fill="none" stroke={line} strokeWidth="9" strokeLinecap="round" />
      <path d="M66 56 Q76 50 80 38" fill="none" stroke="#5eead4" strokeWidth="5" strokeLinecap="round" />
      <circle cx="81" cy="34" r="5" fill={skin} stroke={line} strokeWidth="2.5" />
      {/* 흔드는 손 옆 작은 선 두 개 */}
      <path d="M89 28 L93 25 M90 36 L95 36" stroke={line} strokeWidth="2" strokeLinecap="round" />

      {/* 반바지 (남색) */}
      <path d="M34 68 L66 68 L66 78 L34 78 Z" fill="#1e3a8a" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
      {/* 티셔츠 (민트색) */}
      <path
        d="M36 52 Q50 48 64 52 L67 70 Q50 73 33 70 Z"
        fill="#5eead4"
        stroke={line}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* 티셔츠 가운데 노란 연필 무늬 */}
      <path d="M47 58 L53 58 L53 64 L50 67 L47 64 Z" fill="#fde047" stroke={line} strokeWidth="1.5" strokeLinejoin="round" />

      {/* 뒷머리 (단발, 진한 갈색) */}
      <path
        d="M24 30 Q24 8 50 8 Q76 8 76 30 L77 46 Q70 50 66 44 L34 44 Q30 50 23 46 Z"
        fill="#4a2c1d"
        stroke={line}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* 얼굴 */}
      <circle cx="50" cy="30" r="19" fill={skin} stroke={line} strokeWidth="3" />
      {/* 앞머리 */}
      <path
        d="M30 28 Q32 12 50 11 Q68 12 70 28 Q62 22 56 24 Q52 18 46 23 Q38 20 30 28 Z"
        fill="#4a2c1d"
        stroke={line}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* 분홍 머리핀 */}
      <rect x="61" y="16" width="9" height="4" rx="2" fill="#f472b6" stroke={line} strokeWidth="1.5" transform="rotate(25 65 18)" />
      {/* 콩알 눈 */}
      <ellipse cx="43" cy="32" rx="2.6" ry="3.2" fill={line} />
      <ellipse cx="57" cy="32" rx="2.6" ry="3.2" fill={line} />
      {/* 볼터치 */}
      <ellipse cx="37" cy="38" rx="4.5" ry="3" fill="#fb7185" opacity="0.5" />
      <ellipse cx="63" cy="38" rx="4.5" ry="3" fill="#fb7185" opacity="0.5" />
      {/* 벌린 웃는 입 */}
      <path d="M46 38 Q50 38 54 38 Q53 44 50 44 Q47 44 46 38 Z" fill="#be123c" stroke={line} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

// 두 번째 캐릭터 「하루랑」 — 동그란 안경을 쓰고 머리를 위로 묶은(똥머리) 아이. SVG로 직접 그립니다.
// 한줄이와 다르게: 위로 묶은 똥머리, 동그란 안경, 노란 후드티, 초록 바지.
// 달력 상자 윗선에 걸터앉아 왼손을 흔듭니다. 배경을 칠하지 않아 투명합니다.
function HarurangFriend() {
  const line = "#1c1917"; // 굵은 테두리 선 색 (거의 검정)
  const skin = "#f5c9a3"; // 피부색
  return (
    <svg
      viewBox="0 0 100 104"
      role="img"
      aria-label="하루랑"
      className="h-20 w-auto"
    >
      {/* 다리 두 개 (초록 바지), 파란 운동화 */}
      <rect x="37" y="72" width="10" height="20" rx="4" fill="#16a34a" stroke={line} strokeWidth="2.5" />
      <rect x="53" y="72" width="10" height="22" rx="4" fill="#16a34a" stroke={line} strokeWidth="2.5" />
      <ellipse cx="42" cy="94" rx="7.5" ry="4.5" fill="#3b82f6" stroke={line} strokeWidth="2.5" />
      <ellipse cx="58" cy="96" rx="7.5" ry="4.5" fill="#3b82f6" stroke={line} strokeWidth="2.5" />

      {/* 왼팔 (위로 들어 손 흔들기) */}
      <path d="M34 56 Q24 50 20 38" fill="none" stroke={line} strokeWidth="9" strokeLinecap="round" />
      <path d="M34 56 Q24 50 20 38" fill="none" stroke="#facc15" strokeWidth="5" strokeLinecap="round" />
      <circle cx="19" cy="34" r="5" fill={skin} stroke={line} strokeWidth="2.5" />
      <path d="M11 28 L7 25 M10 36 L5 36" stroke={line} strokeWidth="2" strokeLinecap="round" />
      {/* 오른팔 (몸 옆에 내림, 빈손) */}
      <path d="M66 56 Q76 62 76 70" fill="none" stroke={line} strokeWidth="9" strokeLinecap="round" />
      <path d="M66 56 Q76 62 76 70" fill="none" stroke="#facc15" strokeWidth="5" strokeLinecap="round" />
      <circle cx="76" cy="73" r="4.5" fill={skin} stroke={line} strokeWidth="2.5" />

      {/* 노란 후드티 (몸통) */}
      <path
        d="M35 52 Q50 47 65 52 L68 74 Q50 77 32 74 Z"
        fill="#facc15"
        stroke={line}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* 후드 끈 두 줄 */}
      <path d="M46 53 L45 61 M54 53 L55 61" stroke={line} strokeWidth="2" strokeLinecap="round" />
      {/* 배 주머니 */}
      <path d="M41 64 L59 64 L57 71 L43 71 Z" fill="#fde047" stroke={line} strokeWidth="2" strokeLinejoin="round" />

      {/* 머리 위로 묶은 똥머리 (주황빛 갈색) */}
      <circle cx="50" cy="8" r="7.5" fill="#b45309" stroke={line} strokeWidth="2.5" />
      {/* 똥머리를 묶은 하늘색 머리끈 */}
      <rect x="44" y="13" width="12" height="4" rx="2" fill="#38bdf8" stroke={line} strokeWidth="1.5" />
      {/* 얼굴 */}
      <circle cx="50" cy="31" r="19" fill={skin} stroke={line} strokeWidth="3" />
      {/* 위로 빗어 넘긴 머리 (이마가 보이게, 옆머리 조금) */}
      <path
        d="M31 30 Q30 14 50 13 Q70 14 69 30 Q66 22 58 20 Q50 18 42 20 Q34 22 31 30 Z"
        fill="#b45309"
        stroke={line}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* 동그란 안경 */}
      <circle cx="43" cy="33" r="6" fill="#ffffff" fillOpacity="0.35" stroke={line} strokeWidth="2.2" />
      <circle cx="57" cy="33" r="6" fill="#ffffff" fillOpacity="0.35" stroke={line} strokeWidth="2.2" />
      <line x1="49" y1="33" x2="51" y2="33" stroke={line} strokeWidth="2.2" />
      {/* 콩알 눈 */}
      <circle cx="43" cy="33" r="2.3" fill={line} />
      <circle cx="57" cy="33" r="2.3" fill={line} />
      {/* 볼터치 */}
      <ellipse cx="36" cy="41" rx="4" ry="2.6" fill="#fb7185" opacity="0.5" />
      <ellipse cx="64" cy="41" rx="4" ry="2.6" fill="#fb7185" opacity="0.5" />
      {/* 씩 웃는 입 */}
      <path d="M45 42 Q50 47 55 42" fill="none" stroke={line} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function Calendar({
  entries,
  selected,
  onSelect,
  pictureDay,
  defaultColor,
  onShowBackground,
}: {
  entries: Entry[]; // 글 목록
  selected: string | null; // 누른 날짜
  onSelect: (day: string | null) => void; // 날짜를 누르면 알려 줄 곳
  pictureDay: string | null; // 그 사진의 날짜
  defaultColor: string; // 기본 배경 색 (사진이 없을 때 네모 색)
  onShowBackground: () => void; // 하루랑을 두 번 누르면 배경만 보기
}) {
  const isBrowser = useIsBrowser();
  // 보고 있는 달 (null이면 이번 달)
  const [view, setView] = useState<{ year: number; month: number } | null>(
    null,
  );
  const [isOpen, setIsOpen] = useState(true); // 달력이 펼쳐져 있는지

  // 오늘 날짜는 브라우저에서만 정확히 알 수 있어서, 그 전에는 빈 상자를 보여 줍니다.
  if (!isBrowser) {
    return (
      <section className="mt-16 h-96 rounded-xl border border-black bg-white" />
    );
  }

  const now = new Date();
  const year = view?.year ?? now.getFullYear();
  const month = view?.month ?? now.getMonth(); // 0이 1월, 11이 12월
  const todayText = today();

  // 날짜마다 글이 몇 개인지 세고, 영화 포스터도 날짜별로 모읍니다.
  const countByDate = new Map<string, number>();
  const posterByDate = new Map<string, string>();
  const photoByDate = new Map<string, string>();
  for (const entry of entries) {
    countByDate.set(entry.date, (countByDate.get(entry.date) ?? 0) + 1);
    // 그날 영화가 여러 편이면 맨 위(가장 최근에 적은) 글의 포스터를 씁니다.
    if (entry.poster && !posterByDate.has(entry.date)) {
      posterByDate.set(entry.date, entry.poster);
    }
    // 글에 붙인 사진도 같은 방법으로 모읍니다.
    if (entry.photo && !photoByDate.has(entry.date)) {
      photoByDate.set(entry.date, entry.photo);
    }
  }

  // 달력 칸 만들기: 1일 앞의 빈칸 + 1일부터 마지막 날까지
  const firstWeekday = new Date(year, month, 1).getDay(); // 0이 일요일
  const lastDay = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: lastDay }, (_, i) => i + 1),
  ];

  // 이전 달·다음 달로 옮기기
  function moveMonth(step: number) {
    const moved = new Date(year, month + step, 1);
    setView({ year: moved.getFullYear(), month: moved.getMonth() });
    onSelect(null);
  }

  // 달력 사진은 배경 사진과 따로입니다. 글에 붙인 사진(없으면 영화 포스터)만 씁니다.
  // 달력 제목 옆 작은 그림: 그 날짜 칸에 뜨는 사진과 같습니다. 없으면 기본 배경 색 네모.
  const headerPicture = pictureDay
    ? (photoByDate.get(pictureDay) ?? posterByDate.get(pictureDay) ?? null)
    : null;

  const selectedEntries = selected
    ? entries.filter((entry) => entry.date === selected)
    : [];

  return (
    <>
    {/* 달력 상자 밖(오른쪽 위)의 접기 단추. 접으면 달력 상자 전체를 숨깁니다. */}
    <div className="mt-8 flex justify-end">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-controls="calendar-box"
        aria-label={isOpen ? "달력 접기" : "달력 펼치기"}
        className="rounded-md text-sm text-stone-500 hover:text-teal-800"
      >
        {/* 끄적이기·최근 기록의 접기와 같은 모양: 회색 글자만 */}
        {isOpen ? "접기 ▲" : "펼치기 ▼"}
      </button>
    </div>
    <section
      id="calendar-box"
      hidden={!isOpen}
      className="relative mt-8 rounded-xl border border-black bg-white p-4"
    >
      {/* 달력 상자 왼쪽 윗선에 걸터앉은 「하루랑」. 엉덩이(그림의 세로 78 지점)가 윗선에 닿도록 위로 60px 올립니다.
          오른쪽 위 작은 사진을 가리지 않게 왼쪽에 앉히고, 눌리지 않게 해 둡니다. */}
      <div className="absolute left-6 -top-[60px]">
        <GreetingFriend
          name="하루랑"
          message="안녕! 오늘은 무슨 날이었어?"
          onDoubleClick={onShowBackground}
        >
          <HarurangFriend />
        </GreetingFriend>
      </div>
      {/* 달력 제목(가운데)과 그날 달력 사진의 작은 그림(오른쪽).
          unoptimized: 내가 고른 사진을 그대로 보여 줍니다. */}
      {/* 세 칸으로 나눕니다: 왼쪽 빈칸 | 가운데 「달력」 | 오른쪽 작은 그림.
          왼쪽 빈칸이 오른쪽 그림과 같은 너비라서 「달력」이 정확히 가운데에 옵니다. */}
      <div className="grid grid-cols-[4rem_1fr_4rem] items-center gap-4">
        <div aria-hidden="true" />
        <h2 className="text-center text-lg font-semibold">달력</h2>
        {headerPicture ? (
          <Image
            src={headerPicture}
            alt={pictureDay ? `${pictureDay} 사진` : "사진"}
            width={64}
            height={64}
            unoptimized
            className="size-16 shrink-0 rounded-lg border-2 border-white object-cover shadow-md"
          />
        ) : (
          <div
            role="img"
            aria-label="기본 배경 색"
            style={{ backgroundColor: defaultColor }}
            className="size-16 shrink-0 rounded-lg border-2 border-white shadow-md"
          />
        )}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => moveMonth(-1)}
          className="rounded-md border border-stone-300 px-3 py-1 text-sm hover:bg-stone-100"
        >
          ‹ 이전 달
        </button>
        <p className="font-semibold">
          {year}년 {month + 1}월
        </p>
        <button
          type="button"
          onClick={() => moveMonth(1)}
          className="rounded-md border border-stone-300 px-3 py-1 text-sm hover:bg-stone-100"
        >
          다음 달 ›
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-sm">
        {weekdays.map((day) => (
          <div key={day} className="py-1 font-medium text-stone-500">
            {day}
          </div>
        ))}

        {cells.map((day, index) => {
          if (day === null) return <div key={`blank-${index}`} />;

          const dateText = `${year}-${twoDigits(month + 1)}-${twoDigits(day)}`;
          const count = countByDate.get(dateText) ?? 0;
          const isSelected = dateText === selected;
          const isToday = dateText === todayText;
          // 달력 칸 사진: 글에 붙인 사진 → 영화 포스터 (배경 사진은 쓰지 않습니다)
          const dayPicture =
            photoByDate.get(dateText) ?? posterByDate.get(dateText);
          const hasPicture = dayPicture !== undefined;

          return (
            <button
              key={dateText}
              type="button"
              onClick={() => onSelect(isSelected ? null : dateText)}
              aria-label={`${month + 1}월 ${day}일, 글 ${count}개${
                hasPicture ? ", 사진 있음" : ""
              }`}
              aria-pressed={isSelected}
              // 모든 칸에 같은 두께(1px)의 테두리를 그려 크기가 똑같아 보이게 합니다.
              // 오늘은 테두리 색을 진하게 하고 ring(바깥 선)을 하나 더 그립니다. ring은 칸 크기를 바꾸지 않습니다.
              className={`flex h-16 flex-col items-center justify-center rounded-md border ${
                isSelected
                  ? "border-teal-700 bg-teal-700 text-white"
                  : isToday
                    ? "border-teal-700 ring-1 ring-teal-700"
                    : "border-stone-200 hover:bg-stone-100"
              }`}
            >
              {day}
              {/* 작은 사진: 글에 붙인 사진이나 영화 포스터가 있는 날 (배경 사진과는 따로) */}
              <span className="mt-0.5 flex h-6 items-center">
                {hasPicture && (
                  <Image
                    src={dayPicture}
                    alt=""
                    width={24}
                    height={24}
                    unoptimized
                    className="size-6 rounded object-cover"
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mt-4 border-t border-stone-200 pt-3">
          <p className="text-sm font-medium">{selected}에 적은 글</p>
          {selectedEntries.length === 0 ? (
            <p className="mt-1 text-sm text-stone-500">이날은 적은 글이 없습니다.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {selectedEntries.map((entry) => (
                <li key={entry.id} className="rounded-md bg-stone-50 p-3">
                  <p className="font-semibold whitespace-pre-line">
                    {entry.title || "(글 없음)"}
                  </p>
                  {/* 출처를 비워 둔 글은 「출처 없음」을 보여 주지 않습니다. */}
                  {entry.label !== "출처 없음" && (
                    <p className="mt-1 text-sm text-stone-600">{entry.label}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
    </>
  );
}
