"""Add the reviewed visit metrics match, or only the gallery block with --gallery."""
from pathlib import Path
import re
import sys
import time
import subprocess

PROJECT = "projects/picbook-app-f0ce0"
RELEASE = PROJECT + "/releases/cloud.firestore"
RULESETS = PROJECT + "/rulesets"
API = "https://firebaserules.googleapis.com/v1/"
SCOPE = re.compile(r"(?m)^[ \t]*match\s+/databases/\{database\}/documents\s*\{")


def stop(message):
    raise RuntimeError(message)


def block():
    return """    // BEGIN guestSourcesV1
    // One public entry per random session. Strict categories, no referrer,
    // account ID, search terms or free text. Only a new signup can mark it once.
    match /guestSourcesV1/{sid} {
      function validEntry(d) {
        return sid.matches('^[a-f0-9]{32}$')
          && d.keys().hasAll(['source','medium','landing','at'])
          && d.keys().hasOnly(['source','medium','landing','at','joined'])
          && d.source is string && d.source.size() <= 16
          && d.source in ['naver','naver_blog','naver_cafe','google','daum','bing','youtube','kakao','instagram','facebook','indischool','teacher','school','qr','other','direct']
          && d.medium is string && d.medium.size() <= 12
          && d.medium in ['search','social','referral','qr','paid','link','direct']
          && d.landing is string && d.landing.size() <= 16
          && d.landing in ['home','experiment','dictionary','wordverse','picbook','number','diary','catchhunter','tools','apps','playground','school','signup','lens','chimera','mafia','hockey','aquarium','dhs','chess','janggi','starlight','dongne']
          && d.at is timestamp;
      }
      function registerVisit(d) {
        let account = /databases/$(database)/documents/users/$(request.auth.uid);
        return !('joined' in resource.data) && d.joined == request.time
          && d.diff(resource.data).affectedKeys().hasOnly(['joined'])
          && request.time <= resource.data.at + duration.value(1, 'd')
          && !exists(account) && existsAfter(account)
          && getAfter(account).data.originV1 == { 'source': d.source, 'medium': d.medium, 'landing': d.landing };
      }
      allow read: if request.auth != null && exists(/databases/$(database)/documents/admins/$(request.auth.uid))
        && !exists(/databases/$(database)/documents/_accountClosures/$(request.auth.uid));
      allow create: if request.auth == null && validEntry(request.resource.data)
        && !('joined' in request.resource.data) && request.resource.data.at == request.time;
      allow update: if request.auth != null && validEntry(request.resource.data) && registerVisit(request.resource.data);
      allow delete: if false;
    }
    // END guestSourcesV1"""


def merge(live):
    guest = block()
    if live.count(guest) == 1 and live.count("match /guestSourcesV1/") == 1:
        return live
    code = re.sub(r"//[^\n]*", "", live)
    scopes = list(SCOPE.finditer(live))
    if (len(scopes) != 1 or "guestSourcesV1" in live or re.search(r"=\s*\*\*", code)
            or not re.search(r"service\s+cloud\.firestore\s*\{", code)
            or "match /admins/{uid}" not in code or "match /users/{uid}" not in code):
        stop("기존 규칙 구조가 예상과 달라요. 원본을 유지했어요.")
    pos = scopes[0].end()
    return live[:pos] + "\n" + guest + "\n" + live[pos:]


def merge_gallery(live):
    local = (Path(__file__).resolve().parents[1] / "firestore.rules").read_text(encoding="utf8")
    matches = re.findall(r"^    // BEGIN spaceRidesV1$.*?^    // END spaceRidesV1$", local, re.M | re.S)
    if len(matches) != 1:
        stop("광장 규칙 범위를 확인하지 못했어요.")
    gallery = matches[0]
    if live.count(gallery) == 1 and live.count("match /spaceRidesV1/") == 1:
        return live
    code = re.sub(r"//[^\n]*", "", live)
    scopes = list(SCOPE.finditer(live))
    if (len(scopes) != 1 or re.search(r"=\s*\*\*", code)
            or not re.search(r"service\s+cloud\.firestore\s*\{", code)
            or "match /admins/{uid}" not in code or "match /users/{uid}" not in code
            or any(name in live for name in ("spaceRidesV1", "spaceAuthorsV1", "spaceSlotsV1", "spaceHeartsV1"))
            or any(re.search(r"function\s+" + f + r"\s*\(", code)
                   for f in re.findall(r"function\s+(\w+)", gallery))):
        stop("기존 규칙과 겹치거나 구조가 달라요. 운영 규칙을 유지했어요.")
    pos = scopes[0].end()
    return live[:pos] + "\n" + gallery + "\n" + live[pos:]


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


def apply(call, gallery=False):
    label = '어트랙션 광장' if gallery else '유입 통계'
    original = call("GET", RELEASE)
    before = original["rulesetName"]
    old = source(call, before)
    merged = (merge_gallery if gallery else merge)(old["content"])
    if merged == old["content"]:
        return f"이미 적용된 {label} 규칙을 확인했어요."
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
            return f"{label} 규칙 적용 완료 · 운영 규칙 재확인 성공"
        if check != before:
            break
    stop("게시 후 운영 버전을 확인하지 못했어요. 중복 변경은 시도하지 않았어요.")


if __name__ == "__main__":
    if sys.argv[1:] not in ([], ["--gallery"]):
        sys.exit("사용법: python3 scripts/apply-sources.py [--gallery]")
    gallery = sys.argv[1:] == ["--gallery"]
    label = "어트랙션 광장" if gallery else "유입 통계"
    print(f"비춤넷 · picbook-app-f0ce0 · {label} 규칙만 추가합니다.", flush=True)
    try:
        print(apply(google_request(), gallery))
    except RuntimeError as error:
        sys.exit(str(error))
    except Exception as error:
        sys.exit(f"Google 인증이나 운영 규칙을 확인하지 못했어요. 오류 유형 {type(error).__name__}")
