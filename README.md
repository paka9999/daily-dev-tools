# Daily Dev Tools

개발하다 마주친 불편을 하루에 하나씩 작은 도구나 AI 스킬로 해결합니다. 각 폴더에 실행 방법, 예시와 확인 절차를 담았습니다.

Small tools and AI skills for everyday development. Open a folder for examples, requirements and tests.

## 도구 모음 · Catalog

| 공개일 (KST) | 도구 · Tool | 언제 쓰나요? · Use case |
| --- | --- | --- |
| 2026-12-30 | [Clone Gap](tools/clone-gap/) | 커밋 전에 README와 SKILL.md에서 내 PC에만 있는 파일을 찾습니다. Catch links that a fresh clone would lose. |
| 2026-12-31 | [Josa Preview](tools/josa-preview/) | 한국어 JSON 문구에서 이름의 받침에 따라 달라지는 조사를 확인합니다. Preview Korean particles with two sample names. |
| 2027-01-02 | [Resume Here](skills/resume-here/) | 작업 메모와 Git 변경을 다음 대화용 다섯 줄로 정리합니다. Turn notes and code changes into a five-line handoff with verification status. |

## 첫 도구 써보기 · Try Clone Gap

Git과 Node.js 22 이상이 있으면 실행할 수 있습니다. 아래 마지막 명령은 이 저장소의 문서 링크를 검사합니다. 다른 저장소를 검사할 때는 마지막 `.`을 대상 경로로 바꾸세요.

With Git and Node.js 22+, run the example below. Replace the last `.` with the path to another local repository to check it.

```sh
git clone https://github.com/paka9999/daily-dev-tools.git
cd daily-dev-tools
node tools/clone-gap/clone-gap.mjs .
```

[한국어 사용법](tools/clone-gap/README.md) · [English guide](tools/clone-gap/README.en.md) · [Tests](tools/clone-gap/clone-gap.test.mjs)
