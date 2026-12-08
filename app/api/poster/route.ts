// 영화 제목을 받아 TMDB(영화 정보 사이트)에서 포스터 주소를 찾아 줍니다.
// 쓰는 법: /api/poster?title=라라랜드
//
// 이 파일은 서버(내 컴퓨터에서 앱을 돌리는 쪽)에서만 돌아갑니다.
// 그래서 TMDB 키를 브라우저에 보여 주지 않고 쓸 수 있습니다.
// 키는 .env.local 파일의 TMDB_TOKEN에 넣습니다. 코드에는 적지 않습니다.

// 포스터 그림 주소 앞부분. w185는 가로 185픽셀짜리 작은 그림입니다.
const POSTER_BASE = "https://image.tmdb.org/t/p/w185";

type SearchResult = {
  results?: { poster_path?: string | null }[];
};

export async function GET(request: Request) {
  const title = new URL(request.url).searchParams.get("title")?.trim();
  if (!title) {
    return Response.json(
      { poster: null, message: "영화 제목이 없습니다." },
      { status: 400 },
    );
  }

  const token = process.env.TMDB_TOKEN;
  if (!token) {
    return Response.json(
      {
        poster: null,
        message: "TMDB 키가 아직 없습니다. .env.local에 TMDB_TOKEN을 넣고 앱을 다시 켜 주세요.",
      },
      { status: 500 },
    );
  }

  const searchUrl = new URL("https://api.themoviedb.org/3/search/movie");
  searchUrl.searchParams.set("query", title);
  searchUrl.searchParams.set("language", "ko-KR"); // 한국어 제목으로도 찾기

  try {
    const response = await fetch(searchUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      return Response.json(
        { poster: null, message: "TMDB에서 답을 받지 못했습니다. 키가 맞는지 확인해 주세요." },
        { status: 502 },
      );
    }

    const data = (await response.json()) as SearchResult;
    // 검색 결과 중 포스터가 있는 첫 번째 영화
    const path = data.results?.find((movie) => movie.poster_path)?.poster_path;

    if (!path) {
      return Response.json({ poster: null, message: "포스터를 찾지 못했어요." });
    }
    return Response.json({ poster: `${POSTER_BASE}${path}` });
  } catch {
    return Response.json(
      { poster: null, message: "인터넷 연결을 확인해 주세요." },
      { status: 502 },
    );
  }
}
