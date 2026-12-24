"""Publish exactly the reviewed guest metrics match to the Bichum default database."""
from hashlib import sha256
from pathlib import Path
import re
import sys
import time
import subprocess

PROJECT = "projects/picbook-app-f0ce0"
RELEASE = PROJECT + "/releases/cloud.firestore"
RULESETS = PROJECT + "/rulesets"
API = "https://firebaserules.googleapis.com/v1/"
EXPECTED = "5f8478a1416125b848212a5421ce5376d82b55e6109737153752948b575b0db5"
SCOPE = re.compile(r"(?m)^[ \t]*match\s+/databases/\{database\}/documents\s*\{")


def stop(message):
    raise RuntimeError(message)


def block():
    raw = Path(__file__).with_name("guest.rules").read_bytes()
    if sha256(raw).hexdigest() != EXPECTED:
        stop("검토한 통계 규칙과 파일이 달라서 중단했어요.")
    return raw.decode().removesuffix("\n")


def merge(live):
    guest = block()
    if live.count(guest) == 1 and live.count("match /guestStudyV1/") == 1:
        return live
    code = re.sub(r"//[^\n]*", "", live)
    scopes = list(SCOPE.finditer(live))
    if (len(scopes) != 1 or "guestStudyV1" in live or re.search(r"=\s*\*\*", code)
            or not re.search(r"service\s+cloud\.firestore\s*\{", code)
            or "match /admins/{uid}" not in code or "match /users/{uid}" not in code):
        stop("기존 규칙 구조가 예상과 달라요. 원본을 유지했어요.")
    pos = scopes[0].end()
    return live[:pos] + "\n" + guest + "\n" + live[pos:]


def google_request():
    # In Google Cloud Shell use the signed-in user's Application Default Credentials.
    # Only contact the Google Firebase Rules API. No IAM changes or Firestore data calls.
    # Cloud Shell ships gcloud and its Python libraries. Include the bundled
    # libraries when the standalone Python interpreter lacks google-auth.
    sdk = subprocess.run(["gcloud", "info", "--format=value(installation.sdk_root)"],
                         capture_output=True, text=True, check=True).stdout.strip()
    if sdk and Path(sdk).is_absolute():
        sys.path.append(str(Path(sdk) / "lib" / "third_party"))
    try:
        import google.auth
        from google.auth.transport.requests import AuthorizedSession
    except ImportError:
        stop("Cloud Shell의 기본 Python에서 google-auth 라이브러리를 찾지 못했어요.")
    credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    session = AuthorizedSession(credentials)

    def call(method, resource, data=None):
        if resource not in (RELEASE, RULESETS) and not re.fullmatch(RULESETS + r"/[a-zA-Z0-9_-]+", resource):
            stop("대상 프로젝트 확인에 실패했어요.")
        response = session.request(method, API + resource, json=data, timeout=40, allow_redirects=False)
        if response.status_code == 403:
            stop("403 · 비춤 프로젝트에서 Firebase 보안 규칙을 관리할 수 있는 Google 계정이 필요해요.")
        if response.status_code not in (200, 201):
            stop(f"Firebase에서 {method} 요청에 {response.status_code}로 응답했어요. 운영 규칙을 확인해 주세요.")
        return response.json()

    return call


def source(call, ruleset):
    files = call("GET", ruleset)["source"]["files"]
    if len(files) != 1 or not files[0].get("name") or not files[0].get("content"):
        stop("운영 규칙 파일 구성이 예상과 달라 변경하지 않았어요.")
    return files[0]


def apply(call):
    original = call("GET", RELEASE)
    before = original["rulesetName"]
    old = source(call, before)
    merged = merge(old["content"])
    if merged == old["content"]:
        return "이미 적용된 비회원 통계 규칙을 확인했어요."
    print("이전 규칙 버전", before, flush=True)
    file = {"name": old["name"], "content": merged}
    created = call("POST", RULESETS, {"source": {"files": [file]}})["name"]
    if source(call, created)["content"] != merged:
        stop("저장된 규칙이 달라서 게시하지 않았어요.")
    current = call("GET", RELEASE)
    if before != current["rulesetName"] or current.get("updateTime") != original.get("updateTime"):
        stop("다른 작업이 운영 규칙을 변경해서 게시하지 않았어요.")
    call("PATCH", RELEASE, {"release": {"name": RELEASE, "rulesetName": created}})
    for delay in (0, 2, 4):
        if delay:
            time.sleep(delay)
        check = call("GET", RELEASE)["rulesetName"]
        if check == created and source(call, check)["content"] == merged:
            return "비회원 통계 규칙 적용 완료 · 운영 규칙 재확인 성공"
        if check != before:
            break
    stop("게시 후 운영 버전을 확인하지 못했어요. 중복 변경은 시도하지 않았어요.")


if __name__ == "__main__":
    print("비춤 어휘 · picbook-app-f0ce0 · 비회원 통계 규칙만 추가합니다.", flush=True)
    try:
        print(apply(google_request()))
    except RuntimeError as error:
        sys.exit(str(error))
    except Exception as error:
        sys.exit(f"Google 인증이나 운영 규칙을 확인하지 못했어요. 오류 유형 {type(error).__name__}")
