import type { Metadata } from "next";
import { Nanum_Pen_Script } from "next/font/google";
import { siteDescription, siteTitle } from "@/data/site";
import "./globals.css";

// 손글씨 글꼴 '나눔펜'입니다.
// 앱을 만들 때(build) 구글 폰트에서 한 번 내려받아 앱 안에 넣어 둡니다.
// 방문하는 사람의 브라우저는 구글에 따로 접속하지 않습니다.
const penFont = Nanum_Pen_Script({
  weight: "400",
  preload: false, // 한글 글자는 필요한 만큼만 나눠서 불러옵니다.
});

// 브라우저 탭에 보이는 제목과 설명
export const metadata: Metadata = {
  title: siteTitle,
  description: siteDescription,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // text-[length:112.5%]: 기본 글자 크기를 16px에서 18px로 키웁니다.
    // 화면의 다른 글자 크기도 이 값을 기준으로 함께 커집니다.
    <html
      lang="ko"
      className={`${penFont.className} h-full text-[length:112.5%] antialiased`}
    >
      {/* 기본 배경 그림: public/background.png (하늘 사진)
          날짜별 배경을 정한 날은 그 사진이 대신 보입니다 (app/page.tsx).
          bg-cover: 화면을 꽉 채움 / bg-center: 가운데 맞춤
          bg-fixed: 스크롤해도 배경은 제자리에 있음
          bg-stone-50: 그림을 불러오기 전에 잠깐 보이는 바탕색 */}
      <body className="min-h-full bg-stone-50 bg-[url('/background.png')] bg-cover bg-fixed bg-center text-stone-900">
        {children}
      </body>
    </html>
  );
}
