# Josa Preview

[English](README.en.md) · [전체 목록](../../README.md) · [실행 파일](josa-preview.mjs) · [예제 JSON](example.json)

**“지민이 접속했습니다.”가 자연스러워도 “민수이 접속했습니다.”는 어색합니다.** 한국어 JSON 문구에 받침이 없는 이름과 있는 이름을 넣어 보고, 이/가·은/는·을/를이 달라지는 곳을 보여줍니다. 원본 파일은 그대로 둡니다.

## 바로 실행하기

Node.js 22 이상에서 이 폴더로 이동해 실행하세요. [스크립트](josa-preview.mjs) 한 파일만 있으면 별도 설치 없이 내 JSON도 검사할 수 있습니다.

```sh
node josa-preview.mjs example.json
```

```text
FIX  /lobby/join  민수이 접속했습니다. → 민수가 접속했습니다.
OK  /lobby/join  지민이 접속했습니다.
FIX  /lobby/status  민수은 준비 중입니다. → 민수는 준비 중입니다.
OK  /lobby/status  지민은 준비 중입니다.
FIX  /party/0  민수을 초대했습니다. → 민수를 초대했습니다.
OK  /party/0  지민을 초대했습니다.
Particles: 3 | Previews: 6 | Mismatches: 3
```

이 예제는 문제 위치를 보여주기 위해 종료 코드 `1`을 반환합니다. `node josa-preview.mjs --name 지민 example.json`은 세 문장 모두 맞아 `0`으로 종료합니다.

**화살표 뒤는 그 이름일 때의 결과입니다.** 기본 두 이름으로는 고정 조사마다 한 번씩 어긋납니다. 템플릿을 `{name}가`로 일괄 변경하면 이번에는 ‘지민가’가 됩니다. 실제 서비스에서는 이름에 맞춰 조사를 선택하거나, 문맥상 가능하면 `{name} 님이 접속했습니다.`처럼 조사 앞의 말을 고정하세요.

## 내 문구 검사하기

```sh
node josa-preview.mjs --json --key player --name 하늘 --name 보라 messages.json
```

- UTF-8 JSON 파일 경로를 입력하세요. 파일명 자리에 `-`를 쓰면 표준 입력을 읽습니다. 객체와 배열 안의 문자열을 검사합니다.
- `--key player`는 `{player}`를 찾습니다. 기본값은 `{name}`입니다. 한 번에 한 변수만 검사합니다.
- `--name`을 한 번 이상 쓰면 기본 이름 두 개를 지정한 목록으로 대체합니다. 한글 음절로 된 이름만 받습니다.
- `--json`에서 `checked`는 고정 조사 수, `issues`는 모든 이름에 걸친 불일치 수입니다. `previews`의 `path`는 JSON Pointer이고 루트는 빈 문자열입니다. `changes[].occurrence`는 문장 안에서 검사한 조사 순서로 1부터 셉니다.

| 종료 코드 | 의미 |
| --- | --- |
| `0` | 검사한 이름에서 불일치 없음. 검사 대상이 없어도 0이므로 `checked`를 확인하세요. |
| `1` | 하나 이상의 조사 불일치 |
| `2` | 인자, 파일 읽기 또는 JSON 형식 오류 |

## 검사 범위

변수 바로 뒤에 붙고 공백, 일반 문장부호 또는 문장 끝이 이어지는 조사만 검사합니다. `{name}이랑`, `{name}이(가)`, `{name}은/는`, `{{name}}이`, `{name} 님이` 등은 건너뜁니다. 다른 변수, 숫자·영문 이름의 발음과 문법 전반은 판단하지 않습니다. 출력에는 검사한 문장 전체가 포함됩니다.

[테스트](josa-preview.test.mjs)는 `node --test josa-preview.test.mjs`로 실행합니다.
