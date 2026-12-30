# Clone Gap

[English](README.en.md) · [전체 목록](../../README.md) · [소스](clone-gap.mjs)

README에 붙인 그림이 내 PC에서만 보이나요? Clone Gap은 **다음 커밋에 들어갈 문서와 파일 목록**을 비교합니다. 파일을 고치거나 Git에 추가하지 않습니다.

```text
README.md:12  LOCAL_ONLY  docs/demo.png
SKILL.md:7  CASE  scripts/Run.js -> scripts/run.js
SKILL.md:14  MISSING  templates/a.md
Documents: 2 | Local links: 3 | Issues: 3
```

## 실행

Git과 Node.js 22 이상이 필요합니다. [clone-gap.mjs](clone-gap.mjs) 파일 하나로 실행할 수 있습니다. 설치할 npm 패키지는 없습니다.

```sh
# daily-dev-tools 폴더에서 이 저장소를 검사합니다.
node tools/clone-gap/clone-gap.mjs

# 다른 Git 저장소의 검사 결과를 JSON으로 받습니다.
node tools/clone-gap/clone-gap.mjs --json "../my-project"
```

경로를 생략하면 현재 디렉터리가 속한 저장소 전체를 검사합니다. **새 문서나 수정한 문단은 스테이징한 뒤에** 검사 대상이 됩니다. 한 파일의 일부만 스테이징한 경우에도 같은 기준을 적용합니다.

| 결과 | 뜻 | 확인할 일 |
| --- | --- | --- |
| `LOCAL_ONLY` | 경로가 디스크에만 있습니다. | 공개할 파일인지 확인한 뒤 필요한 파일만 스테이징하세요. 무시된 파일이라면 링크를 바꿔도 됩니다. |
| `CASE` | 대소문자가 다릅니다. | 화살표 오른쪽에 표시된 Git의 실제 이름으로 링크를 고치세요. |
| `MISSING` | 해당 경로를 찾지 못했습니다. | 문서가 있는 폴더를 기준으로 상대 경로를 확인하세요. |
| `OUTSIDE` | 저장소 바깥이나 로컬 전용 경로를 가리킵니다. | 저장소 내부의 상대 경로로 바꾸세요. Windows 드라이브 경로와 `file:` 주소는 출력에서 가립니다. |

출력 경로는 저장소 루트 기준입니다. 종료 코드는 정상 `0`, 링크 문제 `1`, Git 또는 인자 오류 `2`입니다. 검사한 문서가 0개여도 정상 종료하므로 자동 검사에서는 문서 수도 확인하세요.

## 직접 재현하기

빈 임시 폴더에서 아래 명령을 실행하세요. `path/to/clone-gap.mjs`는 저장한 스크립트 경로로 바꾸세요.

```sh
git init
echo "[Example](demo.md)" > README.md
echo "Example" > demo.md
git add -- README.md
node path/to/clone-gap.mjs
# README.md:1  LOCAL_ONLY  demo.md
git add -- demo.md
node path/to/clone-gap.mjs
# Documents: 1 | Local links: 1 | Issues: 0
```

## 검사 범위

- Git 인덱스에서 모든 폴더의 README.md, README.ko.md 등 언어별 README와 SKILL.md를 찾습니다. 파일 이름의 대소문자는 구분하지 않습니다. `git add -N`으로 이름만 등록한 파일은 제외합니다.
- 한 줄짜리 Markdown 링크·이미지·참조 정의와 HTML의 따옴표로 감싼 링크와 이미지 주소를 처리합니다. `/`로 시작하는 경로는 저장소 루트 기준입니다. URL 인코딩, 폴더, 쿼리와 앵커를 구분합니다.
- 외부 주소를 요청하지 않습니다. 문서 내부 제목, 코드 예시, 파일 내용의 정확성은 검사하지 않습니다. 여러 줄에 걸친 링크와 복잡한 중첩 문법은 놓칠 수 있습니다. 링크된 심볼릭 링크의 목적지와 서브모듈 내부는 검사하지 않습니다.
- 테스트는 [별도 임시 저장소](clone-gap.test.mjs)를 사용합니다. 이 폴더에서 `node --test clone-gap.test.mjs`로 실행하세요.
